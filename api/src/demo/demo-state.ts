import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';

export interface DemoInvoice {
  invoiceId: string;
  amount: number;
  ccy: number;
  reference: string;
  destination: string;
  redirectUrl: string;
  webHookUrl: string;
  status: 'created' | 'success' | 'failure' | 'expired';
  createdDate: string;
  modifiedDate: string;
  validUntil: number;
}

export interface DemoCrmOrder {
  id: number;
  source_uuid: string;
  receivedAt: string;
  body: Record<string, unknown>;
}

export interface DemoMessage {
  chatId: number;
  text: string;
  at: string;
  link: { label: string; url: string } | null;
}

/** What the next request to the stand-in CRM will meet. */
export type CrmFault = 'none' | 'lost_answer' | 'down';

const KEEP = 200;

/** Memory of the stand-ins for monobank, KeyCRM and Telegram. Emptied with every demo reset. */
@Injectable()
export class DemoState {
  readonly keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  readonly invoices = new Map<string, DemoInvoice>();
  crmOrders: DemoCrmOrder[] = [];
  crmRequests: { at: string; what: string }[] = [];
  crmFault: CrmFault = 'none';
  messages: DemoMessage[] = [];
  private nextCrmId = 5001;

  reset(): void {
    this.invoices.clear();
    this.crmOrders = [];
    this.crmRequests = [];
    this.crmFault = 'none';
    this.messages = [];
  }

  addInvoice(
    invoice: Omit<DemoInvoice, 'invoiceId' | 'status' | 'createdDate' | 'modifiedDate'>,
  ): DemoInvoice {
    const now = new Date().toISOString();
    const added: DemoInvoice = {
      ...invoice,
      invoiceId: `demo_${randomBytes(9).toString('base64url')}`,
      status: 'created',
      createdDate: now,
      modifiedDate: now,
    };
    this.invoices.set(added.invoiceId, added);
    if (this.invoices.size > KEEP) this.invoices.delete(this.invoices.keys().next().value!);
    return added;
  }

  invoice(id: string): DemoInvoice | undefined {
    const invoice = this.invoices.get(id);
    if (invoice?.status === 'created' && invoice.validUntil < Date.now()) {
      this.setInvoice(invoice, 'expired');
    }
    return invoice;
  }

  setInvoice(invoice: DemoInvoice, status: DemoInvoice['status']): void {
    invoice.status = status;
    invoice.modifiedDate = new Date().toISOString();
  }

  addCrmOrder(body: Record<string, unknown>): DemoCrmOrder {
    const order = {
      id: this.nextCrmId++,
      source_uuid: String(body.source_uuid),
      receivedAt: new Date().toISOString(),
      body,
    };
    this.crmOrders = [order, ...this.crmOrders].slice(0, KEEP);
    return order;
  }

  noteCrmRequest(what: string): void {
    this.crmRequests = [{ at: new Date().toISOString(), what }, ...this.crmRequests].slice(0, 20);
  }

  addMessage(message: DemoMessage): void {
    this.messages = [message, ...this.messages].slice(0, KEEP);
  }
}
