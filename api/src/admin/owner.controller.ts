import { Body, Controller, HttpCode, Inject, Post, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { OwnerSession } from './owner.session.js';

const loginSchema = z.object({ login: z.string().max(100), password: z.string().max(200) });

@Controller('api/admin')
@UseGuards(RateLimit)
export class OwnerController {
  constructor(@Inject(OwnerSession) private readonly session: OwnerSession) {}

  @Post('login')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(
    @Body(new Parse(loginSchema)) body: z.infer<typeof loginSchema>,
    @Res({ passthrough: true }) response: Response,
  ): void {
    this.session.open(body.login, body.password, response);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    this.session.close(response);
  }
}
