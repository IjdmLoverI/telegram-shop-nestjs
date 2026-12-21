import { Inject, ParseUUIDPipe } from '@nestjs/common';
import {
  Args,
  Context,
  ID,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import type { OrderStatus } from '../db/schema.js';
import { OrdersService } from '../orders/orders.service.js';
import { OutboxService } from '../outbox/outbox.service.js';
import type { AdminContext } from './admin.context.js';
import { AdminService } from './admin.service.js';
import {
  CrmDeliveryType,
  OrderEventType,
  OrderItemType,
  OrderPage,
  OrderStatusEnum,
  OrderType,
  Summary,
} from './admin.types.js';

const PAGE_SIZE = 20;

@Resolver(() => OrderType)
export class OrdersResolver {
  constructor(
    @Inject(AdminService) private readonly admin: AdminService,
    @Inject(OrdersService) private readonly ordersService: OrdersService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  @Query(() => Summary)
  summary(): Promise<Summary> {
    return this.admin.summary();
  }

  @Query(() => OrderPage, { description: `Newest first, ${PAGE_SIZE} per page.` })
  orders(
    @Args('status', { type: () => OrderStatusEnum, nullable: true }) status?: OrderStatus,
    @Args('search', { type: () => String, nullable: true }) search?: string,
    @Args('page', { type: () => Int, defaultValue: 1 }) page = 1,
  ): Promise<OrderPage> {
    return this.admin.orders({ status, search }, Math.max(1, page), PAGE_SIZE);
  }

  @Query(() => OrderType)
  order(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string): Promise<OrderType> {
    return this.admin.order(id);
  }

  @ResolveField(() => [OrderItemType])
  async items(
    @Parent() order: OrderType,
    @Context() context: AdminContext,
  ): Promise<OrderItemType[]> {
    return (await context.items.load(order.id)) ?? [];
  }

  @ResolveField(() => CrmDeliveryType)
  async crm(
    @Parent() order: OrderType,
    @Context() context: AdminContext,
  ): Promise<CrmDeliveryType> {
    return (await context.crm.load(order.id))!;
  }

  @ResolveField(() => [OrderEventType])
  history(@Parent() order: OrderType): Promise<OrderEventType[]> {
    return this.admin.historyOf(order.id);
  }

  @Mutation(() => OrderType)
  async shipOrder(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('trackingNumber') trackingNumber: string,
  ): Promise<OrderType> {
    await this.ordersService.ship(id, this.admin.trackingNumber(trackingNumber));
    return this.admin.order(id);
  }

  @Mutation(() => OrderType)
  async completeOrder(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
  ): Promise<OrderType> {
    await this.ordersService.complete(id);
    return this.admin.order(id);
  }

  @Mutation(() => OrderType, { description: 'Cancels an accepted order and restocks its items.' })
  async cancelOrder(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string): Promise<OrderType> {
    await this.ordersService.cancelAccepted(id);
    return this.admin.order(id);
  }

  @Mutation(() => OrderType, { description: 'Sends an order to the CRM again after a failure.' })
  async resendToCrm(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string): Promise<OrderType> {
    await this.outbox.retry('crm_order', id);
    return this.admin.order(id);
  }
}
