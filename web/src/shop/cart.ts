import { useSyncExternalStore } from 'react';

const KEY = 'cart';
const CHECKOUT_KEY = 'checkout-key';
export const MAX_PER_LINE = 10;

/** Variant id to quantity. Prices and names always come fresh from the server. */
export type Cart = Readonly<Record<string, number>>;

const listeners = new Set<() => void>();
let cart: Cart = read();

function read(): Cart {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(([, quantity]) => Number.isInteger(quantity) && quantity > 0),
    );
  } catch {
    return {};
  }
}

function change(next: Cart): void {
  cart = next;
  localStorage.setItem(KEY, JSON.stringify(cart));
  sessionStorage.removeItem(CHECKOUT_KEY);
  for (const listener of listeners) listener();
}

export function setQuantity(variantId: string, quantity: number): void {
  const others = Object.entries(cart).filter(([id]) => id !== variantId);
  change(
    quantity > 0
      ? { ...cart, [variantId]: Math.min(quantity, MAX_PER_LINE) }
      : Object.fromEntries(others),
  );
}

export const quantityOf = (variantId: string) => cart[variantId] ?? 0;
export const clearCart = () => change({});

/**
 * One key per cart: if the answer to "Place the order" is lost and the customer presses again,
 * the server returns the same order.
 */
export function checkoutKey(): string {
  const saved = sessionStorage.getItem(CHECKOUT_KEY) ?? crypto.randomUUID();
  sessionStorage.setItem(CHECKOUT_KEY, saved);
  return saved;
}

export function useCart(): Cart {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => cart,
  );
}
