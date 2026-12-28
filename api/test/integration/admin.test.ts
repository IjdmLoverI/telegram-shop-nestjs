import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { variants } from '../../src/db/schema.js';
import { type Owner, type Shop, call, startShop } from '../support/shop.js';

let shop: Shop;
let owner: Owner;
beforeAll(async () => {
  shop = await startShop();
  owner = await shop.owner();
});
afterAll(() => shop.stop());

const codeOf = (answer: any) => answer.errors?.[0].extensions.code ?? answer.errors?.[0].message;

async function codOrder(slug = 'trousers-stezhka', size = 'M', color = 'Graphite') {
  const customer = await shop.customer();
  const item = await customer.variant(slug, size, color);
  const { body } = await customer.order(item, { paymentMethod: 'cod' });
  return { ...body, customer, item } as {
    id: string;
    number: number;
    customer: typeof customer;
    item: typeof item;
  };
}

test('the owner API is closed without the right login', async () => {
  const query = { method: 'POST', body: JSON.stringify({ query: '{ summary { toShip } }' }) };
  const json = { 'content-type': 'application/json' };
  expect((await call(`${shop.url}/graphql`, { ...query, headers: json })).status).toBe(401);
  const forged = { ...json, cookie: 'shop_owner=owner.9999999999.AAAA' };
  expect((await call(`${shop.url}/graphql`, { ...query, headers: forged })).status).toBe(401);
  const wrong = await call(`${shop.url}/api/admin/login`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ login: 'owner', password: 'demo1' }),
  });
  expect(wrong).toEqual({ status: 401, body: { code: 'wrong_password' } });
});

test('orders are found by number, phone and name', async () => {
  const order = await codOrder();
  const find = async (search: string) =>
    (
      await owner.query('query($s: String) { orders(search: $s) { total items { number } } }', {
        s: search,
      })
    ).data.orders;
  expect(await find(`№${order.number}`)).toEqual({ total: 1, items: [{ number: order.number }] });
  expect((await find('050 123')).total).toBeGreaterThan(0);
  expect((await find('demchenko')).total).toBeGreaterThan(0);
  expect((await find('%')).total).toBe(0);
});

test('an order goes from packed to received, and the customer hears about it', async () => {
  const order = await codOrder();
  const ship = (trackingNumber: string) =>
    owner.query(
      'mutation($id: ID!, $t: String!) { shipOrder(id: $id, trackingNumber: $t) { status } }',
      { id: order.id, t: trackingNumber },
    );
  expect(codeOf(await ship('123'))).toBe('INVALID');
  expect((await ship('2045 0000 0000 01')).data.shipOrder.status).toBe('shipped');
  expect((await ship('20450000000001')).errors).toHaveLength(1);
  const done = await owner.query('mutation($id: ID!) { completeOrder(id: $id) { status } }', {
    id: order.id,
  });
  expect(done.data.completeOrder.status).toBe('completed');
  const { body } = await order.customer.get(`/api/orders/${order.id}`);
  expect(body).toMatchObject({ status: 'completed', trackingNumber: '20450000000001' });
});

test('cancelling an accepted order puts its items back on sale', async () => {
  const order = await codOrder('cardigan-vechir', 'S', 'Graphite');
  const stock = async () =>
    (await shop.db.query.variants.findFirst({ where: eq(variants.id, order.item.id) }))!.stock;
  expect(await stock()).toBe(order.item.available - 1);
  const cancel = () =>
    owner.query('mutation($id: ID!) { cancelOrder(id: $id) { status } }', { id: order.id });
  expect((await cancel()).data.cancelOrder.status).toBe('cancelled');
  expect((await cancel()).errors).toHaveLength(1);
  expect(await stock()).toBe(order.item.available);
});

test('a stock edit does not overwrite a sale or drop below what is held', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('hoodie-polonyna', 'L', 'Madder');
  await customer.order(item);
  const setStock = (stock: number, expectedStock: number) =>
    owner.query('mutation($input: StockInput!) { setStock(input: $input) { stock } }', {
      input: { variantId: item.id, stock, expectedStock },
    });
  expect(codeOf(await setStock(20, item.available - 1))).toBe('STOCK_CHANGED');
  expect(codeOf(await setStock(0, item.available))).toBe('STOCK_HELD');
  expect((await setStock(20, item.available)).data.setStock.stock).toBe(20);
});

test('an id that is not a UUID is a wrong field, not a database error', async () => {
  const product = {
    nameUk: 'Майка',
    nameEn: 'Tank top',
    descriptionUk: 'Бавовна.',
    descriptionEn: 'Cotton.',
    category: 'tops',
    garment: 'tee',
    price: 45_000,
    active: true,
  };
  const variant = {
    sku: 'TT-2-M',
    size: 'M',
    colorUk: 'Білий',
    colorEn: 'White',
    colorHex: '#ffffff',
    stock: 3,
  };
  const mutate = (field: string, type: string, input: object) =>
    owner.query(`mutation($input: ${type}!) { ${field}(input: $input) { id } }`, { input });
  const answers = [
    await mutate('saveProduct', 'ProductInput', { ...product, id: 'nope' }),
    await mutate('addVariant', 'VariantInput', { ...variant, productId: 'nope' }),
    await mutate('setStock', 'StockInput', { variantId: 'nope', stock: 1, expectedStock: 1 }),
  ];
  expect(answers.map(codeOf)).toEqual(['INVALID', 'INVALID', 'INVALID']);
});

test('a new product appears in the shop with its price and options', async () => {
  const input = {
    nameUk: 'Майка',
    nameEn: 'Tank top',
    descriptionUk: 'Бавовна.',
    descriptionEn: 'Cotton.',
    category: 'tops',
    garment: 'tee',
    price: 45_000,
    active: true,
  };
  const save = (change: object) =>
    owner.query('mutation($input: ProductInput!) { saveProduct(input: $input) { id slug } }', {
      input: { ...input, ...change },
    });
  const { id, slug } = (await save({})).data.saveProduct;
  const variant = {
    productId: id,
    sku: 'TT-1-M',
    size: 'M',
    colorUk: 'Білий',
    colorEn: 'White',
    colorHex: '#ffffff',
    stock: 3,
  };
  const add = () =>
    owner.query('mutation($input: VariantInput!) { addVariant(input: $input) { id } }', {
      input: variant,
    });
  expect((await add()).data.addVariant.id).toBeTruthy();
  expect(codeOf(await add())).toBe('SKU_TAKEN');

  const { body } = await call(`${shop.url}/api/products/${slug}`);
  expect(body).toMatchObject({ price: 45_000, variants: [{ size: 'M', available: 3 }] });

  await save({ id, active: false });
  expect((await call(`${shop.url}/api/products/${slug}`)).status).toBe(404);
  expect(codeOf(await save({ price: -1 }))).toBe('INVALID');
  expect(codeOf(await save({ photoUrl: 'https://example.com/a.png' }))).toBe('DEMO');
});
