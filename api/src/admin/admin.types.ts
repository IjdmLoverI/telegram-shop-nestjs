import { Field, Float, ID, InputType, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import {
  CATEGORIES,
  GARMENTS,
  ORDER_EVENTS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  type Category,
  type Garment,
  type OrderEvent,
  type OrderStatus,
  type PaymentMethod,
} from '../db/schema.js';

const enumOf = <T extends string>(values: readonly T[]) =>
  Object.fromEntries(values.map((value) => [value, value])) as { [K in T]: K };

export const OrderStatusEnum = enumOf(ORDER_STATUSES);
export const PaymentMethodEnum = enumOf(PAYMENT_METHODS);
export const OrderEventEnum = enumOf(ORDER_EVENTS);
export const CategoryEnum = enumOf(CATEGORIES);
export const GarmentEnum = enumOf(GARMENTS);
export const CrmStateEnum = enumOf(['not_needed', 'waiting', 'retrying', 'sent', 'failed']);
export type CrmStateName = keyof typeof CrmStateEnum;

registerEnumType(OrderStatusEnum, { name: 'OrderStatus' });
registerEnumType(PaymentMethodEnum, { name: 'PaymentMethod' });
registerEnumType(OrderEventEnum, { name: 'OrderEventType' });
registerEnumType(CategoryEnum, { name: 'Category' });
registerEnumType(GarmentEnum, { name: 'Garment' });
registerEnumType(CrmStateEnum, { name: 'CrmState' });

@ObjectType('OrderItem')
export class OrderItemType {
  @Field(() => ID) id!: string;
  @Field() sku!: string;
  @Field() nameUk!: string;
  @Field() nameEn!: string;
  @Field() size!: string;
  @Field() colorUk!: string;
  @Field() colorEn!: string;
  @Field(() => Int, { description: 'Kopecks.' }) price!: number;
  @Field(() => Int) quantity!: number;
}

@ObjectType('OrderEvent')
export class OrderEventType {
  @Field(() => ID) id!: string;
  @Field(() => OrderEventEnum) type!: OrderEvent;
  @Field(() => String, { nullable: true }) details!: string | null;
  @Field() createdAt!: Date;
}

@ObjectType('CrmDelivery', { description: 'How the order travels to the CRM.' })
export class CrmDeliveryType {
  @Field(() => CrmStateEnum) state!: CrmStateName;
  @Field(() => Int, { nullable: true }) crmOrderId!: number | null;
  @Field(() => Int) attempts!: number;
  @Field(() => String, { nullable: true }) lastError!: string | null;
}

@ObjectType('Order')
export class OrderType {
  @Field(() => ID) id!: string;
  @Field(() => Int) number!: number;
  @Field(() => OrderStatusEnum) status!: OrderStatus;
  @Field(() => PaymentMethodEnum) paymentMethod!: PaymentMethod;
  @Field(() => Int, { description: 'Kopecks.' }) total!: number;
  @Field() recipientName!: string;
  @Field() phone!: string;
  @Field() cityName!: string;
  @Field() warehouseName!: string;
  @Field() comment!: string;
  @Field(() => String, { nullable: true }) trackingNumber!: string | null;
  @Field(() => Date, { nullable: true }) paidAt!: Date | null;
  @Field(() => Date, { nullable: true }) reservedUntil!: Date | null;
  @Field() createdAt!: Date;
}

@ObjectType()
export class OrderPage {
  @Field(() => [OrderType]) items!: OrderType[];
  @Field(() => Int) total!: number;
}

@ObjectType()
export class Summary {
  @Field(() => Int, { description: 'Accepted orders that still have to be shipped.' })
  toShip!: number;
  @Field(() => Int) waitingForPayment!: number;
  @Field(() => Int, { description: 'Orders the CRM has refused or could not take.' })
  crmFailed!: number;
  @Field(() => Int, { description: 'Variants with three pieces or fewer on sale.' })
  lowStock!: number;
  @Field(() => Float, { description: 'Accepted orders of the last 7 days, kopecks.' })
  weekRevenue!: number;
}

@ObjectType('Variant')
export class VariantType {
  @Field(() => ID) id!: string;
  @Field() sku!: string;
  @Field() size!: string;
  @Field() colorUk!: string;
  @Field() colorEn!: string;
  @Field() colorHex!: string;
  @Field(() => Int, { description: 'Pieces in the shop, held ones included.' }) stock!: number;
  @Field(() => Int, { description: 'Pieces held for orders that wait for payment.' })
  reserved!: number;
}

@ObjectType('Product')
export class ProductType {
  @Field(() => ID) id!: string;
  @Field() slug!: string;
  @Field() nameUk!: string;
  @Field() nameEn!: string;
  @Field() descriptionUk!: string;
  @Field() descriptionEn!: string;
  @Field(() => CategoryEnum) category!: Category;
  @Field(() => GarmentEnum, { description: 'Drawing shown when there is no photo.' })
  garment!: Garment;
  @Field(() => String, { nullable: true }) photoUrl!: string | null;
  @Field(() => Int, { description: 'Kopecks.' }) price!: number;
  @Field() active!: boolean;
}

@InputType()
export class ProductInput {
  @Field(() => ID, { nullable: true, description: 'Leave out to add a product.' }) id?: string;
  @Field() nameUk!: string;
  @Field() nameEn!: string;
  @Field() descriptionUk!: string;
  @Field() descriptionEn!: string;
  @Field(() => CategoryEnum) category!: Category;
  @Field(() => GarmentEnum) garment!: Garment;
  @Field(() => String, { nullable: true }) photoUrl?: string | null;
  @Field(() => Int) price!: number;
  @Field() active!: boolean;
}

@InputType()
export class VariantInput {
  @Field(() => ID) productId!: string;
  @Field() sku!: string;
  @Field() size!: string;
  @Field() colorUk!: string;
  @Field() colorEn!: string;
  @Field() colorHex!: string;
  @Field(() => Int) stock!: number;
}

@InputType()
export class StockInput {
  @Field(() => ID) variantId!: string;
  @Field(() => Int) stock!: number;
  @Field(() => Int, {
    description: 'The stock on the screen: a sale in between is not overwritten.',
  })
  expectedStock!: number;
}
