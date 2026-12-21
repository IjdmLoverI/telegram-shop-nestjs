import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const flag = z.enum(['true', 'false']).default('false');
const secret = (min: number) => z.string().min(min);

const envSchema = z.object({
  PORT: z.coerce.number().int().default(8080),
  DATABASE_URL: z.url(),
  PUBLIC_URL: z.url().default('http://localhost:3400'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  DEMO_MODE: flag,
  DEMO_RESET_HOURS: z.coerce.number().positive().default(6),
  SESSION_SECRET: secret(32).optional(),
  OWNER_LOGIN: z.string().min(3).default('owner'),
  OWNER_PASSWORD: secret(12).optional(),
  OWNER_LANGUAGE: z.enum(['uk', 'en']).default('uk'),
  RESERVE_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  TELEGRAM_BOT_TOKEN: secret(20).optional(),
  TELEGRAM_WEBHOOK_SECRET: z
    .string()
    .regex(/^[\w-]{16,256}$/)
    .optional(),
  TELEGRAM_OWNER_CHAT_ID: z.coerce.number().int().optional(),
  MONOBANK_TOKEN: secret(10).optional(),
  KEYCRM_API_KEY: secret(10).optional(),
  KEYCRM_SOURCE_ID: z.coerce.number().int().positive().optional(),
  KEYCRM_DELIVERY_SERVICE_ID: z.coerce.number().int().positive().optional(),
  NOVA_POSHTA_API_KEY: z.string().default(''),
  ASSISTANT: z.enum(['off', 'demo', 'claude']).default('off'),
  ASSISTANT_MODEL: z.string().default('claude-opus-5-5'),
  ASSISTANT_DAILY_LIMIT: z.coerce.number().int().positive().default(200),
  ANTHROPIC_API_KEY: secret(10).optional(),
});

type Env = z.infer<typeof envSchema>;

/** What a real shop must set. The demo needs none of it. */
const REQUIRED_FOR_A_REAL_SHOP = [
  'SESSION_SECRET',
  'OWNER_PASSWORD',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_WEBHOOK_SECRET',
  'TELEGRAM_OWNER_CHAT_ID',
  'MONOBANK_TOKEN',
  'KEYCRM_API_KEY',
  'KEYCRM_SOURCE_ID',
] as const satisfies readonly (keyof Env)[];

/** The owner's chat in the demo's stand-in for Telegram. */
export const DEMO_OWNER_CHAT_ID = 1;

export class Config {
  readonly port: number;
  readonly databaseUrl: string;
  /** Address the customer's browser uses. */
  readonly publicUrl: string;
  /** Address monobank and Telegram call back. In the demo they live in this process. */
  readonly callbackUrl: string;
  readonly trustProxy: number;
  readonly demo: boolean;
  readonly demoResetHours: number;
  readonly sessionSecret: string;
  readonly owner: { login: string; password: string; chatId: number; language: 'uk' | 'en' };
  readonly reserveMinutes: number;
  readonly telegram: { url: string; token: string; webhookSecret: string };
  readonly monobank: { url: string; token: string };
  readonly keycrm: { url: string; key: string; sourceId: number; deliveryServiceId: number | null };
  readonly novaPoshta: { url: string; key: string };
  readonly assistant: {
    mode: 'off' | 'demo' | 'claude';
    model: string;
    dailyLimit: number;
    apiKey: string | undefined;
  };
  /** First pause before a failed delivery to the CRM or Telegram is tried again. */
  readonly retrySeconds: number;

  constructor(source: Record<string, string | undefined>) {
    // Compose passes unset variables as empty strings.
    const env = envSchema.parse(
      Object.fromEntries(Object.entries(source).filter(([, value]) => value !== '')),
    );
    this.demo = env.DEMO_MODE === 'true';
    if (!this.demo) Config.assertRealShop(env);

    this.port = env.PORT;
    this.databaseUrl = env.DATABASE_URL;
    this.publicUrl = env.PUBLIC_URL.replace(/\/$/, '');
    this.trustProxy = env.TRUST_PROXY;
    this.demoResetHours = env.DEMO_RESET_HOURS;
    this.reserveMinutes = env.RESERVE_MINUTES;
    this.sessionSecret = env.SESSION_SECRET ?? randomBytes(32).toString('hex');

    const self = `http://127.0.0.1:${env.PORT}`;
    this.callbackUrl = this.demo ? self : this.publicUrl;
    this.retrySeconds = this.demo ? 5 : 30;

    // The demo never leaves the machine: keys are ignored and every address points at a stand-in.
    this.owner = {
      login: env.OWNER_LOGIN,
      password: this.demo ? 'demo' : env.OWNER_PASSWORD!,
      chatId: this.demo ? DEMO_OWNER_CHAT_ID : env.TELEGRAM_OWNER_CHAT_ID!,
      language: env.OWNER_LANGUAGE,
    };
    this.telegram = this.demo
      ? {
          url: `${self}/demo-services/telegram`,
          token: '1:demo-token',
          webhookSecret: 'demo-webhook-secret',
        }
      : {
          url: 'https://api.telegram.org',
          token: env.TELEGRAM_BOT_TOKEN!,
          webhookSecret: env.TELEGRAM_WEBHOOK_SECRET!,
        };
    this.monobank = this.demo
      ? { url: `${self}/demo-services/monobank`, token: 'demo-token' }
      : { url: 'https://api.monobank.ua', token: env.MONOBANK_TOKEN! };
    this.keycrm = this.demo
      ? {
          url: `${self}/demo-services/keycrm`,
          key: 'demo-key',
          sourceId: 1,
          deliveryServiceId: 1,
        }
      : {
          url: 'https://openapi.keycrm.app/v1',
          key: env.KEYCRM_API_KEY!,
          sourceId: env.KEYCRM_SOURCE_ID!,
          deliveryServiceId: env.KEYCRM_DELIVERY_SERVICE_ID ?? null,
        };
    this.novaPoshta = this.demo
      ? { url: `${self}/demo-services/nova-poshta`, key: '' }
      : { url: 'https://api.novaposhta.ua/v2.0/json/', key: env.NOVA_POSHTA_API_KEY };
    this.assistant = {
      mode: this.demo && env.ASSISTANT === 'claude' ? 'demo' : env.ASSISTANT,
      model: env.ASSISTANT_MODEL,
      dailyLimit: env.ASSISTANT_DAILY_LIMIT,
      apiKey: env.ANTHROPIC_API_KEY,
    };
  }

  private static assertRealShop(env: Env): void {
    const missing: string[] = REQUIRED_FOR_A_REAL_SHOP.filter((name) => env[name] === undefined);
    if (env.ASSISTANT === 'claude' && !env.ANTHROPIC_API_KEY) missing.push('ANTHROPIC_API_KEY');
    if (missing.length > 0) {
      throw new Error(`Set ${missing.join(', ')} in .env, or start with DEMO_MODE=true.`);
    }
    if (!env.PUBLIC_URL.startsWith('https://')) {
      throw new Error(
        'PUBLIC_URL must start with https://: Telegram opens Mini Apps only over HTTPS.',
      );
    }
  }
}
