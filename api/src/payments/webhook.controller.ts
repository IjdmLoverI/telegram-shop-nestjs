import {
  Controller,
  ForbiddenException,
  Headers,
  HttpCode,
  Inject,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { PaymentsService } from './payments.service.js';

@Controller('api/payments/monobank')
export class WebhookController {
  constructor(@Inject(PaymentsService) private readonly payments: PaymentsService) {}

  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-sign') signature: string | undefined,
  ): Promise<void> {
    const genuine =
      request.rawBody && signature
        ? await this.payments.handleWebhook(request.rawBody, signature)
        : false;
    if (!genuine) throw new ForbiddenException();
  }
}
