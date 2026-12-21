import { describe, expect, test } from 'vitest';
import { DemoReader } from '../../src/assistant/demo-reader.js';
import { adviseSize } from '../../src/assistant/size-advice.js';
import { formatMoney } from '../../src/common/money.js';
import { normalizePhone } from '../../src/common/phone.js';
import { Config } from '../../src/config.js';
import { toKeyCrmOrder } from '../../src/crm/keycrm.js';
import type { Order, OrderItem } from '../../src/orders/orders.service.js';

test('money is shown the way people write it', () => {
  expect(formatMoney(129_000)).toBe('1\u00a0290\u00a0₴');
  expect(formatMoney(9_950)).toBe('99,50\u00a0₴');
  expect(formatMoney(123_456_700)).toBe('1\u00a0234\u00a0567\u00a0₴');
});

test.each([
  ['050 123-45-67', '+380501234567'],
  ['+38 (050) 123 45 67', '+380501234567'],
  ['380501234567', '+380501234567'],
  ['501234567', null],
  ['+48 501 234 567', null],
])('phone %s', (input, expected) => {
  expect(normalizePhone(input)).toBe(expected);
});

describe('size advice', () => {
  const row = (size: string, position: number, ranges: number[]) => ({
    size,
    position,
    heightMin: ranges[0]!,
    heightMax: ranges[1]!,
    weightMin: ranges[2]!,
    weightMax: ranges[3]!,
    chestMin: ranges[4]!,
    chestMax: ranges[5]!,
  });
  const chart = [
    row('S', 1, [158, 170, 48, 60, 84, 92]),
    row('M', 2, [168, 178, 60, 74, 92, 100]),
    row('L', 3, [174, 186, 74, 88, 100, 108]),
  ];
  const none = { heightCm: null, weightKg: null, chestCm: null };
  const sizeFor = (measures: Partial<typeof none> | Record<string, number>) => {
    const advice = adviseSize(chart, { ...none, ...measures });
    return advice.kind === 'fits' ? advice.row.size : advice.kind;
  };

  test('goes by weight, one size up for a tall person', () => {
    expect(sizeFor({ weightKg: 70 })).toBe('M');
    expect(sizeFor({ weightKg: 70, heightCm: 185 })).toBe('L');
    expect(sizeFor({ weightKg: 85, heightCm: 200 })).toBe('L');
  });
  test('trusts the chest more than the weight', () => {
    expect(sizeFor({ chestCm: 105, weightKg: 55 })).toBe('L');
  });
  test('says so when nothing fits or nothing is known', () => {
    expect(sizeFor({ weightKg: 40 })).toBe('too_small');
    expect(sizeFor({ weightKg: 120 })).toBe('too_big');
    expect(sizeFor({ heightCm: 180 })).toBe('need_measures');
  });
});

test.each([
  ['Який розмір мені підійде? Зріст 178, вага 72', { topic: 'size', heightCm: 178, weightKg: 72 }],
  ['я 165 см 55 кг', { topic: 'size', heightCm: 165, weightKg: 55 }],
  ['обхват грудей 96', { topic: 'size', chestCm: 96 }],
  ['Є худі в розмірі L?', { topic: 'product', garment: 'hoodie', category: 'tops', size: 'L' }],
  ['Do you have a T-shirt in M?', { topic: 'product', garment: 'tee', size: 'M' }],
  ['Скільки коштує сукня?', { topic: 'product', garment: 'dress' }],
  ['Як швидко доставляє Нова Пошта?', { topic: 'delivery' }],
  ['Можна оплатити карткою?', { topic: 'payment' }],
  ['Чи можна повернути светр?', { topic: 'returns' }],
  ['де моє замовлення', { topic: 'order' }],
  ['What is the weather like?', { topic: 'other', garment: null, size: null }],
])('the demo assistant understands "%s"', async (question, expected) => {
  expect(await new DemoReader().read(question)).toMatchObject(expected);
});

test('a paid order is written for KeyCRM in hryvnias and UTC', () => {
  const order = {
    number: 1007,
    total: 249_050,
    comment: '',
    recipientName: 'Olena Demchenko',
    phone: '+380501234567',
    cityName: 'Львів',
    warehouseRef: '1ec09d2e-e1c2-11e3-8c4a-0050568002cf',
    warehouseName: 'Відділення №1',
    createdAt: new Date('2026-12-21T14:44:00Z'),
    paidAt: new Date('2026-12-21T14:46:05Z'),
  } as Order;
  const item = {
    sku: 'A-1',
    nameUk: 'Сукня',
    price: 249_050,
    quantity: 1,
    size: 'M',
    colorUk: 'Небесний',
  } as OrderItem;
  const sent = toKeyCrmOrder(order, [item], { sourceId: 4, deliveryServiceId: 2 });
  expect(sent).toMatchObject({
    source_id: 4,
    source_uuid: '1007',
    ordered_at: '2026-12-21 14:44:00',
    buyer_comment: null,
    shipping: { delivery_service_id: 2, warehouse_ref: order.warehouseRef },
    products: [{ sku: 'A-1', price: 2490.5, quantity: 1 }],
    payments: [
      {
        payment_method: 'monobank',
        amount: 2490.5,
        status: 'paid',
        payment_date: '2026-12-21 14:46:05',
      },
    ],
  });
  expect(
    toKeyCrmOrder(order, [item], { sourceId: 4, deliveryServiceId: null }).shipping,
  ).not.toHaveProperty('warehouse_ref');
});

describe('settings', () => {
  const real = {
    DATABASE_URL: 'postgres://db/shop',
    PUBLIC_URL: 'https://shop.example',
    SESSION_SECRET: 's'.repeat(32),
    OWNER_PASSWORD: 'long enough 1',
    TELEGRAM_BOT_TOKEN: '1:'.padEnd(30, 'a'),
    TELEGRAM_WEBHOOK_SECRET: 'w'.repeat(20),
    TELEGRAM_OWNER_CHAT_ID: '5',
    MONOBANK_TOKEN: 'mono-token-1',
    KEYCRM_API_KEY: 'keycrm-key-1',
    KEYCRM_SOURCE_ID: '3',
  };

  test('a real shop names every missing key at once', () => {
    expect(() => new Config({ DATABASE_URL: real.DATABASE_URL, MONOBANK_TOKEN: '' })).toThrow(
      /SESSION_SECRET, OWNER_PASSWORD, .*MONOBANK_TOKEN/,
    );
    expect(() => new Config({ ...real, PUBLIC_URL: 'http://shop.example' })).toThrow(/https/);
    expect(() => new Config({ ...real, ASSISTANT: 'claude' })).toThrow(/ANTHROPIC_API_KEY/);
    expect(new Config(real).assistant.mode).toBe('off');
  });

  test('the demo never uses real keys or addresses', () => {
    const demo = new Config({ ...real, DEMO_MODE: 'true', ASSISTANT: 'claude' });
    for (const service of [demo.telegram, demo.monobank, demo.keycrm, demo.novaPoshta]) {
      expect(service.url).toMatch(/^http:\/\/127\.0\.0\.1:8080\/demo-services\//);
    }
    expect(JSON.stringify([demo.telegram, demo.monobank, demo.keycrm])).not.toContain(
      'mono-token-1',
    );
    expect(demo.assistant.mode).toBe('demo');
  });
});
