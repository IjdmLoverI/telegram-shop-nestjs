import { Module } from '@nestjs/common';
import { ShopModule } from '../shop.module.js';
import { DemoDataService } from './demo-data.service.js';
import { DemoState } from './demo-state.js';
import { DemoController } from './demo.controller.js';
import { DemoKeyCrmController } from './keycrm.controller.js';
import { DemoMonobankController } from './monobank.controller.js';
import { DemoNovaPoshtaController } from './nova-poshta.controller.js';
import { DemoTelegramController } from './telegram.controller.js';

/** Loaded only with DEMO_MODE=true. */
@Module({
  imports: [ShopModule],
  controllers: [
    DemoController,
    DemoMonobankController,
    DemoKeyCrmController,
    DemoNovaPoshtaController,
    DemoTelegramController,
  ],
  providers: [DemoState, DemoDataService],
})
export class DemoModule {}
