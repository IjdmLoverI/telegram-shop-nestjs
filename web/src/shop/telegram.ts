/** The part of Telegram's Mini App script the shop uses: https://core.telegram.org/bots/webapps */
interface WebApp {
  colorScheme: 'light' | 'dark';
  ready(): void;
  expand(): void;
  openLink(url: string): void;
  onEvent(event: 'themeChanged', handler: () => void): void;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(handler: () => void): void;
    offClick(handler: () => void): void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp: WebApp };
  }
}

const KEY = 'telegram-init-data';

/** Telegram puts the signed launch data after `#`. It is kept for a reload of the page. */
export const initData: string | undefined = (() => {
  const fresh = new URLSearchParams(location.hash.slice(1)).get('tgWebAppData');
  if (fresh) sessionStorage.setItem(KEY, fresh);
  return fresh ?? sessionStorage.getItem(KEY) ?? undefined;
})();

export const telegram = () => (initData ? window.Telegram?.WebApp : undefined);

/** Loads Telegram's script only inside Telegram. The shop also works if it fails to load. */
export async function connectTelegram(): Promise<void> {
  if (!initData) return;
  await new Promise<void>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-web-app.js';
    script.onload = script.onerror = () => resolve();
    document.head.append(script);
    setTimeout(resolve, 3000);
  });
  const app = telegram();
  if (!app) return;
  const applyTheme = () => (document.documentElement.dataset.theme = app.colorScheme);
  applyTheme();
  app.onEvent('themeChanged', applyTheme);
  app.ready();
  app.expand();
}

/** In Telegram the payment page opens over the shop, which stays on the order. */
export function openPayment(url: string): void {
  const app = telegram();
  if (app) app.openLink(url);
  else location.assign(url);
}
