import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Client } from 'pg';
import { createApp } from '../../src/app.js';
import { DB, type Database } from '../../src/db/db.js';
import { DemoState } from '../../src/demo/demo-state.js';
import { CheckoutService } from '../../src/orders/checkout.service.js';
import { OutboxService } from '../../src/outbox/outbox.service.js';
import { PaymentsService } from '../../src/payments/payments.service.js';

const SERVER =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';

export interface Answer<T = any> {
  status: number;
  body: T;
}

/** The whole shop in demo mode on its own empty database. */
export async function startShop(env: Record<string, string> = {}) {
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  await onServer(`create database ${name}`);
  const port = await freePort();
  const databaseUrl = new URL(SERVER);
  databaseUrl.pathname = `/${name}`;
  Object.assign(process.env, {
    DEMO_MODE: 'true',
    ASSISTANT: 'demo',
    PORT: String(port),
    DATABASE_URL: databaseUrl.href,
    PUBLIC_URL: `http://127.0.0.1:${port}`,
    TRUST_PROXY: '1',
    ...env,
  });
  const app: NestExpressApplication = await createApp({ logger: false });
  await app.listen(port, '127.0.0.1');
  const url = `http://127.0.0.1:${port}`;

  return {
    app,
    url,
    db: app.get<Database>(DB),
    outside: app.get(DemoState, { strict: false }),
    checkout: app.get(CheckoutService, { strict: false }),
    payments: app.get(PaymentsService, { strict: false }),
    outbox: app.get(OutboxService, { strict: false }),
    customer: (language: 'uk' | 'en' = 'en') => Customer.signIn(url, language),
    owner: () => Owner.signIn(url),
    async stop() {
      await app.close();
      await onServer(`drop database ${name} with (force)`);
    },
  };
}
export type Shop = Awaited<ReturnType<typeof startShop>>;

export async function call(url: string, init: RequestInit = {}): Promise<Answer> {
  const response = await fetch(url, { redirect: 'manual', ...init });
  const text = await response.text();
  const json = response.headers.get('content-type')?.includes('json');
  return { status: response.status, body: json ? JSON.parse(text) : text };
}

export const KYIV = {
  cityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
  cityName: 'Київ',
};

let addresses = 0;
/** Every person comes from their own address, as in life. */
const newAddress = () => `10.0.${(addresses += 1) >> 8}.${addresses & 255}`;

export class Customer {
  private constructor(
    readonly url: string,
    readonly token: string,
    readonly address: string,
  ) {}

  static async signIn(url: string, language: 'uk' | 'en'): Promise<Customer> {
    const address = newAddress();
    const { body } = await call(`${url}/api/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': address },
      body: JSON.stringify({ language }),
    });
    return new Customer(url, body.token, address);
  }

  get(path: string): Promise<Answer> {
    return this.send('GET', path);
  }

  post(path: string, body: unknown = {}, headers: Record<string, string> = {}): Promise<Answer> {
    return this.send('POST', path, body, headers);
  }

  async variant(slug: string, size: string, color?: string) {
    const { body } = await this.get(`/api/products/${slug}`);
    const variant = body.variants.find(
      (one: any) => one.size === size && (!color || one.color.en === color),
    );
    return { ...variant, price: body.price } as { id: string; price: number; available: number };
  }

  /** Checks out one item. `change` replaces fields of the request. */
  async order(
    item: { id: string; price: number },
    change: Record<string, unknown> = {},
    key: string = randomUUID(),
  ): Promise<Answer> {
    const { body: branches } = await this.get(`/api/delivery/warehouses?city=${KYIV.cityRef}`);
    return this.post(
      '/api/orders',
      {
        items: [{ variantId: item.id, quantity: 1 }],
        expectedTotal: item.price,
        paymentMethod: 'card',
        recipientName: 'Olena Demchenko',
        phone: '050 123 45 67',
        ...KYIV,
        warehouseRef: branches[0].ref,
        ...change,
      },
      { 'idempotency-key': key },
    );
  }

  /** Opens the payment page and presses a button on it. */
  async payFor(orderId: string, result: 'success' | 'failure' = 'success'): Promise<void> {
    const { body } = await this.post(`/api/orders/${orderId}/pay`);
    await call(body.url, { method: 'POST', body: new URLSearchParams({ result }) });
  }

  private send(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Answer> {
    return call(this.url + path, {
      method,
      headers: {
        authorization: `Bearer ${this.token}`,
        'x-forwarded-for': this.address,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
}

export class Owner {
  private constructor(
    readonly url: string,
    readonly cookie: string,
  ) {}

  static async signIn(url: string): Promise<Owner> {
    const response = await fetch(`${url}/api/admin/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login: 'owner', password: 'demo' }),
    });
    return new Owner(url, response.headers.get('set-cookie')!.split(';')[0]!);
  }

  async query(query: string, variables: Record<string, unknown> = {}): Promise<any> {
    const { body } = await call(`${this.url}/graphql`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: this.cookie },
      body: JSON.stringify({ query, variables }),
    });
    return body;
  }
}

/** Waits for background work. */
export async function until<T>(
  check: () => Promise<T | false | null | undefined> | T | false | null | undefined,
  what: string,
  seconds = 15,
): Promise<T> {
  const deadline = Date.now() + seconds * 1000;
  for (;;) {
    const found = await check();
    if (found) return found;
    if (Date.now() > deadline) throw new Error(`Waited ${seconds} s for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

async function onServer(command: string): Promise<void> {
  const client = new Client({ connectionString: SERVER });
  await client.connect();
  await client.query(command);
  await client.end();
}

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}
