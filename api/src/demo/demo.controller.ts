import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { DEMO_OWNER_CHAT_ID } from '../config.js';
import { CurrentCustomer, CustomerGuard } from '../sessions/customer.guard.js';
import type { Customer } from '../sessions/sessions.service.js';
import { TelegramBot } from '../telegram/telegram-bot.js';
import { DemoState } from './demo-state.js';

const faultSchema = z.object({ fault: z.enum(['none', 'lost_answer', 'down']) });
const chatSchema = z.object({ text: z.enum(['/start', '/orders']) });

/** The page that shows what the outside services have received. */
@Controller('api/demo')
@UseGuards(CustomerGuard, RateLimit)
export class DemoController {
  constructor(
    @Inject(DemoState) private readonly state: DemoState,
    @Inject(TelegramBot) private readonly bot: TelegramBot,
  ) {}

  @Get('activity')
  activity(@CurrentCustomer() customer: Customer) {
    const messagesOf = (chatId: number) =>
      this.state.messages.filter((message) => message.chatId === chatId).slice(0, 20);
    return {
      crmFault: this.state.crmFault,
      crmOrders: this.state.crmOrders.slice(0, 20),
      crmRequests: this.state.crmRequests,
      customerChat: messagesOf(customer.telegramId),
      ownerChat: messagesOf(DEMO_OWNER_CHAT_ID),
    };
  }

  /** Breaks the next request to the stand-in CRM, to show that no order is lost or doubled. */
  @Post('crm-fault')
  @HttpCode(204)
  setFault(@Body(new Parse(faultSchema)) body: z.infer<typeof faultSchema>): void {
    this.state.crmFault = body.fault;
  }

  /** Sends a command to the bot the way Telegram would. */
  @Post('chat')
  @HttpCode(204)
  async chat(
    @CurrentCustomer() customer: Customer,
    @Body(new Parse(chatSchema)) { text }: z.infer<typeof chatSchema>,
  ): Promise<void> {
    await this.bot.handle({
      update_id: Date.now(),
      message: {
        message_id: Date.now(),
        date: Math.floor(Date.now() / 1000),
        chat: { id: customer.telegramId, type: 'private', first_name: customer.name },
        from: {
          id: customer.telegramId,
          is_bot: false,
          first_name: customer.name,
          language_code: customer.language,
        },
        text,
        entities: [{ type: 'bot_command', offset: 0, length: text.length }],
      },
    });
  }
}
