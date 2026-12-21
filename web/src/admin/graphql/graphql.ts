/* eslint-disable */
import type { DocumentTypeDecoration } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type Category =
  | 'accessories'
  | 'bottoms'
  | 'dresses'
  | 'knitwear'
  | 'tops';

export type CrmState =
  | 'failed'
  | 'not_needed'
  | 'retrying'
  | 'sent'
  | 'waiting';

export type Garment =
  | 'beanie'
  | 'cardigan'
  | 'dress'
  | 'hoodie'
  | 'scarf'
  | 'shirt'
  | 'shorts'
  | 'skirt'
  | 'socks'
  | 'sweater'
  | 'tee'
  | 'trousers';

export type OrderEventType =
  | 'accepted'
  | 'cancelled'
  | 'completed'
  | 'created'
  | 'expired'
  | 'paid'
  | 'paid_too_late'
  | 'payment_failed'
  | 'payment_mismatch'
  | 'refunded'
  | 'sent_to_crm'
  | 'shipped';

export type OrderStatus =
  | 'accepted'
  | 'cancelled'
  | 'completed'
  | 'expired'
  | 'pending_payment'
  | 'shipped';

export type PaymentMethod =
  | 'card'
  | 'cod';

export type ProductInput = {
  active: boolean;
  category: Category;
  descriptionEn: string;
  descriptionUk: string;
  garment: Garment;
  /** Leave out to add a product. */
  id?: string | number | null | undefined;
  nameEn: string;
  nameUk: string;
  photoUrl?: string | null | undefined;
  price: number;
};

export type StockInput = {
  /** The stock on the screen: a sale in between is not overwritten. */
  expectedStock: number;
  stock: number;
  variantId: string | number;
};

export type VariantInput = {
  colorEn: string;
  colorHex: string;
  colorUk: string;
  productId: string | number;
  size: string;
  sku: string;
  stock: number;
};

export type OrderRowFragment = { id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, createdAt: string, items: Array<{ id: string, nameUk: string, nameEn: string, quantity: number }>, crm: { state: CrmState } };

export type OrderDetailsFragment = { id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, warehouseName: string, comment: string, trackingNumber: string | null, createdAt: string, items: Array<{ id: string, sku: string, nameUk: string, nameEn: string, size: string, colorUk: string, colorEn: string, price: number, quantity: number }>, crm: { state: CrmState, crmOrderId: number | null, attempts: number, lastError: string | null }, history: Array<{ id: string, type: OrderEventType, details: string | null, createdAt: string }> };

export type ProductDetailsFragment = { id: string, slug: string, nameUk: string, nameEn: string, descriptionUk: string, descriptionEn: string, category: Category, garment: Garment, photoUrl: string | null, price: number, active: boolean, variants: Array<{ id: string, sku: string, size: string, colorUk: string, colorEn: string, colorHex: string, stock: number, reserved: number }> };

export type SummaryQueryVariables = Exact<{ [key: string]: never; }>;


export type SummaryQuery = { summary: { toShip: number, waitingForPayment: number, crmFailed: number, lowStock: number, weekRevenue: number } };

export type OrdersQueryVariables = Exact<{
  status?: OrderStatus | null | undefined;
  search?: string | null | undefined;
  page: number;
}>;


export type OrdersQuery = { orders: { total: number, items: Array<{ id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, createdAt: string, items: Array<{ id: string, nameUk: string, nameEn: string, quantity: number }>, crm: { state: CrmState } }> } };

export type OrderQueryVariables = Exact<{
  id: string | number;
}>;


export type OrderQuery = { order: { id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, warehouseName: string, comment: string, trackingNumber: string | null, createdAt: string, items: Array<{ id: string, sku: string, nameUk: string, nameEn: string, size: string, colorUk: string, colorEn: string, price: number, quantity: number }>, crm: { state: CrmState, crmOrderId: number | null, attempts: number, lastError: string | null }, history: Array<{ id: string, type: OrderEventType, details: string | null, createdAt: string }> } };

export type ShipOrderMutationVariables = Exact<{
  id: string | number;
  trackingNumber: string;
}>;


export type ShipOrderMutation = { shipOrder: { id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, warehouseName: string, comment: string, trackingNumber: string | null, createdAt: string, items: Array<{ id: string, sku: string, nameUk: string, nameEn: string, size: string, colorUk: string, colorEn: string, price: number, quantity: number }>, crm: { state: CrmState, crmOrderId: number | null, attempts: number, lastError: string | null }, history: Array<{ id: string, type: OrderEventType, details: string | null, createdAt: string }> } };

export type CompleteOrderMutationVariables = Exact<{
  id: string | number;
}>;


export type CompleteOrderMutation = { completeOrder: { id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, warehouseName: string, comment: string, trackingNumber: string | null, createdAt: string, items: Array<{ id: string, sku: string, nameUk: string, nameEn: string, size: string, colorUk: string, colorEn: string, price: number, quantity: number }>, crm: { state: CrmState, crmOrderId: number | null, attempts: number, lastError: string | null }, history: Array<{ id: string, type: OrderEventType, details: string | null, createdAt: string }> } };

export type CancelOrderMutationVariables = Exact<{
  id: string | number;
}>;


export type CancelOrderMutation = { cancelOrder: { id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, warehouseName: string, comment: string, trackingNumber: string | null, createdAt: string, items: Array<{ id: string, sku: string, nameUk: string, nameEn: string, size: string, colorUk: string, colorEn: string, price: number, quantity: number }>, crm: { state: CrmState, crmOrderId: number | null, attempts: number, lastError: string | null }, history: Array<{ id: string, type: OrderEventType, details: string | null, createdAt: string }> } };

export type ResendToCrmMutationVariables = Exact<{
  id: string | number;
}>;


export type ResendToCrmMutation = { resendToCrm: { id: string, number: number, status: OrderStatus, paymentMethod: PaymentMethod, paidAt: string | null, total: number, recipientName: string, phone: string, cityName: string, warehouseName: string, comment: string, trackingNumber: string | null, createdAt: string, items: Array<{ id: string, sku: string, nameUk: string, nameEn: string, size: string, colorUk: string, colorEn: string, price: number, quantity: number }>, crm: { state: CrmState, crmOrderId: number | null, attempts: number, lastError: string | null }, history: Array<{ id: string, type: OrderEventType, details: string | null, createdAt: string }> } };

export type ProductsQueryVariables = Exact<{ [key: string]: never; }>;


export type ProductsQuery = { products: Array<{ id: string, slug: string, nameUk: string, nameEn: string, descriptionUk: string, descriptionEn: string, category: Category, garment: Garment, photoUrl: string | null, price: number, active: boolean, variants: Array<{ id: string, sku: string, size: string, colorUk: string, colorEn: string, colorHex: string, stock: number, reserved: number }> }> };

export type ProductQueryVariables = Exact<{
  id: string | number;
}>;


export type ProductQuery = { product: { id: string, slug: string, nameUk: string, nameEn: string, descriptionUk: string, descriptionEn: string, category: Category, garment: Garment, photoUrl: string | null, price: number, active: boolean, variants: Array<{ id: string, sku: string, size: string, colorUk: string, colorEn: string, colorHex: string, stock: number, reserved: number }> } };

export type SaveProductMutationVariables = Exact<{
  input: ProductInput;
}>;


export type SaveProductMutation = { saveProduct: { id: string, slug: string, nameUk: string, nameEn: string, descriptionUk: string, descriptionEn: string, category: Category, garment: Garment, photoUrl: string | null, price: number, active: boolean, variants: Array<{ id: string, sku: string, size: string, colorUk: string, colorEn: string, colorHex: string, stock: number, reserved: number }> } };

export type AddVariantMutationVariables = Exact<{
  input: VariantInput;
}>;


export type AddVariantMutation = { addVariant: { id: string } };

export type SetStockMutationVariables = Exact<{
  input: StockInput;
}>;


export type SetStockMutation = { setStock: { id: string, stock: number, reserved: number } };

export class TypedDocumentString<TResult, TVariables>
  extends String
  implements DocumentTypeDecoration<TResult, TVariables>
{
  __apiType?: NonNullable<DocumentTypeDecoration<TResult, TVariables>['__apiType']>;
  private value: string;
  public __meta__?: Record<string, any> | undefined;

  constructor(value: string, __meta__?: Record<string, any> | undefined) {
    super(value);
    this.value = value;
    this.__meta__ = __meta__;
  }

  override toString(): string & DocumentTypeDecoration<TResult, TVariables> {
    return this.value;
  }
}
export const OrderRowFragmentDoc = new TypedDocumentString(`
    fragment OrderRow on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  createdAt
  items {
    id
    nameUk
    nameEn
    quantity
  }
  crm {
    state
  }
}
    `, {"fragmentName":"OrderRow"}) as unknown as TypedDocumentString<OrderRowFragment, unknown>;
export const OrderDetailsFragmentDoc = new TypedDocumentString(`
    fragment OrderDetails on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  warehouseName
  comment
  trackingNumber
  createdAt
  items {
    id
    sku
    nameUk
    nameEn
    size
    colorUk
    colorEn
    price
    quantity
  }
  crm {
    state
    crmOrderId
    attempts
    lastError
  }
  history {
    id
    type
    details
    createdAt
  }
}
    `, {"fragmentName":"OrderDetails"}) as unknown as TypedDocumentString<OrderDetailsFragment, unknown>;
export const ProductDetailsFragmentDoc = new TypedDocumentString(`
    fragment ProductDetails on Product {
  id
  slug
  nameUk
  nameEn
  descriptionUk
  descriptionEn
  category
  garment
  photoUrl
  price
  active
  variants {
    id
    sku
    size
    colorUk
    colorEn
    colorHex
    stock
    reserved
  }
}
    `, {"fragmentName":"ProductDetails"}) as unknown as TypedDocumentString<ProductDetailsFragment, unknown>;
export const SummaryDocument = new TypedDocumentString(`
    query Summary {
  summary {
    toShip
    waitingForPayment
    crmFailed
    lowStock
    weekRevenue
  }
}
    `) as unknown as TypedDocumentString<SummaryQuery, SummaryQueryVariables>;
export const OrdersDocument = new TypedDocumentString(`
    query Orders($status: OrderStatus, $search: String, $page: Int!) {
  orders(status: $status, search: $search, page: $page) {
    total
    items {
      ...OrderRow
    }
  }
}
    fragment OrderRow on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  createdAt
  items {
    id
    nameUk
    nameEn
    quantity
  }
  crm {
    state
  }
}`) as unknown as TypedDocumentString<OrdersQuery, OrdersQueryVariables>;
export const OrderDocument = new TypedDocumentString(`
    query Order($id: ID!) {
  order(id: $id) {
    ...OrderDetails
  }
}
    fragment OrderDetails on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  warehouseName
  comment
  trackingNumber
  createdAt
  items {
    id
    sku
    nameUk
    nameEn
    size
    colorUk
    colorEn
    price
    quantity
  }
  crm {
    state
    crmOrderId
    attempts
    lastError
  }
  history {
    id
    type
    details
    createdAt
  }
}`) as unknown as TypedDocumentString<OrderQuery, OrderQueryVariables>;
export const ShipOrderDocument = new TypedDocumentString(`
    mutation ShipOrder($id: ID!, $trackingNumber: String!) {
  shipOrder(id: $id, trackingNumber: $trackingNumber) {
    ...OrderDetails
  }
}
    fragment OrderDetails on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  warehouseName
  comment
  trackingNumber
  createdAt
  items {
    id
    sku
    nameUk
    nameEn
    size
    colorUk
    colorEn
    price
    quantity
  }
  crm {
    state
    crmOrderId
    attempts
    lastError
  }
  history {
    id
    type
    details
    createdAt
  }
}`) as unknown as TypedDocumentString<ShipOrderMutation, ShipOrderMutationVariables>;
export const CompleteOrderDocument = new TypedDocumentString(`
    mutation CompleteOrder($id: ID!) {
  completeOrder(id: $id) {
    ...OrderDetails
  }
}
    fragment OrderDetails on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  warehouseName
  comment
  trackingNumber
  createdAt
  items {
    id
    sku
    nameUk
    nameEn
    size
    colorUk
    colorEn
    price
    quantity
  }
  crm {
    state
    crmOrderId
    attempts
    lastError
  }
  history {
    id
    type
    details
    createdAt
  }
}`) as unknown as TypedDocumentString<CompleteOrderMutation, CompleteOrderMutationVariables>;
export const CancelOrderDocument = new TypedDocumentString(`
    mutation CancelOrder($id: ID!) {
  cancelOrder(id: $id) {
    ...OrderDetails
  }
}
    fragment OrderDetails on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  warehouseName
  comment
  trackingNumber
  createdAt
  items {
    id
    sku
    nameUk
    nameEn
    size
    colorUk
    colorEn
    price
    quantity
  }
  crm {
    state
    crmOrderId
    attempts
    lastError
  }
  history {
    id
    type
    details
    createdAt
  }
}`) as unknown as TypedDocumentString<CancelOrderMutation, CancelOrderMutationVariables>;
export const ResendToCrmDocument = new TypedDocumentString(`
    mutation ResendToCrm($id: ID!) {
  resendToCrm(id: $id) {
    ...OrderDetails
  }
}
    fragment OrderDetails on Order {
  id
  number
  status
  paymentMethod
  paidAt
  total
  recipientName
  phone
  cityName
  warehouseName
  comment
  trackingNumber
  createdAt
  items {
    id
    sku
    nameUk
    nameEn
    size
    colorUk
    colorEn
    price
    quantity
  }
  crm {
    state
    crmOrderId
    attempts
    lastError
  }
  history {
    id
    type
    details
    createdAt
  }
}`) as unknown as TypedDocumentString<ResendToCrmMutation, ResendToCrmMutationVariables>;
export const ProductsDocument = new TypedDocumentString(`
    query Products {
  products {
    ...ProductDetails
  }
}
    fragment ProductDetails on Product {
  id
  slug
  nameUk
  nameEn
  descriptionUk
  descriptionEn
  category
  garment
  photoUrl
  price
  active
  variants {
    id
    sku
    size
    colorUk
    colorEn
    colorHex
    stock
    reserved
  }
}`) as unknown as TypedDocumentString<ProductsQuery, ProductsQueryVariables>;
export const ProductDocument = new TypedDocumentString(`
    query Product($id: ID!) {
  product(id: $id) {
    ...ProductDetails
  }
}
    fragment ProductDetails on Product {
  id
  slug
  nameUk
  nameEn
  descriptionUk
  descriptionEn
  category
  garment
  photoUrl
  price
  active
  variants {
    id
    sku
    size
    colorUk
    colorEn
    colorHex
    stock
    reserved
  }
}`) as unknown as TypedDocumentString<ProductQuery, ProductQueryVariables>;
export const SaveProductDocument = new TypedDocumentString(`
    mutation SaveProduct($input: ProductInput!) {
  saveProduct(input: $input) {
    ...ProductDetails
  }
}
    fragment ProductDetails on Product {
  id
  slug
  nameUk
  nameEn
  descriptionUk
  descriptionEn
  category
  garment
  photoUrl
  price
  active
  variants {
    id
    sku
    size
    colorUk
    colorEn
    colorHex
    stock
    reserved
  }
}`) as unknown as TypedDocumentString<SaveProductMutation, SaveProductMutationVariables>;
export const AddVariantDocument = new TypedDocumentString(`
    mutation AddVariant($input: VariantInput!) {
  addVariant(input: $input) {
    id
  }
}
    `) as unknown as TypedDocumentString<AddVariantMutation, AddVariantMutationVariables>;
export const SetStockDocument = new TypedDocumentString(`
    mutation SetStock($input: StockInput!) {
  setStock(input: $input) {
    id
    stock
    reserved
  }
}
    `) as unknown as TypedDocumentString<SetStockMutation, SetStockMutationVariables>;