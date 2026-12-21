import { type DynamicModule, Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module.js';
import { DemoModule } from './demo/demo.module.js';
import { ShopModule } from './shop.module.js';

@Module({})
export class AppModule {
  static create(demo: boolean): DynamicModule {
    return {
      module: AppModule,
      imports: demo ? [ShopModule, AdminModule, DemoModule] : [ShopModule, AdminModule],
    };
  }
}
