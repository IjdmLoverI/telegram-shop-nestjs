import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  HttpCode,
  Inject,
  Post,
} from '@nestjs/common';
import type { Update } from 'grammy/types';
import { safeEqual } from '../common/signed-token.js';
import { Config } from '../config.js';
import { TelegramBot } from './telegram-bot.js';

@Controller('telegram')
export class TelegramController {
  constructor(
    @Inject(TelegramBot) private readonly bot: TelegramBot,
    @Inject(Config) private readonly config: Config,
  ) {}

  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Headers('x-telegram-bot-api-secret-token') secret: string | undefined,
    @Body() update: Update,
  ): Promise<void> {
    if (!secret || !safeEqual(secret, this.config.telegram.webhookSecret)) {
      throw new ForbiddenException();
    }
    await this.bot.handle(update);
  }
}
