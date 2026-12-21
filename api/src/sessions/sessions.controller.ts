import { Body, Controller, Get, HttpCode, Inject, Post, Put, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { Config } from '../config.js';
import { LANGUAGES } from '../db/schema.js';
import { CurrentCustomer, CustomerGuard } from './customer.guard.js';
import { type Customer, SessionsService } from './sessions.service.js';

const languageSchema = z.object({ language: z.enum(LANGUAGES) });
const openSchema = languageSchema.extend({ initData: z.string().max(4096).optional() });

@Controller('api')
@UseGuards(RateLimit)
export class SessionsController {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
    @Inject(Config) private readonly config: Config,
  ) {}

  /** What the storefront must know before anyone signs in. */
  @Get('shop')
  shop() {
    return {
      demo: this.config.demo,
      assistant: this.config.assistant.mode !== 'off',
      reserveMinutes: this.config.reserveMinutes,
    };
  }

  @Post('session')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  open(@Body(new Parse(openSchema)) body: z.infer<typeof openSchema>) {
    return this.sessions.open(body.initData, body.language);
  }

  @Put('session/language')
  @HttpCode(204)
  @UseGuards(CustomerGuard)
  async setLanguage(
    @CurrentCustomer() customer: Customer,
    @Body(new Parse(languageSchema)) body: z.infer<typeof languageSchema>,
  ): Promise<void> {
    await this.sessions.setLanguage(customer.id, body.language);
  }
}
