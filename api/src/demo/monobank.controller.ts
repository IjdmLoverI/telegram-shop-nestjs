import { createSign } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Logger,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { formatMoney } from '../common/money.js';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { Config } from '../config.js';
import { type DemoInvoice, DemoState } from './demo-state.js';

const invoiceRequest = z.object({
  amount: z.number().int().positive(),
  ccy: z.number().int(),
  merchantPaymInfo: z.object({ reference: z.string().max(100), destination: z.string().max(200) }),
  redirectUrl: z.string().max(500),
  validity: z.number().int().positive(),
});

/**
 * Stand-in for monobank acquiring: same paths, fields and signature as the real API.
 * Anyone can call it on a public demo, so it sends webhooks and people only to this shop.
 */
@Controller('demo-services/monobank')
@UseGuards(RateLimit)
export class DemoMonobankController {
  private readonly logger = new Logger('DemoMonobank');

  constructor(
    @Inject(DemoState) private readonly state: DemoState,
    @Inject(Config) private readonly config: Config,
  ) {}

  @Post('api/merchant/invoice/create')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  create(@Body(new Parse(invoiceRequest)) body: z.infer<typeof invoiceRequest>) {
    const home = `${this.config.publicUrl}/`;
    const { invoiceId } = this.state.addInvoice({
      amount: body.amount,
      ccy: body.ccy,
      reference: body.merchantPaymInfo.reference,
      destination: body.merchantPaymInfo.destination,
      redirectUrl: body.redirectUrl.startsWith(home) ? body.redirectUrl : home,
      validUntil: Date.now() + body.validity * 1000,
    });
    return {
      invoiceId,
      pageUrl: `${this.config.publicUrl}/demo-services/monobank/pay/${invoiceId}`,
    };
  }

  @Get('api/merchant/invoice/status')
  status(@Query('invoiceId') invoiceId: string) {
    return publicFields(this.find(invoiceId));
  }

  @Post('api/merchant/invoice/remove')
  @HttpCode(200)
  remove(@Body('invoiceId') invoiceId: string): void {
    this.state.setInvoice(this.find(invoiceId), 'expired');
  }

  @Get('api/merchant/pubkey')
  pubkey() {
    const pem = this.state.keys.publicKey.export({ type: 'spki', format: 'pem' });
    return { key: Buffer.from(pem).toString('base64') };
  }

  @Get('pay/:id')
  @Header('content-type', 'text/html; charset=utf-8')
  page(@Param('id') id: string): string {
    return paymentPage(this.find(id));
  }

  @Post('pay/:id')
  async pay(
    @Param('id') id: string,
    @Body('result') result: string,
    @Res() response: Response,
  ): Promise<void> {
    const invoice = this.find(id);
    if (invoice.status === 'created') {
      this.state.setInvoice(invoice, result === 'success' ? 'success' : 'failure');
      await this.sendWebhook(invoice);
    }
    response.redirect(303, invoice.redirectUrl);
  }

  private find(id: string): DemoInvoice {
    const invoice = this.state.invoice(id);
    if (!invoice) throw new NotFoundException();
    return invoice;
  }

  private async sendWebhook(invoice: DemoInvoice): Promise<void> {
    const body = JSON.stringify(publicFields(invoice));
    const signature = createSign('SHA256').update(body).sign(this.state.keys.privateKey, 'base64');
    try {
      await fetch(`${this.config.callbackUrl}/api/payments/monobank/webhook`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-sign': signature },
        body,
      });
    } catch (error) {
      this.logger.warn(`Webhook not delivered: ${String(error)}`);
    }
  }
}

function publicFields(invoice: DemoInvoice) {
  return {
    invoiceId: invoice.invoiceId,
    status: invoice.status,
    amount: invoice.amount,
    ccy: invoice.ccy,
    finalAmount: invoice.status === 'success' ? invoice.amount : 0,
    createdDate: invoice.createdDate,
    modifiedDate: invoice.modifiedDate,
    reference: invoice.reference,
    destination: invoice.destination,
    ...(invoice.status === 'failure' ? { failureReason: 'Declined on the demo payment page' } : {}),
  };
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

function paymentPage(invoice: DemoInvoice): string {
  const open = invoice.status === 'created';
  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Демо-оплата / Demo payment</title>
<link rel="stylesheet" href="/demo-payment.css">
</head>
<body>
<main>
<p class="note">Демо-оплата. Це не monobank, гроші не списуються, картка не потрібна.<br>
<span lang="en">Demo payment. This is not monobank: no card, no money.</span></p>
<h1>${escapeHtml(invoice.destination)}</h1>
<p class="amount">${formatMoney(invoice.amount)}</p>
${
  open
    ? `<form method="post">
<button name="result" value="success">Оплатити / Pay</button>
<button name="result" value="failure" class="quiet">Відхилити / Decline</button>
</form>`
    : `<p>Рахунок уже закрито. <span lang="en">This invoice is closed.</span></p>
<a href="${escapeHtml(invoice.redirectUrl)}">До замовлення / Back to the order</a>`
}
</main>
</body>
</html>`;
}
