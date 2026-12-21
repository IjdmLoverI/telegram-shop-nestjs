import { graphql } from './graphql/index.ts';
import type { TypedDocumentString } from './graphql/graphql.ts';

/** A refusal of the owner API. `code` is translated for the owner. */
export class AdminError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

interface GraphQLAnswer<T> {
  data?: T | null;
  errors?: { message: string; extensions?: { code?: string } & Record<string, unknown> }[];
}

export async function run<Result, Variables>(
  document: TypedDocumentString<Result, Variables>,
  ...[variables]: Variables extends Record<string, never> ? [] : [Variables]
): Promise<Result> {
  let response: Response;
  try {
    response = await fetch('/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: document.toString(), variables }),
    });
  } catch {
    throw new AdminError('offline');
  }
  if (response.status === 401) throw new AdminError('not_signed_in');
  const answer = (await response.json().catch(() => ({}))) as GraphQLAnswer<Result>;
  const error = answer.errors?.[0];
  // Refusals of the order logic come as HTTP errors, and their code is the message.
  if (error) throw new AdminError(codeOf(error), error.extensions);
  if (!answer.data) throw new AdminError('unknown');
  return answer.data;
}

function codeOf(error: NonNullable<GraphQLAnswer<unknown>['errors']>[number]): string {
  const original = error.extensions?.originalError as { code?: string } | undefined;
  return original?.code ?? error.extensions?.code ?? 'unknown';
}

export async function login(name: string, password: string): Promise<void> {
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login: name, password }),
  }).catch(() => {
    throw new AdminError('offline');
  });
  if (response.ok) return;
  const body = (await response.json().catch(() => ({}))) as { code?: string };
  throw new AdminError(body.code ?? 'unknown');
}

export async function logout(): Promise<void> {
  await fetch('/api/admin/logout', { method: 'POST' });
}

graphql(`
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
`);

graphql(`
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
`);

graphql(`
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
`);

export const SummaryQuery = graphql(`
  query Summary {
    summary {
      toShip
      waitingForPayment
      crmFailed
      lowStock
      weekRevenue
    }
  }
`);

export const OrdersQuery = graphql(`
  query Orders($status: OrderStatus, $search: String, $page: Int!) {
    orders(status: $status, search: $search, page: $page) {
      total
      items {
        ...OrderRow
      }
    }
  }
`);

export const OrderQuery = graphql(`
  query Order($id: ID!) {
    order(id: $id) {
      ...OrderDetails
    }
  }
`);

export const ShipOrder = graphql(`
  mutation ShipOrder($id: ID!, $trackingNumber: String!) {
    shipOrder(id: $id, trackingNumber: $trackingNumber) {
      ...OrderDetails
    }
  }
`);

export const CompleteOrder = graphql(`
  mutation CompleteOrder($id: ID!) {
    completeOrder(id: $id) {
      ...OrderDetails
    }
  }
`);

export const CancelOrder = graphql(`
  mutation CancelOrder($id: ID!) {
    cancelOrder(id: $id) {
      ...OrderDetails
    }
  }
`);

export const ResendToCrm = graphql(`
  mutation ResendToCrm($id: ID!) {
    resendToCrm(id: $id) {
      ...OrderDetails
    }
  }
`);

export const ProductsQuery = graphql(`
  query Products {
    products {
      ...ProductDetails
    }
  }
`);

export const ProductQuery = graphql(`
  query Product($id: ID!) {
    product(id: $id) {
      ...ProductDetails
    }
  }
`);

export const SaveProduct = graphql(`
  mutation SaveProduct($input: ProductInput!) {
    saveProduct(input: $input) {
      ...ProductDetails
    }
  }
`);

export const AddVariant = graphql(`
  mutation AddVariant($input: VariantInput!) {
    addVariant(input: $input) {
      id
    }
  }
`);

export const SetStock = graphql(`
  mutation SetStock($input: StockInput!) {
    setStock(input: $input) {
      id
      stock
      reserved
    }
  }
`);
