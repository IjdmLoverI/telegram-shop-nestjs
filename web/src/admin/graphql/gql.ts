/* eslint-disable */
import * as types from './graphql';



/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment OrderRow on Order {\n    id\n    number\n    status\n    paymentMethod\n    paidAt\n    total\n    recipientName\n    phone\n    cityName\n    createdAt\n    items {\n      id\n      nameUk\n      nameEn\n      quantity\n    }\n    crm {\n      state\n    }\n  }\n": typeof types.OrderRowFragmentDoc,
    "\n  fragment OrderDetails on Order {\n    id\n    number\n    status\n    paymentMethod\n    paidAt\n    total\n    recipientName\n    phone\n    cityName\n    warehouseName\n    comment\n    trackingNumber\n    createdAt\n    items {\n      id\n      sku\n      nameUk\n      nameEn\n      size\n      colorUk\n      colorEn\n      price\n      quantity\n    }\n    crm {\n      state\n      crmOrderId\n      attempts\n      lastError\n    }\n    history {\n      id\n      type\n      details\n      createdAt\n    }\n  }\n": typeof types.OrderDetailsFragmentDoc,
    "\n  fragment ProductDetails on Product {\n    id\n    slug\n    nameUk\n    nameEn\n    descriptionUk\n    descriptionEn\n    category\n    garment\n    photoUrl\n    price\n    active\n    variants {\n      id\n      sku\n      size\n      colorUk\n      colorEn\n      colorHex\n      stock\n      reserved\n    }\n  }\n": typeof types.ProductDetailsFragmentDoc,
    "\n  query Summary {\n    summary {\n      toShip\n      waitingForPayment\n      crmFailed\n      lowStock\n      weekRevenue\n    }\n  }\n": typeof types.SummaryDocument,
    "\n  query Orders($status: OrderStatus, $search: String, $page: Int!) {\n    orders(status: $status, search: $search, page: $page) {\n      total\n      items {\n        ...OrderRow\n      }\n    }\n  }\n": typeof types.OrdersDocument,
    "\n  query Order($id: ID!) {\n    order(id: $id) {\n      ...OrderDetails\n    }\n  }\n": typeof types.OrderDocument,
    "\n  mutation ShipOrder($id: ID!, $trackingNumber: String!) {\n    shipOrder(id: $id, trackingNumber: $trackingNumber) {\n      ...OrderDetails\n    }\n  }\n": typeof types.ShipOrderDocument,
    "\n  mutation CompleteOrder($id: ID!) {\n    completeOrder(id: $id) {\n      ...OrderDetails\n    }\n  }\n": typeof types.CompleteOrderDocument,
    "\n  mutation CancelOrder($id: ID!) {\n    cancelOrder(id: $id) {\n      ...OrderDetails\n    }\n  }\n": typeof types.CancelOrderDocument,
    "\n  mutation ResendToCrm($id: ID!) {\n    resendToCrm(id: $id) {\n      ...OrderDetails\n    }\n  }\n": typeof types.ResendToCrmDocument,
    "\n  query Products {\n    products {\n      ...ProductDetails\n    }\n  }\n": typeof types.ProductsDocument,
    "\n  query Product($id: ID!) {\n    product(id: $id) {\n      ...ProductDetails\n    }\n  }\n": typeof types.ProductDocument,
    "\n  mutation SaveProduct($input: ProductInput!) {\n    saveProduct(input: $input) {\n      ...ProductDetails\n    }\n  }\n": typeof types.SaveProductDocument,
    "\n  mutation AddVariant($input: VariantInput!) {\n    addVariant(input: $input) {\n      id\n    }\n  }\n": typeof types.AddVariantDocument,
    "\n  mutation SetStock($input: StockInput!) {\n    setStock(input: $input) {\n      id\n      stock\n      reserved\n    }\n  }\n": typeof types.SetStockDocument,
};
const documents: Documents = {
    "\n  fragment OrderRow on Order {\n    id\n    number\n    status\n    paymentMethod\n    paidAt\n    total\n    recipientName\n    phone\n    cityName\n    createdAt\n    items {\n      id\n      nameUk\n      nameEn\n      quantity\n    }\n    crm {\n      state\n    }\n  }\n": types.OrderRowFragmentDoc,
    "\n  fragment OrderDetails on Order {\n    id\n    number\n    status\n    paymentMethod\n    paidAt\n    total\n    recipientName\n    phone\n    cityName\n    warehouseName\n    comment\n    trackingNumber\n    createdAt\n    items {\n      id\n      sku\n      nameUk\n      nameEn\n      size\n      colorUk\n      colorEn\n      price\n      quantity\n    }\n    crm {\n      state\n      crmOrderId\n      attempts\n      lastError\n    }\n    history {\n      id\n      type\n      details\n      createdAt\n    }\n  }\n": types.OrderDetailsFragmentDoc,
    "\n  fragment ProductDetails on Product {\n    id\n    slug\n    nameUk\n    nameEn\n    descriptionUk\n    descriptionEn\n    category\n    garment\n    photoUrl\n    price\n    active\n    variants {\n      id\n      sku\n      size\n      colorUk\n      colorEn\n      colorHex\n      stock\n      reserved\n    }\n  }\n": types.ProductDetailsFragmentDoc,
    "\n  query Summary {\n    summary {\n      toShip\n      waitingForPayment\n      crmFailed\n      lowStock\n      weekRevenue\n    }\n  }\n": types.SummaryDocument,
    "\n  query Orders($status: OrderStatus, $search: String, $page: Int!) {\n    orders(status: $status, search: $search, page: $page) {\n      total\n      items {\n        ...OrderRow\n      }\n    }\n  }\n": types.OrdersDocument,
    "\n  query Order($id: ID!) {\n    order(id: $id) {\n      ...OrderDetails\n    }\n  }\n": types.OrderDocument,
    "\n  mutation ShipOrder($id: ID!, $trackingNumber: String!) {\n    shipOrder(id: $id, trackingNumber: $trackingNumber) {\n      ...OrderDetails\n    }\n  }\n": types.ShipOrderDocument,
    "\n  mutation CompleteOrder($id: ID!) {\n    completeOrder(id: $id) {\n      ...OrderDetails\n    }\n  }\n": types.CompleteOrderDocument,
    "\n  mutation CancelOrder($id: ID!) {\n    cancelOrder(id: $id) {\n      ...OrderDetails\n    }\n  }\n": types.CancelOrderDocument,
    "\n  mutation ResendToCrm($id: ID!) {\n    resendToCrm(id: $id) {\n      ...OrderDetails\n    }\n  }\n": types.ResendToCrmDocument,
    "\n  query Products {\n    products {\n      ...ProductDetails\n    }\n  }\n": types.ProductsDocument,
    "\n  query Product($id: ID!) {\n    product(id: $id) {\n      ...ProductDetails\n    }\n  }\n": types.ProductDocument,
    "\n  mutation SaveProduct($input: ProductInput!) {\n    saveProduct(input: $input) {\n      ...ProductDetails\n    }\n  }\n": types.SaveProductDocument,
    "\n  mutation AddVariant($input: VariantInput!) {\n    addVariant(input: $input) {\n      id\n    }\n  }\n": types.AddVariantDocument,
    "\n  mutation SetStock($input: StockInput!) {\n    setStock(input: $input) {\n      id\n      stock\n      reserved\n    }\n  }\n": types.SetStockDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment OrderRow on Order {\n    id\n    number\n    status\n    paymentMethod\n    paidAt\n    total\n    recipientName\n    phone\n    cityName\n    createdAt\n    items {\n      id\n      nameUk\n      nameEn\n      quantity\n    }\n    crm {\n      state\n    }\n  }\n"): typeof import('./graphql').OrderRowFragmentDoc;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment OrderDetails on Order {\n    id\n    number\n    status\n    paymentMethod\n    paidAt\n    total\n    recipientName\n    phone\n    cityName\n    warehouseName\n    comment\n    trackingNumber\n    createdAt\n    items {\n      id\n      sku\n      nameUk\n      nameEn\n      size\n      colorUk\n      colorEn\n      price\n      quantity\n    }\n    crm {\n      state\n      crmOrderId\n      attempts\n      lastError\n    }\n    history {\n      id\n      type\n      details\n      createdAt\n    }\n  }\n"): typeof import('./graphql').OrderDetailsFragmentDoc;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ProductDetails on Product {\n    id\n    slug\n    nameUk\n    nameEn\n    descriptionUk\n    descriptionEn\n    category\n    garment\n    photoUrl\n    price\n    active\n    variants {\n      id\n      sku\n      size\n      colorUk\n      colorEn\n      colorHex\n      stock\n      reserved\n    }\n  }\n"): typeof import('./graphql').ProductDetailsFragmentDoc;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Summary {\n    summary {\n      toShip\n      waitingForPayment\n      crmFailed\n      lowStock\n      weekRevenue\n    }\n  }\n"): typeof import('./graphql').SummaryDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Orders($status: OrderStatus, $search: String, $page: Int!) {\n    orders(status: $status, search: $search, page: $page) {\n      total\n      items {\n        ...OrderRow\n      }\n    }\n  }\n"): typeof import('./graphql').OrdersDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Order($id: ID!) {\n    order(id: $id) {\n      ...OrderDetails\n    }\n  }\n"): typeof import('./graphql').OrderDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ShipOrder($id: ID!, $trackingNumber: String!) {\n    shipOrder(id: $id, trackingNumber: $trackingNumber) {\n      ...OrderDetails\n    }\n  }\n"): typeof import('./graphql').ShipOrderDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CompleteOrder($id: ID!) {\n    completeOrder(id: $id) {\n      ...OrderDetails\n    }\n  }\n"): typeof import('./graphql').CompleteOrderDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelOrder($id: ID!) {\n    cancelOrder(id: $id) {\n      ...OrderDetails\n    }\n  }\n"): typeof import('./graphql').CancelOrderDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ResendToCrm($id: ID!) {\n    resendToCrm(id: $id) {\n      ...OrderDetails\n    }\n  }\n"): typeof import('./graphql').ResendToCrmDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Products {\n    products {\n      ...ProductDetails\n    }\n  }\n"): typeof import('./graphql').ProductsDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Product($id: ID!) {\n    product(id: $id) {\n      ...ProductDetails\n    }\n  }\n"): typeof import('./graphql').ProductDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SaveProduct($input: ProductInput!) {\n    saveProduct(input: $input) {\n      ...ProductDetails\n    }\n  }\n"): typeof import('./graphql').SaveProductDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddVariant($input: VariantInput!) {\n    addVariant(input: $input) {\n      id\n    }\n  }\n"): typeof import('./graphql').AddVariantDocument;
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetStock($input: StockInput!) {\n    setStock(input: $input) {\n      id\n      stock\n      reserved\n    }\n  }\n"): typeof import('./graphql').SetStockDocument;


export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}
