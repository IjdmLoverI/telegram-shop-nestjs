import { eq, sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { HttpError } from '../../src/common/http.js';
import { KeyCrm } from '../../src/crm/keycrm.js';
import { orders, outbox } from '../../src/db/schema.js';
import { type Shop, startShop, until } from '../support/shop.js';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => shop.stop());

async function acceptedOrder() {
  const customer = await shop.customer();
  const item = await customer.variant('socks-krok', '40–43', 'Moss');
  const { body } = await customer.order(item, { paymentMethod: 'cod' });
  return { id: body.id as string, number: String(body.number) };
}

const inCrm = (number: string) =>
  shop.outside.crmOrders.filter((order) => order.source_uuid === number);
const rowOf = async (orderId: string) =>
  (
    await shop.db
      .select()
      .from(outbox)
      .where(sql`order_id = ${orderId} and kind = 'crm_order'`)
  )[0]!;
const sent = (orderId: string) =>
  until(async () => (await rowOf(orderId)).status === 'done', 'the CRM');

test('an accepted order appears in the CRM once, with our number and the branch', async () => {
  const order = await acceptedOrder();
  await sent(order.id);
  expect(inCrm(order.number)).toHaveLength(1);
  expect(inCrm(order.number)[0]!.body).toMatchObject({
    source_id: 1,
    source_uuid: order.number,
    buyer: { full_name: 'Olena Demchenko', phone: '+380501234567' },
    products: [{ sku: 'SO-KRO-MOSS-40–43', price: 190, quantity: 1 }],
    payments: [{ amount: 190, status: 'not_paid' }],
  });
  const [saved] = await shop.db.select().from(orders).where(eq(orders.id, order.id));
  expect(saved!.crmOrderId).toBe(inCrm(order.number)[0]!.id);
});

test('when the CRM saves the order but its answer is lost, there is still one order', async () => {
  shop.outside.crmFault = 'lost_answer';
  const order = await acceptedOrder();
  await sent(order.id);
  expect((await rowOf(order.id)).attempts).toBe(2);
  expect(inCrm(order.number)).toHaveLength(1);
});

test('when the CRM is down, the order waits and arrives later', async () => {
  shop.outside.crmFault = 'down';
  const order = await acceptedOrder();
  await until(async () => (await rowOf(order.id)).lastError, 'the failed attempt');
  expect(inCrm(order.number)).toHaveLength(0);
  await sent(order.id);
  expect(inCrm(order.number)).toHaveLength(1);
});

const crmState = '{ crm { state crmOrderId } }';
async function cancel(orderId: string) {
  const owner = await shop.owner();
  await owner.query('mutation($id: ID!) { cancelOrder(id: $id) { status } }', { id: orderId });
  return async () =>
    (await owner.query(`query($id: ID!) { order(id: $id) ${crmState} }`, { id: orderId })).data
      .order.crm;
}

test('an order cancelled while the CRM was down is not sent there', async () => {
  shop.outside.crmFault = 'down';
  const order = await acceptedOrder();
  await until(async () => (await rowOf(order.id)).lastError, 'the failed attempt');
  const crm = await cancel(order.id);
  await sent(order.id);
  expect(inCrm(order.number)).toHaveLength(0);
  expect(await crm()).toEqual({ state: 'not_needed', crmOrderId: null });
});

test('an order cancelled after a lost answer shows its number in the CRM', async () => {
  shop.outside.crmFault = 'lost_answer';
  const order = await acceptedOrder();
  await until(async () => (await rowOf(order.id)).lastError, 'the lost answer');
  const crm = await cancel(order.id);
  await sent(order.id);
  expect(inCrm(order.number)).toHaveLength(1);
  expect(await crm()).toEqual({ state: 'sent', crmOrderId: inCrm(order.number)[0]!.id });
});

test('several workers at once deliver every order once', async () => {
  const placed = await Promise.all(Array.from({ length: 6 }, acceptedOrder));
  await Promise.all(Array.from({ length: 8 }, () => shop.outbox.runOne('crm_order')));
  for (const order of placed) {
    await sent(order.id);
    expect(inCrm(order.number)).toHaveLength(1);
  }
});

test('an order the CRM refuses is shown to the owner, who can send it again', async () => {
  const refuse = vi
    .spyOn(shop.app.get(KeyCrm, { strict: false }), 'create')
    .mockRejectedValue(new HttpError('KeyCRM', 422, 'source_id is wrong'));
  const order = await acceptedOrder();
  await until(async () => (await rowOf(order.id)).status === 'failed', 'the refusal');
  await until(
    () => shop.outside.messages.some((message) => message.text.includes('source_id is wrong')),
    'the message to the owner',
  );

  const owner = await shop.owner();
  const crm = '{ crm { state lastError attempts } }';
  const before = await owner.query(`query($id: ID!) { order(id: $id) ${crm} }`, { id: order.id });
  expect(before.data.order.crm).toMatchObject({ state: 'failed', attempts: 1 });

  refuse.mockRestore();
  await owner.query(`mutation($id: ID!) { resendToCrm(id: $id) ${crm} }`, { id: order.id });
  await sent(order.id);
  expect(inCrm(order.number)).toHaveLength(1);
});
