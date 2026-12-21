import { type Page, type Route, expect, test } from '@playwright/test';
import * as data from './layout.data.ts';

/** Phones, half windows and monitors; the last three are laptops with the page zoomed in. */
const WINDOWS = [
  [320, 640],
  [390, 844],
  [600, 900],
  [768, 1024],
  [900, 700],
  [962, 962],
  [1024, 768],
  [1100, 800],
  [1366, 768],
  [1920, 1080],
  [1093, 526],
  [911, 438],
  [960, 464],
] as const;

/** `never` keeps the page waiting, `broken` drops the connection, `closed` asks to sign in. */
type Reply = object | 'never' | 'broken' | 'closed';
/** Path of the API, or name of the GraphQL operation, to what it answers. */
type Replies = Record<string, Reply>;

interface State {
  name: string;
  path: string;
  replies?: Replies;
  cart?: boolean;
  /** Brings the page into the state: opens a menu, submits a form. */
  act?: (page: Page) => Promise<unknown>;
  /** Is on the page once the state is reached. */
  ready: string;
}

const refusal = (code: string) => ({ status: 409, code });
const button = (page: Page, name: RegExp) => page.getByRole('button', { name }).first();
const PAY = /^(Оплатити|Pay) /;

const SHOP: State[] = [
  { name: 'catalogue', path: '/', ready: 'main li' },
  {
    name: 'catalogue, loading',
    path: '/',
    replies: { '/api/products': 'never' },
    ready: '[role=status]',
  },
  {
    name: 'catalogue, no answer',
    path: '/',
    replies: { '/api/products': 'broken' },
    ready: '[role=alert]',
  },
  {
    name: 'opened outside Telegram',
    path: '/',
    replies: { '/api/shop': { ...data.shop, demo: false } },
    ready: '[role=alert]',
  },
  {
    name: 'product, no size chosen, size chart open',
    path: '/products/item-0',
    act: async (page) => {
      await button(page, /^(Додати в кошик|Add to cart)$/).click();
      await page.locator('summary').click();
    },
    ready: '#size-error',
  },
  {
    name: 'product, sold out',
    path: '/products/item-0',
    replies: { '/api/products/item-0': data.product(0) },
    ready: 'article',
  },
  { name: 'empty cart', path: '/cart', ready: 'main a' },
  { name: 'cart', path: '/cart', cart: true, ready: '[data-testid=total]' },
  {
    name: 'cart, not enough pieces',
    path: '/cart',
    cart: true,
    replies: { '/api/cart': data.cartLines(1) },
    ready: '[role=alert]',
  },
  {
    name: 'checkout, every field wrong',
    path: '/checkout',
    cart: true,
    act: async (page) => {
      await page.getByRole('textbox').first().fill('');
      await page.locator('[type=tel]').fill('');
      await button(page, PAY).click();
    },
    ready: '[aria-invalid=true]',
  },
  {
    name: 'checkout, list of cities',
    path: '/checkout',
    cart: true,
    act: (page) => page.getByRole('combobox').first().fill('Пере'),
    ready: '[role=option]',
  },
  {
    name: 'checkout, list of branches',
    path: '/checkout',
    cart: true,
    act: async (page) => {
      await page.getByRole('combobox').first().fill('Пере');
      await page.getByRole('option').first().click();
      await page.getByRole('combobox').nth(1).click();
    },
    ready: '[role=option]',
  },
  {
    name: 'checkout, refused',
    path: '/checkout',
    cart: true,
    replies: { '/api/orders': refusal('out_of_stock') },
    act: async (page) => {
      for (const index of [0, 1]) {
        await page.getByRole('combobox').nth(index).fill('Пере');
        await page.getByRole('option').first().click();
      }
      await button(page, PAY).click();
    },
    ready: '[role=alert]',
  },
  { name: 'no orders', path: '/orders', replies: { '/api/orders': [] }, ready: 'main a' },
  { name: 'orders', path: '/orders', ready: 'main li' },
  {
    name: 'unpaid order, cancelling',
    path: '/orders/1',
    act: (page) => button(page, /^(Скасувати|Cancel)/).click(),
    ready: 'main section',
  },
  {
    name: 'order, card declined',
    path: '/orders/1',
    replies: { '/api/orders/1': data.order('pending_payment', { paymentFailed: true }) },
    ready: '[role=alert]',
  },
  {
    name: 'received order',
    path: '/orders/1',
    replies: {
      '/api/orders/1': data.order('completed', {
        paid: true,
        trackingNumber: '20450000000001',
        history: data.paidHistory,
      }),
    },
    ready: 'time',
  },
  {
    name: 'order paid too late',
    path: '/orders/1',
    replies: {
      '/api/orders/1': data.order('expired', {
        paid: true,
        history: [{ type: 'paid_too_late', at: '2026-12-21T14:44:00.000Z' }],
      }),
    },
    ready: '[role=alert]',
  },
  { name: 'unknown page', path: '/nothing', ready: '[role=alert]' },
  {
    name: 'demo page, empty',
    path: '/demo',
    replies: { '/api/demo/activity': data.activity(false) },
    ready: 'main section',
  },
  { name: 'demo page', path: '/demo', ready: 'main section li' },
  {
    name: 'assistant',
    path: '/',
    act: (page) => button(page, /^(Запитати|Ask)$/).click(),
    ready: 'dialog[open]',
  },
  {
    name: 'assistant, answers',
    path: '/products/item-0',
    act: async (page) => {
      await button(page, /^(Запитати|Ask)$/).click();
      for (const text of ['Який розмір мені підійде, якщо зріст 178, а вага 72?', 'Ціна?']) {
        await page.locator('dialog input').fill(text);
        await page.locator('dialog [type=submit]').click();
        await expect(page.locator('dialog [type=submit]')).toBeEnabled();
      }
    },
    ready: 'dialog a',
  },
];

const ADMIN: State[] = [
  { name: 'login', path: '/admin', replies: { Summary: 'closed' }, ready: 'form' },
  {
    name: 'login, wrong password',
    path: '/admin',
    replies: { Summary: 'closed', '/api/admin/login': refusal('wrong_password') },
    act: (page) => page.locator('[type=submit]').click(),
    ready: '[role=alert]',
  },
  { name: 'orders', path: '/admin', ready: 'main li' },
  {
    name: 'no orders',
    path: '/admin',
    replies: { Orders: { orders: data.adminOrders(false) } },
    ready: 'main p',
  },
  {
    name: 'orders, no answer',
    path: '/admin',
    replies: { Orders: 'broken' },
    ready: '[role=alert]',
  },
  {
    name: 'order to ship, cancelling, not in the CRM',
    path: '/admin/orders/1',
    replies: { Order: { order: data.adminOrder('accepted', data.crmFailure) } },
    act: (page) => button(page, /^(Скасувати|Cancel)/).click(),
    ready: 'main section',
  },
  { name: 'shipped order', path: '/admin/orders/1', ready: 'main section' },
  { name: 'products', path: '/admin/products', ready: 'main li' },
  { name: 'new product', path: '/admin/products/new', ready: 'form' },
  {
    name: 'product, adding an option, refused',
    path: '/admin/products/1',
    replies: { AddVariant: 'broken', SaveProduct: 'broken' },
    act: async (page) => {
      await page.locator('summary').click();
      await page.locator('details [type=submit]').click();
      await page.locator('form [type=submit]').first().click();
    },
    ready: 'details [role=alert]',
  },
];

const REPLIES: Replies = {
  '/api/shop': data.shop,
  '/api/session': { token: 'test', language: 'uk' },
  '/api/products': data.products,
  '/api/products/item-0': data.product(3),
  '/api/cart': data.cartLines(10),
  '/api/delivery/cities': data.cities,
  '/api/delivery/warehouses': data.warehouses,
  '/api/orders': data.orders,
  '/api/orders/1': data.order('pending_payment'),
  '/api/assistant': data.answer,
  '/api/demo/activity': data.activity(true),
  Summary: { summary: data.summary },
  Orders: { orders: data.adminOrders(true) },
  Order: { order: data.adminOrder('shipped') },
  Products: { products: data.adminProducts },
  Product: { product: data.adminProducts[0] },
};

async function answer(route: Route, replies: Replies): Promise<void> {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  const operation = /(?:query|mutation) (\w+)/.exec(request.postData() ?? '')?.[1];
  const reply = replies[path === '/graphql' ? operation! : path];
  if (reply === 'never') return;
  if (reply === 'broken') return route.abort();
  if (reply === 'closed') return route.fulfill({ status: 401, json: {} });
  if (reply === undefined) return route.fulfill({ status: 404, json: { code: 'not_found' } });
  const { status = 200, ...json } = reply as { status?: number };
  if (typeof status === 'number' && 'code' in json) return route.fulfill({ status, json });
  return route.fulfill({ json: path === '/graphql' ? { data: reply } : reply });
}

for (const [area, states] of Object.entries({ shop: SHOP, admin: ADMIN })) {
  for (const language of ['uk', 'en'] as const) {
    for (const state of states) {
      test(`${area}, ${language}: ${state.name}`, async ({ page }) => {
        await page.addInitScript(
          ({ language, cart }) => {
            localStorage.setItem('language', language);
            localStorage.setItem('cart', JSON.stringify(cart));
          },
          { language, cart: state.cart ? { [data.CART_IDS[0]]: 3, [data.CART_IDS[1]]: 1 } : {} },
        );
        const replies = { ...REPLIES, ...state.replies };
        await page.route(/\/(api|graphql)(\/|$)/, (route) => answer(route, replies));
        await page.goto(state.path);
        await state.act?.(page);
        await expect(page.locator(state.ready).first()).toBeVisible();
        await expectToFitEverywhere(page);
      });
    }
  }
}

test('demo payment page', async ({ page, request }) => {
  const json = async (path: string, options: object = {}) =>
    (await request.fetch(path, options)).json();
  const { token } = await json('/api/session', { method: 'POST', data: { language: 'uk' } });
  const headers = { authorization: `Bearer ${token}` };
  const { price, variants } = await json('/api/products/tee-lad');
  const [city] = await json('/api/delivery/cities?q=Київ', { headers });
  const [branch] = await json(`/api/delivery/warehouses?city=${city.ref}`, { headers });
  const { id } = await json('/api/orders', {
    method: 'POST',
    headers: { ...headers, 'idempotency-key': crypto.randomUUID() },
    data: {
      items: [{ variantId: variants[0].id, quantity: 1 }],
      expectedTotal: price,
      paymentMethod: 'card',
      recipientName: 'Демченко Олена',
      phone: '0501234567',
      cityRef: city.ref,
      cityName: city.name,
      warehouseRef: branch.ref,
    },
  });
  const { url } = await json(`/api/orders/${id}/pay`, { method: 'POST', headers });
  await page.goto(url);
  await expect(page.getByRole('button').first()).toBeVisible();
  await expectToFitEverywhere(page);
});

async function expectToFitEverywhere(page: Page): Promise<void> {
  const problems: string[] = [];
  for (const [width, height] of WINDOWS) {
    await page.setViewportSize({ width, height });
    const found = await page.evaluate(findProblems);
    problems.push(...found.map((problem) => `${width}x${height}: ${problem}`));
  }
  expect(problems).toEqual([]);
}

/** Runs in the page. */
function findProblems(): string[] {
  const problems = new Set<string>();
  const nameOf = (element: Element) =>
    `<${element.tagName.toLowerCase()}> "${(element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 40)}"`;
  const dialog = document.querySelector('dialog[open]');
  const root = dialog ?? document.body;
  const visible = (element: Element) =>
    element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
    // Text for screen readers only is one pixel large on purpose.
    element.getBoundingClientRect().width > 1;
  const all = [...root.querySelectorAll('*')].filter(visible);

  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth) problems.add('the page scrolls sideways');

  for (const element of all) {
    const style = getComputedStyle(element);
    const field = element.matches('input, textarea, select');
    if (style.overflowX !== 'visible' && !field && element.scrollWidth > element.clientWidth + 1) {
      problems.add(`${nameOf(element)} is cut off or scrolls sideways`);
    }
    const scrolls = ['auto', 'scroll'].includes(style.overflowY);
    if (scrolls && element.scrollHeight > element.clientHeight + 1) {
      const least = Math.min(160, innerHeight * 0.4);
      if (element.clientHeight < least) problems.add(`${nameOf(element)} is squeezed into a box`);
    } else if (style.overflowY !== 'visible' && !field && !element.closest('svg')) {
      if (element.scrollHeight > element.clientHeight + 1)
        problems.add(`${nameOf(element)} is cut off`);
    }
  }

  // Pieces of text and controls: inside the window, not squeezed, not on top of each other.
  const controls = all.filter((element) =>
    element.matches('a, button, input, select, summary, textarea'),
  );
  const texts = all.filter(
    (element) =>
      !element.closest('svg') &&
      [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim(),
      ),
  );
  // Only the part that shows: text scrolled out of a box is not on top of its neighbours.
  const shown = (element: Element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const { left, top, right, bottom } = range.getBoundingClientRect();
    const box = { left, top, right, bottom };
    for (let one = element.parentElement; one && one !== root; one = one.parentElement) {
      if (getComputedStyle(one).overflowY === 'visible') continue;
      const frame = one.getBoundingClientRect();
      box.top = Math.max(box.top, frame.top);
      box.bottom = Math.min(box.bottom, frame.bottom);
    }
    return box;
  };
  const pieces = texts.map((element) => ({ element, box: shown(element) }));
  for (const { element, box } of pieces) {
    if (box.left < -1 || box.right > innerWidth + 1)
      problems.add(`${nameOf(element)} leaves the window`);
    const line = parseFloat(getComputedStyle(element).lineHeight) || 24;
    if (box.right - box.left < 60 && box.bottom - box.top > line * 4)
      problems.add(`${nameOf(element)} is squeezed`);
  }
  // Only something longer than any normal word, such as a raw error, may break in the middle.
  for (const element of texts) {
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      for (const { 0: word, index } of (node.nodeValue ?? '').matchAll(/\S+/g)) {
        if (word.length > 24 || /[-–/]/.test(word)) continue;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + word.length);
        const [first, ...others] = range.getClientRects();
        if (first && others.some((rect) => rect.top > first.bottom - 2)) {
          problems.add(`${nameOf(element)} breaks the word "${word}"`);
        }
      }
    }
  }
  const floating = (element: Element) => {
    for (let one: Element | null = element; one && one !== dialog; one = one.parentElement) {
      if (getComputedStyle(one).position === 'fixed' || one.matches('[role=listbox]')) return true;
    }
    return false;
  };
  const still = pieces.filter(({ element }) => !floating(element));
  still.forEach((one, index) => {
    for (const other of still.slice(index + 1)) {
      if (one.element.contains(other.element) || other.element.contains(one.element)) continue;
      const across =
        Math.min(one.box.right, other.box.right) - Math.max(one.box.left, other.box.left);
      const down =
        Math.min(one.box.bottom, other.box.bottom) - Math.max(one.box.top, other.box.top);
      if (across > 3 && down > 5) {
        problems.add(`${nameOf(one.element)} overlaps ${nameOf(other.element)}`);
      }
    }
  });

  // Every control can be scrolled to a place where a click reaches it.
  const listOpen = root.querySelector('[role=option]') !== null;
  if (!listOpen) {
    for (const control of controls) {
      control.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = control.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const reached = hit && (control.contains(hit) || hit.contains(control));
      if (!reached) problems.add(`${nameOf(control)} cannot be reached`);
    }
    scrollTo(0, 0);
  }
  return [...problems];
}
