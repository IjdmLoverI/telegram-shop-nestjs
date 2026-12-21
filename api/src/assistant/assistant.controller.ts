import { Body, Controller, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { LANGUAGES } from '../db/schema.js';
import { CustomerGuard } from '../sessions/customer.guard.js';
import { AssistantService } from './assistant.service.js';

const questionSchema = z.object({
  question: z.string().trim().min(2).max(300),
  language: z.enum(LANGUAGES),
  product: z.string().max(100).optional(),
});

@Controller('api/assistant')
@UseGuards(CustomerGuard, RateLimit)
export class AssistantController {
  constructor(@Inject(AssistantService) private readonly assistant: AssistantService) {}

  @Post()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  ask(@Body(new Parse(questionSchema)) body: z.infer<typeof questionSchema>) {
    return this.assistant.answer(body.question, body.language, body.product);
  }
}
