import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { orders, products, variants } from '../../src/db/schema.js';
import { type Shop, startShop, until } from '../support/shop.js';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
});
afterAll(() => shop.stop());

const stockOf = async (id: string) =>
  (await shop.db.query.variants.findFirst({ where: eq(variants.id, id) }))!;

test('a card order holds the item, takes the payment and reaches the customer and the owner', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('sweater-zymivka', 'M', 'Milk');
  const before = await stockOf(item.id);

  const placed = await customer.order(item);
  expect(placed.status).toBe(201);
  expect(await stockOf(item.id)).toMatchObject({ stock: before.stock, reserved: 1 });

  await customer.payFor(placed.body.id);
  const { body: order } = await customer.get(`/api/orders/${placed.body.id}`);
  expect(order).toMatchObject({ status: 'accepted', paid: true, phone: '+380501234567' });
  expect(order.history.map((event: any) => event.type).slice(0, 3)).toEqual([
    'created',
    'paid',
    'accepted',
  ]);
  expect(await stockOf(item.id)).toMatchObject({ stock: before.stock - 1, reserved: 0 });

  const { body: activity } = await until(async () => {
    const answer = await customer.get('/api/demo/activity');
    return answer.body.customerChat.length > 0 && answer.body.ownerChat.length > 0 && answer;
  }, 'both messages');
  expect(activity.customerChat[0].text).toContain(`order #${order.number}`);
  expect(activity.ownerChat[0].text).toContain('оплачено карткою');
});

test('cash on delivery is accepted at once', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('beanie-tuman', 'ONE', 'Graphite');
  const before = await stockOf(item.id);
  const placed = await customer.order(item, { paymentMethod: 'cod' });
  const { body: order } = await customer.get(`/api/orders/${placed.body.id}`);
  expect(order).toMatchObject({ status: 'accepted', paid: false });
  expect(await stockOf(item.id)).toMatchObject({ stock: before.stock - 1, reserved: 0 });
});

test('ten customers who want the last piece get one order between them', async () => {
  const customers = await Promise.all(Array.from({ length: 10 }, () => shop.customer()));
  const item = await customers[0]!.variant('scarf-nytka', 'ONE', 'Ink');
  expect(item.available).toBe(1);

  const answers = await Promise.all(customers.map((customer) => customer.order(item)));
  expect(answers.filter((answer) => answer.status === 201)).toHaveLength(1);
  const refused = answers.filter((answer) => answer.status === 409);
  expect(refused).toHaveLength(9);
  expect(refused[0]!.body).toEqual({ code: 'out_of_stock', variantIds: [item.id] });
  expect(await stockOf(item.id)).toMatchObject({ stock: 1, reserved: 1 });
});

test('a double tap on the button makes one order', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('tee-lad', 'L', 'Ink');
  const key = randomUUID();
  const answers = await Promise.all(
    Array.from({ length: 5 }, () => customer.order(item, { paymentMethod: 'cod' }, key)),
  );
  expect(new Set(answers.map((answer) => answer.body.id)).size).toBe(1);
  expect((await customer.get('/api/orders')).body).toHaveLength(1);
});

test('the customer never pays a price they have not seen', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('skirt-khvylia', 'S');
  await shop.db.update(products).set({ price: 129_000 }).where(eq(products.slug, 'skirt-khvylia'));
  const answer = await customer.order(item);
  expect(answer).toEqual({ status: 409, body: { code: 'price_changed', total: 129_000 } });
});

test('a branch from another city is refused', async () => {
  const customer = await shop.customer();
  const { body: cities } = await customer.get(
    `/api/delivery/cities?q=${encodeURIComponent('льв')}`,
  );
  const { body: branches } = await customer.get(`/api/delivery/warehouses?city=${cities[0].ref}`);
  const item = await customer.variant('tee-lad', 'M', 'Milk');
  const answer = await customer.order(item, { warehouseRef: branches[0].ref });
  expect(answer).toEqual({ status: 409, body: { code: 'wrong_branch' } });
});

test('one person cannot hold the whole shop with unpaid orders', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('tee-lad', 'S', 'Milk');
  for (let index = 0; index < 3; index += 1) {
    expect((await customer.order(item)).status).toBe(201);
  }
  expect((await customer.order(item)).body.code).toBe('too_many_unpaid');
});

test('a wrong form names its fields', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('tee-lad', 'M', 'Milk');
  const answer = await customer.order(item, { phone: '123', recipientName: 'Olena' });
  expect(answer).toEqual({
    status: 400,
    body: { code: 'invalid_request', fields: ['recipientName', 'phone'] },
  });
});

test("nobody can open, pay or cancel somebody else's order", async () => {
  const [owner, stranger] = [await shop.customer(), await shop.customer()];
  const { body } = await owner.order(await owner.variant('tee-lad', 'XL', 'Milk'));
  expect((await stranger.get(`/api/orders/${body.id}`)).status).toBe(404);
  expect((await stranger.post(`/api/orders/${body.id}/pay`)).status).toBe(404);
  expect((await stranger.post(`/api/orders/${body.id}/cancel`)).status).toBe(404);
  const [order] = await shop.db.select().from(orders).where(eq(orders.id, body.id));
  expect(order!.status).toBe('pending_payment');
});

test('too many requests in a row are refused', async () => {
  const customer = await shop.customer();
  const item = await customer.variant('tee-lad', 'M', 'Milk');
  const wrong = () => customer.order(item, { phone: '' });
  const answers = await Promise.all(Array.from({ length: 11 }, wrong));
  expect(answers.filter((answer) => answer.body.code === 'too_many_requests')).toHaveLength(1);
});

test('branches are found by number and by address', async () => {
  const customer = await shop.customer();
  const { body: cities } = await customer.get(
    `/api/delivery/cities?q=${encodeURIComponent('Київ')}`,
  );
  const search = (text: string) =>
    customer.get(`/api/delivery/warehouses?city=${cities[0].ref}&q=${encodeURIComponent(text)}`);
  expect((await search('2')).body[0].number).toBe('2');
  expect((await search('богатирська')).body).toHaveLength(1);
  expect((await search('1001')).body[0].type).toBe('locker');
});
