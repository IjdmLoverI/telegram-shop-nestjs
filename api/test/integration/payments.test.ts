import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { orders, variants } from '../../src/db/schema.js';
import type { Invoice } from '../../src/payments/monobank.js';
import { type Customer, type Shop, call, startShop, until } from '../support/shop.js';

let shop: Shop;
let customer: Customer;
beforeAll(async () => {
  shop = await startShop();
});
afterAll(() => shop.stop());

async function unpaidOrder(slug = 'tee-lad', size = 'M', color = 'Ink') {
  customer = await shop.customer();
  const item = await customer.variant(slug, size, color);
  const { body } = await customer.order(item);
  const pay = await customer.post(`/api/orders/${body.id}/pay`);
  const invoiceId = (pay.body.url as string).split('/').at(-1)!;
  return { id: body.id as string, variantId: item.id, price: item.price, invoiceId };
}

const read = async (id: string) => (await customer.get(`/api/orders/${id}`)).body;
const types = (order: any): string[] => order.history.map((event: any) => event.type);
const reservedOf = async (id: string) =>
  (await shop.db.query.variants.findFirst({ where: eq(variants.id, id) }))!;
const runOut = (id: string) =>
  shop.db
    .update(orders)
    .set({ reservedUntil: sql`now() - interval '1 second'` })
    .where(eq(orders.id, id));
const paid = (order: { invoiceId: string; price: number }, change: Partial<Invoice> = {}) =>
  shop.payments.apply({
    invoiceId: order.invoiceId,
    status: 'success',
    amount: order.price,
    ccy: 980,
    modifiedDate: new Date(),
    ...change,
  });

test('a webhook without a genuine signature changes nothing', async () => {
  const order = await unpaidOrder();
  const body = JSON.stringify({
    invoiceId: order.invoiceId,
    status: 'success',
    amount: order.price,
    ccy: 980,
  });
  for (const signature of ['', 'bm90IGEgc2lnbmF0dXJl']) {
    const answer = await call(`${shop.url}/api/payments/monobank/webhook`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-sign': signature },
      body,
    });
    expect(answer.status).toBe(403);
  }
  expect(await read(order.id)).toMatchObject({ status: 'pending_payment', paid: false });
});

test('a repeated notice about the same payment is counted once', async () => {
  const order = await unpaidOrder();
  const before = await reservedOf(order.variantId);
  await Promise.all([paid(order), paid(order), paid(order)]);
  await paid(order);
  const after = await read(order.id);
  expect(types(after).filter((type) => type === 'paid')).toHaveLength(1);
  expect((await reservedOf(order.variantId)).stock).toBe(before.stock - 1);
});

test('notices that arrive out of order do not undo the payment', async () => {
  const order = await unpaidOrder();
  await paid(order);
  await paid(order, { status: 'processing', modifiedDate: new Date(Date.now() - 60_000) });
  expect(await read(order.id)).toMatchObject({ status: 'accepted', paymentInProgress: false });
});

test('after a declined card the customer can try again', async () => {
  const order = await unpaidOrder();
  await customer.payFor(order.id, 'failure');
  expect(await read(order.id)).toMatchObject({ status: 'pending_payment', paymentFailed: true });
  await customer.payFor(order.id);
  expect(await read(order.id)).toMatchObject({ status: 'accepted', paymentFailed: false });
});

test('pressing "pay" twice opens the same invoice', async () => {
  const order = await unpaidOrder();
  const again = await customer.post(`/api/orders/${order.id}/pay`);
  expect(again.body.url).toContain(order.invoiceId);
});

test('an unpaid order runs out: its items go back and its invoice is closed', async () => {
  const order = await unpaidOrder('shirt-obriy', 'L', 'Sky');
  expect((await reservedOf(order.variantId)).reserved).toBe(1);
  await runOut(order.id);
  await shop.checkout.expireOverdue();
  expect((await read(order.id)).status).toBe('expired');
  expect((await reservedOf(order.variantId)).reserved).toBe(0);
  expect(shop.outside.invoice(order.invoiceId)!.status).toBe('expired');
  await until(
    async () =>
      (await customer.get('/api/demo/activity')).body.customerChat[0]?.text.includes(
        'not paid in time',
      ),
    'the message about it',
  );
});

test('a payment whose webhook was lost is found before the items are released', async () => {
  const order = await unpaidOrder();
  shop.outside.setInvoice(shop.outside.invoice(order.invoiceId)!, 'success');
  await runOut(order.id);
  await shop.checkout.expireOverdue();
  expect(await read(order.id)).toMatchObject({ status: 'accepted', paid: true });
});

test('late money still buys the item while it is in stock', async () => {
  const order = await unpaidOrder('dress-rosa', 'M', 'Sky');
  await runOut(order.id);
  await shop.checkout.expireOverdue();
  await paid(order);
  expect(await read(order.id)).toMatchObject({ status: 'accepted', paid: true });
});

test('late money for a sold-out item is handed to the owner', async () => {
  const order = await unpaidOrder('dress-rosa', 'XL', 'Sky');
  await runOut(order.id);
  await shop.checkout.expireOverdue();
  await shop.db.update(variants).set({ stock: 0 }).where(eq(variants.id, order.variantId));
  await paid(order);
  const after = await read(order.id);
  expect(after).toMatchObject({ status: 'expired', paid: true });
  expect(types(after)).toContain('paid_too_late');
  await until(
    () =>
      shop.outside.messages.some(
        (message) => message.chatId === 1 && message.text.includes('вже було закрите'),
      ),
    'the message to the owner',
  );
});

test('a payment of another amount does not accept the order', async () => {
  const order = await unpaidOrder();
  await paid(order, { amount: order.price - 100 });
  const after = await read(order.id);
  expect(after).toMatchObject({ status: 'pending_payment', paid: false });
  expect(types(after)).toContain('payment_mismatch');
});

test('the customer can cancel an unpaid order, but not a paid one', async () => {
  const unpaid = await unpaidOrder();
  expect((await customer.post(`/api/orders/${unpaid.id}/cancel`)).status).toBe(204);
  expect((await read(unpaid.id)).status).toBe('cancelled');
  expect((await customer.post(`/api/orders/${unpaid.id}/pay`)).body.code).toBe('order_closed');

  const settled = await unpaidOrder();
  await customer.payFor(settled.id);
  expect((await customer.post(`/api/orders/${settled.id}/cancel`)).body.code).toBe('order_closed');
});

test('cancelling while the bank already has the money keeps the order', async () => {
  const order = await unpaidOrder();
  shop.outside.setInvoice(shop.outside.invoice(order.invoiceId)!, 'success');
  const answer = await customer.post(`/api/orders/${order.id}/cancel`);
  expect(answer.body.code).toBe('payment_in_progress');
  expect(await read(order.id)).toMatchObject({ status: 'accepted', paid: true });
});

test('the demo bank sends webhooks and people only to this shop', async () => {
  let visited = false;
  const stranger = createServer((_, response) => {
    visited = true;
    response.end();
  }).listen(0, '127.0.0.1');
  await once(stranger, 'listening');
  const elsewhere = `http://127.0.0.1:${(stranger.address() as AddressInfo).port}`;
  const bank = `${shop.url}/demo-services/monobank`;
  const create = (address: string) =>
    call(`${bank}/api/merchant/invoice/create`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': address },
      body: JSON.stringify({
        amount: 100,
        ccy: 980,
        merchantPaymInfo: { reference: '1', destination: '<form action="https://evil.example">' },
        redirectUrl: `${elsewhere}/login`,
        webHookUrl: `${elsewhere}/hook`,
        validity: 600,
      }),
    });

  const page = (await create('10.9.0.1')).body.pageUrl as string;
  expect((await call(page)).body).not.toContain('<form action');
  const answer = await fetch(page, {
    method: 'POST',
    redirect: 'manual',
    body: new URLSearchParams({ result: 'success' }),
  });
  expect(answer.headers.get('location')).toBe(`${shop.url}/`);
  expect((await call(page)).body).not.toContain(elsewhere);
  expect(visited).toBe(false);
  stranger.close();

  const many = await Promise.all(Array.from({ length: 61 }, () => create('10.9.0.2')));
  expect(many.filter(({ status }) => status === 429)).toHaveLength(1);
});
