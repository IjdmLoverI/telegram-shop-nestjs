import {
  type Language,
  type Text,
  getLanguage,
  languageWasChosen,
  setLanguage,
} from '../ui/language.ts';
import type { GarmentName } from '../ui/garment.tsx';
import { initData } from './telegram.ts';

export type Category = 'tops' | 'knitwear' | 'bottoms' | 'dresses' | 'accessories';
export type OrderStatus =
  'pending_payment' | 'accepted' | 'shipped' | 'completed' | 'cancelled' | 'expired';
export type PaymentMethod = 'card' | 'cod';

export interface ProductCard {
  slug: string;
  name: Text;
  category: Category;
  garment: GarmentName;
  photoUrl: string | null;
  /** Kopecks. */
  price: number;
}
export interface ListedProduct extends ProductCard {
  colors: string[];
  inStock: boolean;
}
export interface Color extends Text {
  hex: string;
}
export interface SizeRow {
  size: string;
  heightMin: number;
  heightMax: number;
  weightMin: number;
  weightMax: number;
  chestMin: number;
  chestMax: number;
}
export interface Product extends ProductCard {
  description: Text;
  variants: { id: string; size: string; color: Color; available: number }[];
  sizeChart: SizeRow[];
}
export interface CartLine extends ProductCard {
  variantId: string;
  size: string;
  color: Color;
  available: number;
}
export interface City {
  ref: string;
  name: string;
  label: string;
}
export interface Warehouse {
  ref: string;
  number: string;
  name: string;
  type: 'branch' | 'locker' | 'point';
}
export interface OrderSummary {
  id: string;
  number: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paid: boolean;
  total: number;
  createdAt: string;
  items: { name: Text; color: Text; size: string; price: number; quantity: number }[];
}
export interface Order extends OrderSummary {
  recipientName: string;
  phone: string;
  cityName: string;
  warehouseName: string;
  trackingNumber: string | null;
  reservedUntil: string | null;
  paymentFailed: boolean;
  paymentInProgress: boolean;
  history: { type: string; at: string }[];
}
export interface ShopInfo {
  demo: boolean;
  assistant: boolean;
  reserveMinutes: number;
}
export interface Answer {
  text: string;
  products: ProductCard[];
}
export interface DemoMessage {
  text: string;
  at: string;
  link: { label: string; url: string } | null;
}
export type CrmFault = 'none' | 'lost_answer' | 'down';
export interface DemoActivity {
  crmFault: CrmFault;
  crmOrders: {
    id: number;
    source_uuid: string;
    receivedAt: string;
    body: { buyer: { full_name: string }; products: { name: string; quantity: number }[] };
  }[];
  crmRequests: { at: string; what: string }[];
  customerChat: DemoMessage[];
  ownerChat: DemoMessage[];
}

/** The server said no and gave a reason the shop can explain. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly details: { fields?: string[]; variantIds?: string[]; total?: number } = {},
  ) {
    super(code);
  }
}

const TOKEN = 'session';
let signingIn: Promise<string> | null = null;

async function request<T>(method: string, path: string, body?: unknown, headers = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('offline', 0);
  }
  const text = await response.text();
  const data: unknown = text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : null;
  if (response.ok) return data as T;
  const { code = 'unknown', ...details } = (data ?? {}) as { code?: string };
  throw new ApiError(code, response.status, details);
}

async function signIn(): Promise<string> {
  const session = await request<{ token: string; language: Language }>('POST', '/api/session', {
    initData,
    language: getLanguage(),
  });
  if (initData && !languageWasChosen()) setLanguage(session.language, false);
  localStorage.setItem(TOKEN, session.token);
  return session.token;
}

/** Signs in when it is needed for the first time and again when the session has run out. */
async function personal<T>(method: string, path: string, body?: unknown, headers = {}): Promise<T> {
  const send = (token: string) =>
    request<T>(method, path, body, { ...headers, authorization: `Bearer ${token}` });
  const freshToken = () => (signingIn ??= signIn().finally(() => (signingIn = null)));
  try {
    return await send(localStorage.getItem(TOKEN) ?? (await freshToken()));
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== 'not_signed_in') throw error;
    localStorage.removeItem(TOKEN);
    return send(await freshToken());
  }
}

/** Another person may have opened Telegram on this device. */
export function forgetSession(): void {
  localStorage.removeItem(TOKEN);
}

const query = (values: Record<string, string>) => new URLSearchParams(values).toString();

export const api = {
  shop: () => request<ShopInfo>('GET', '/api/shop'),
  products: () => request<ListedProduct[]>('GET', '/api/products'),
  product: (slug: string) => request<Product>('GET', `/api/products/${encodeURIComponent(slug)}`),
  cart: (variantIds: string[]) => request<CartLine[]>('POST', '/api/cart', { variantIds }),
  saveLanguage: (language: Language) =>
    personal<null>('PUT', '/api/session/language', { language }),
  cities: (q: string) => personal<City[]>('GET', `/api/delivery/cities?${query({ q })}`),
  warehouses: (city: string, q: string) =>
    personal<Warehouse[]>('GET', `/api/delivery/warehouses?${query({ city, q })}`),
  placeOrder: (order: object, key: string) =>
    personal<{ id: string; number: number }>('POST', '/api/orders', order, {
      'idempotency-key': key,
    }),
  orders: () => personal<OrderSummary[]>('GET', '/api/orders'),
  order: (id: string) => personal<Order>('GET', `/api/orders/${id}`),
  pay: (id: string) => personal<{ url: string }>('POST', `/api/orders/${id}/pay`),
  cancel: (id: string) => personal<null>('POST', `/api/orders/${id}/cancel`),
  ask: (question: string, language: Language, product?: string) =>
    personal<Answer>('POST', '/api/assistant', { question, language, product }),
  demoActivity: () => personal<DemoActivity>('GET', '/api/demo/activity'),
  setCrmFault: (fault: CrmFault) => personal<null>('POST', '/api/demo/crm-fault', { fault }),
  sayToBot: (text: string) => personal<null>('POST', '/api/demo/chat', { text }),
};
