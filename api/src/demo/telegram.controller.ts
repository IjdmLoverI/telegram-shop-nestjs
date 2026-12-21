import { Body, Controller, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { DemoState } from './demo-state.js';

interface SendMessage {
  chat_id: number;
  text: string;
  reply_markup?: string | { inline_keyboard: { text: string; web_app?: { url: string } }[][] };
}

/** Stand-in for the Telegram Bot API: keeps the messages the bot sends. */
@Controller('demo-services/telegram')
export class DemoTelegramController {
  constructor(@Inject(DemoState) private readonly state: DemoState) {}

  @Post(':token/:method')
  @HttpCode(200)
  call(@Param('method') method: string, @Body() body: SendMessage) {
    if (method === 'getMe') {
      return {
        ok: true,
        result: { id: 1, is_bot: true, first_name: 'Demo shop', username: 'demo_shop_bot' },
      };
    }
    if (method !== 'sendMessage') return { ok: true, result: true };

    const markup =
      typeof body.reply_markup === 'string'
        ? (JSON.parse(body.reply_markup) as Exclude<SendMessage['reply_markup'], string>)
        : body.reply_markup;
    const button = markup?.inline_keyboard[0]?.[0];
    this.state.addMessage({
      chatId: Number(body.chat_id),
      text: body.text,
      at: new Date().toISOString(),
      link: button?.web_app ? { label: button.text, url: button.web_app.url } : null,
    });
    return { ok: true, result: { message_id: Date.now(), date: Math.floor(Date.now() / 1000) } };
  }
}
