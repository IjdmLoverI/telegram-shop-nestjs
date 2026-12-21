import { createVerify } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { requestJson } from '../common/http.js';
import { Config } from '../config.js';

export const invoiceSchema = z.object({
  invoiceId: z.string(),
  status: z.enum(['created', 'processing', 'hold', 'success', 'failure', 'reversed', 'expired']),
  amount: z.number().int(),
  ccy: z.number().int(),
  modifiedDate: z.coerce.date().optional(),
  failureReason: z.string().optional(),
});
export type Invoice = z.infer<typeof invoiceSchema>;

const createdSchema = z.object({ invoiceId: z.string(), pageUrl: z.url() });
const pubkeySchema = z.object({ key: z.string() });

export const UAH = 980;
/** A forged webhook must not make us ask monobank for its key again and again. */
const KEY_REFRESH_MS = 60_000;

/** monobank internet acquiring: https://monobank.ua/api-docs/acquiring */
@Injectable()
export class Monobank {
  private key: { value: string; at: number } | null = null;

  constructor(@Inject(Config) private readonly config: Config) {}

  async createInvoice(invoice: {
    amount: number;
    reference: string;
    destination: string;
    redirectUrl: string;
    validitySeconds: number;
  }): Promise<{ invoiceId: string; pageUrl: string }> {
    const answer = await this.call('POST', 'invoice/create', {
      amount: invoice.amount,
      ccy: UAH,
      merchantPaymInfo: { reference: invoice.reference, destination: invoice.destination },
      redirectUrl: invoice.redirectUrl,
      webHookUrl: `${this.config.callbackUrl}/api/payments/monobank/webhook`,
      validity: invoice.validitySeconds,
    });
    return createdSchema.parse(answer);
  }

  async invoice(invoiceId: string): Promise<Invoice> {
    const query = new URLSearchParams({ invoiceId });
    return invoiceSchema.parse(await this.call('GET', `invoice/status?${query.toString()}`));
  }

  /** Makes an unpaid invoice impossible to pay. */
  async removeInvoice(invoiceId: string): Promise<void> {
    await this.call('POST', 'invoice/remove', { invoiceId });
  }

  /** The body of a webhook monobank really sent, or null. */
  async readWebhook(rawBody: Buffer, signature: string): Promise<Invoice | null> {
    let genuine = isSigned(rawBody, signature, await this.publicKey());
    if (!genuine && this.key!.at < Date.now() - KEY_REFRESH_MS) {
      // monobank may have changed its key since we cached it.
      this.key = null;
      genuine = isSigned(rawBody, signature, await this.publicKey());
    }
    return genuine ? invoiceSchema.parse(JSON.parse(rawBody.toString('utf8'))) : null;
  }

  private async publicKey(): Promise<string> {
    if (!this.key) {
      const { key } = pubkeySchema.parse(await this.call('GET', 'pubkey'));
      this.key = { value: key, at: Date.now() };
    }
    return this.key.value;
  }

  private call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> {
    return requestJson(`${this.config.monobank.url}/api/merchant/${path}`, {
      service: 'monobank',
      method,
      headers: { 'x-token': this.config.monobank.token },
      body,
    });
  }
}

/** ECDSA with SHA-256 over the raw body; the key is a base64-encoded PEM. */
export function isSigned(rawBody: Buffer, signature: string, publicKey: string): boolean {
  try {
    return createVerify('SHA256')
      .update(rawBody)
      .verify(Buffer.from(publicKey, 'base64').toString('utf8'), signature, 'base64');
  } catch {
    return false;
  }
}
