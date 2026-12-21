import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ShopModule } from '../shop.module.js';
import { adminContext } from './admin.context.js';
import { AdminService } from './admin.service.js';
import { OrdersResolver } from './orders.resolver.js';
import { OwnerController } from './owner.controller.js';
import { OwnerOnly, OwnerSession } from './owner.session.js';
import { ProductsResolver } from './products.resolver.js';

@Module({ providers: [AdminService], exports: [AdminService] })
class AdminDataModule {}

@Module({
  imports: [
    ShopModule,
    AdminDataModule,
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      imports: [AdminDataModule],
      inject: [AdminService],
      useFactory: (admin: AdminService) => ({
        autoSchemaFile: true,
        sortSchema: true,
        graphiql: false,
        context: () => adminContext(admin),
      }),
    }),
  ],
  controllers: [OwnerController],
  providers: [OwnerSession, OrdersResolver, ProductsResolver],
})
export class AdminModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(OwnerOnly).forRoutes('graphql');
  }
}
