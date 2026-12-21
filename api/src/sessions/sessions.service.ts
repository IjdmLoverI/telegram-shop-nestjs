import { randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { languageOf } from '../common/language.js';
import { ShopError } from '../common/shop-error.js';
import { readToken, signToken } from '../common/signed-token.js';
import { Config } from '../config.js';
import { DB, type Database } from '../db/db.js';
import { type Language, customers } from '../db/schema.js';
import { readInitData } from './init-data.js';

const SESSION_SECONDS = 24 * 60 * 60;

export type Customer = typeof customers.$inferSelect;

@Injectable()
export class SessionsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(Config) private readonly config: Config,
  ) {}

  /** Signs in with Telegram's data. The demo also lets in a browser without it. */
  async open(initData: string | undefined, language: Language) {
    const user = initData ? readInitData(initData, this.config.telegram.token) : null;
    if (!user && !(this.config.demo && !initData)) throw new ShopError('not_signed_in', 401);

    const person = user
      ? {
          telegramId: user.id,
          name: [user.first_name, user.last_name].filter(Boolean).join(' '),
          language: languageOf(user.language_code),
        }
      : { telegramId: randomInt(10_000, 2 ** 47), name: 'Demo customer', language };

    const [customer] = await this.db
      .insert(customers)
      .values(person)
      .onConflictDoUpdate({ target: customers.telegramId, set: { name: person.name } })
      .returning();
    return {
      token: signToken(customer!.id, SESSION_SECONDS, this.config.sessionSecret),
      language: customer!.language,
    };
  }

  async customer(authorization: string | undefined): Promise<Customer> {
    const token = authorization?.replace(/^Bearer /, '') ?? '';
    const id = readToken(token, this.config.sessionSecret);
    const [customer] = id ? await this.db.select().from(customers).where(eq(customers.id, id)) : [];
    if (!customer) throw new ShopError('not_signed_in', 401);
    return customer;
  }

  /** The language the customer chose is also the language of the bot's messages. */
  async setLanguage(customerId: string, language: Language): Promise<void> {
    await this.db.update(customers).set({ language }).where(eq(customers.id, customerId));
  }
}
