import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { type Shop, call, startShop, until } from '../support/shop.js';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
});
afterAll(() => shop.stop());

const PERSON = { id: 777001, first_name: 'Iryna', language_code: 'en' };

function initData(user: object, token = '1:demo-token', at = Date.now()): string {
  const fields = new URLSearchParams({
    auth_date: String(Math.floor(at / 1000)),
    query_id: 'q1',
    user: JSON.stringify(user),
  });
  const text = [...fields]
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  fields.set('hash', createHmac('sha256', secret).update(text).digest('hex'));
  return fields.toString();
}

const signIn = (data: string) =>
  call(`${shop.url}/api/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ initData: data, language: 'uk' }),
  });

const say = (text: string, secret = 'demo-webhook-secret') =>
  call(`${shop.url}/telegram/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': secret },
    body: JSON.stringify({
      update_id: Date.now(),
      message: {
        message_id: 1,
        date: 1,
        text,
        chat: { id: PERSON.id, type: 'private', first_name: PERSON.first_name },
        from: { ...PERSON, is_bot: false },
        entities: [{ type: 'bot_command', offset: 0, length: text.length }],
      },
    }),
  });

const lastMessage = () => shop.outside.messages.find((message) => message.chatId === PERSON.id);

test('the Mini App signs in with what Telegram signed', async () => {
  const answer = await signIn(initData(PERSON));
  expect(answer).toMatchObject({ status: 200, body: { language: 'en' } });
});

test('forged or old sign-in data is refused', async () => {
  const forged = initData(PERSON).replace('Iryna', 'Iryno');
  const old = initData(PERSON, '1:demo-token', Date.now() - 25 * 60 * 60 * 1000);
  for (const data of [forged, old, initData(PERSON, '2:other-bot')]) {
    expect((await signIn(data)).status).toBe(401);
  }
});

test('the bot answers only to Telegram', async () => {
  expect((await say('/start', 'guess')).status).toBe(403);
  expect(lastMessage()).toBeUndefined();
});

test('/start opens the shop and /orders tells about the orders', async () => {
  expect((await say('/start')).status).toBe(200);
  expect(lastMessage()!.link).toEqual({ label: 'Open the shop', url: shop.url });

  await say('/orders');
  expect(lastMessage()!.text).toBe('No orders yet.');

  const { body: session } = await signIn(initData(PERSON));
  const customer = Object.assign(await shop.customer(), { token: session.token });
  const item = await customer.variant('tee-lad', 'M', 'Milk');
  const { body: order } = await customer.order(item, { paymentMethod: 'cod' });
  await until(() => lastMessage()!.text.includes('accepted'), 'the message about the order');
  await say('/orders');
  expect(lastMessage()!.text).toContain(`№${order.number}, 590\u00a0₴: being packed`);
});
