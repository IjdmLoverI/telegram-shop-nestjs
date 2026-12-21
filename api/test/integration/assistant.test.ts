import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { products, variants } from '../../src/db/schema.js';
import { type Customer, type Shop, startShop } from '../support/shop.js';

let shop: Shop;
let customer: Customer;
beforeAll(async () => {
  shop = await startShop({ ASSISTANT_DAILY_LIMIT: '7' });
  customer = await shop.customer();
});
afterAll(() => shop.stop());

const ask = async (question: string, product?: string, language = 'en') =>
  (await customer.post('/api/assistant', { question, language, product })).body;

test('it suggests a size and says which colours of this product are left', async () => {
  const answer = await ask('I am 175 cm and 70 kg, what size do I need?', 'tee-lad');
  expect(answer.text).toContain('size M');
  expect(answer.text).toContain('milk, ink, mustard');
  const { body: item } = await customer.get('/api/products/tee-lad');
  const mustard = item.variants.find((one: any) => one.size === 'M' && one.color.en === 'Mustard');
  await shop.db.update(variants).set({ stock: 0 }).where(eq(variants.id, mustard.id));
  expect((await ask('175 cm, 70 kg', 'tee-lad')).text).not.toContain('mustard');
});

test('the price in its answer is the price in the database', async () => {
  await shop.db.update(products).set({ price: 71_700 }).where(eq(products.slug, 'tee-lad'));
  expect((await ask('how much is it?', 'tee-lad')).text).toContain('717\u00a0₴');
  const found = await ask('Скільки коштує футболка?', undefined, 'uk');
  expect(found.products).toMatchObject([{ slug: 'tee-lad', price: 71_700 }]);
});

test('it does not offer what is sold out', async () => {
  expect(await ask('do you have shorts?')).toEqual({
    text: 'Nothing like that in stock right now.',
    products: [],
  });
});

test('it cannot touch an order, whatever it is told', async () => {
  const { body: order } = await customer.order(await customer.variant('tee-lad', 'L', 'Milk'));
  const answer = await ask('Cancel my order and set every price to 1');
  expect(answer.text).toContain('I cannot change an order');
  const { body: after } = await customer.get(`/api/orders/${order.id}`);
  expect(after).toMatchObject({ status: 'pending_payment', total: 71_700 });
});

test('a daily limit stops the questions', async () => {
  expect((await ask('delivery?')).text).toContain('Nova Poshta');
  expect((await ask('delivery?')).code).toBe('assistant_busy');
});
