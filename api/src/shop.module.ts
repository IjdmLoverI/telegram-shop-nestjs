import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AssistantController } from './assistant/assistant.controller.js';
import { AssistantService } from './assistant/assistant.service.js';
import { CatalogController } from './catalog/catalog.controller.js';
import { CatalogService } from './catalog/catalog.service.js';
import { CrmSender } from './crm/crm.sender.js';
import { KeyCrm } from './crm/keycrm.js';
import { DbModule } from './db/db.module.js';
import { DeliveryController } from './delivery/delivery.controller.js';
import { NovaPoshta } from './delivery/nova-poshta.js';
import { HealthController } from './health.controller.js';
import { JobsService } from './jobs.service.js';
import { CheckoutService } from './orders/checkout.service.js';
import { OrdersController } from './orders/orders.controller.js';
import { OrdersService } from './orders/orders.service.js';
import { OutboxService } from './outbox/outbox.service.js';
import { Monobank } from './payments/monobank.js';
import { PaymentsService } from './payments/payments.service.js';
import { WebhookController } from './payments/webhook.controller.js';
import { SessionsController } from './sessions/sessions.controller.js';
import { SessionsService } from './sessions/sessions.service.js';
import { Notifier } from './telegram/notifier.js';
import { TelegramBot } from './telegram/telegram-bot.js';
import { TelegramController } from './telegram/telegram.controller.js';

@Module({
  imports: [DbModule, ThrottlerModule.forRoot([{ limit: 600, ttl: 60_000 }])],
  controllers: [
    HealthController,
    SessionsController,
    CatalogController,
    DeliveryController,
    OrdersController,
    WebhookController,
    TelegramController,
    AssistantController,
  ],
  providers: [
    SessionsService,
    CatalogService,
    NovaPoshta,
    OrdersService,
    CheckoutService,
    Monobank,
    PaymentsService,
    KeyCrm,
    CrmSender,
    OutboxService,
    Notifier,
    TelegramBot,
    AssistantService,
    JobsService,
  ],
  exports: [SessionsService, OrdersService, CheckoutService, OutboxService, TelegramBot],
})
export class ShopModule {}
