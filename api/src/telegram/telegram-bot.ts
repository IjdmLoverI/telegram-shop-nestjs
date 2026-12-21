import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleInit,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { Bot, GrammyError, InlineKeyboard } from 'grammy';
import type { Update } from 'grammy/types';
import { z } from 'zod';
import { languageOf } from '../common/language.js';
import { formatMoney } from '../common/money.js';
import { Config } from '../config.js';
import { DB, type Database } from '../db/db.js';
import { type Language, type OrderStatus, customers } from '../db/schema.js';
import { OrdersService } from '../orders/orders.service.js';
import {
  type OutboxHandler,
  type OutboxRow,
  OutboxService,
  PermanentError,
} from '../outbox/outbox.service.js';

const payloadSchema = z.object({
  chatId: z.number(),
  text: z.string(),
  link: z.object({ path: z.string(), label: z.string() }).optional(),
});

const STATUS: Record<Language, Record<OrderStatus, string>> = {
  uk: {
    pending_payment: 'чекає на оплату',
    accepted: 'збираємо',
    shipped: 'в дорозі',
    completed: 'отримано',
    cancelled: 'скасовано',
    expired: 'не оплачено вчасно',
  },
  en: {
    pending_payment: 'waiting for payment',
    accepted: 'being packed',
    shipped: 'on its way',
    completed: 'received',
    cancelled: 'cancelled',
    expired: 'not paid in time',
  },
};

const TEXT = {
  uk: {
    welcome: 'Вітаємо! Товари, розміри й доставка у вітрині, а тут будуть статуси замовлень.',
    open: 'Відкрити магазин',
    orders: 'Ваші останні замовлення:',
    noOrders: 'Замовлень поки немає.',
    help: 'Напишіть /orders, щоб побачити замовлення, або відкрийте магазин.',
  },
  en: {
    welcome: 'Welcome! Products, sizes and delivery are in the shop; order updates come here.',
    open: 'Open the shop',
    orders: 'Your latest orders:',
    noOrders: 'No orders yet.',
    help: 'Send /orders to see your orders, or open the shop.',
  },
} as const;

/** The chat side of the shop: opens the Mini App and tells about orders. */
@Injectable()
export class TelegramBot implements OutboxHandler, OnModuleInit, OnApplicationBootstrap {
  private readonly logger = new Logger(TelegramBot.name);
  private readonly bot: Bot;

  constructor(
    @Inject(Config) private readonly config: Config,
    @Inject(DB) private readonly db: Database,
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {
    this.bot = new Bot(config.telegram.token, {
      client: { apiRoot: config.telegram.url, timeoutSeconds: 15 },
    });
    this.addCommands();
  }

  onModuleInit(): void {
    this.outbox.register('telegram_message', this);
  }

  /** A real shop tells Telegram where to call. A mistake here must not stop the storefront. */
  async onApplicationBootstrap(): Promise<void> {
    if (this.config.demo) return;
    try {
      await this.bot.api.setWebhook(`${this.config.callbackUrl}/telegram/webhook`, {
        secret_token: this.config.telegram.webhookSecret,
        allowed_updates: ['message'],
      });
      await this.bot.api.setChatMenuButton({
        menu_button: {
          type: 'web_app',
          text: TEXT[this.config.owner.language].open,
          web_app: { url: this.config.publicUrl },
        },
      });
    } catch (error) {
      this.logger.error(`The bot is not connected: ${String(error)}`);
    }
  }

  async handle(update: Update): Promise<void> {
    if (!this.bot.isInited()) await this.bot.init();
    await this.bot.handleUpdate(update);
  }

  async deliver(row: OutboxRow): Promise<void> {
    const { chatId, text, link } = payloadSchema.parse(row.payload);
    try {
      await this.bot.api.sendMessage(chatId, text, {
        reply_markup: link
          ? new InlineKeyboard().webApp(link.label, `${this.config.publicUrl}${link.path}`)
          : undefined,
      });
    } catch (error) {
      // The person blocked the bot or never opened the chat: another attempt changes nothing.
      if (error instanceof GrammyError && [400, 403].includes(error.error_code)) {
        throw new PermanentError(error.description);
      }
      throw error;
    }
  }

  private addCommands(): void {
    const chat = this.bot.chatType('private');
    chat.command('start', async (context) => {
      const text = TEXT[languageOf(context.from.language_code)];
      await context.reply(text.welcome, {
        reply_markup: new InlineKeyboard().webApp(text.open, this.config.publicUrl),
      });
    });
    // Helps the owner fill in TELEGRAM_OWNER_CHAT_ID.
    chat.command('id', (context) => context.reply(String(context.chat.id)));
    chat.command('orders', async (context) => {
      const language = languageOf(context.from.language_code);
      await context.reply(await this.ordersText(context.from.id, language));
    });
    chat.on('message', (context) =>
      context.reply(TEXT[languageOf(context.from.language_code)].help),
    );
  }

  private async ordersText(telegramId: number, language: Language): Promise<string> {
    const customer = await this.db.query.customers.findFirst({
      where: eq(customers.telegramId, telegramId),
    });
    const orders = customer ? await this.orders.listOfCustomer(customer.id, 5) : [];
    if (orders.length === 0) return TEXT[language].noOrders;
    const lines = orders.map(
      (order) => `№${order.number}, ${formatMoney(order.total)}: ${STATUS[language][order.status]}`,
    );
    return [TEXT[language].orders, ...lines].join('\n');
  }
}
