import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { setLanguage, useLanguage } from '../ui/language.ts';
import { api } from './api.ts';
import { Assistant } from './assistant.tsx';
import { useCart } from './cart.ts';
import { CartPage } from './pages/cart.tsx';
import { CatalogPage } from './pages/catalog.tsx';
import { CheckoutPage } from './pages/checkout.tsx';
import { DemoPage } from './pages/demo.tsx';
import { OrderPage } from './pages/order.tsx';
import { OrdersPage } from './pages/orders.tsx';
import { ProductPage } from './pages/product.tsx';
import { Problem } from './states.tsx';
import { initData, telegram } from './telegram.ts';
import { useTexts } from './texts.ts';

export function App() {
  const t = useTexts();
  const {
    data: shop,
    error,
    refetch,
  } = useQuery({ queryKey: ['shop'], queryFn: api.shop, staleTime: Infinity });
  useBackButton();
  useScrollToTop();
  useEffect(() => {
    document.title = t.shopName;
  }, [t]);

  if (error) return <Problem error={error} retry={() => void refetch()} />;
  if (!shop) return null;
  if (!shop.demo && !initData) return <Problem error={new Error('not_signed_in')} />;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="button sr-only z-20 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t.skip}
      </a>
      {shop.demo && <DemoBar />}
      <Header />
      <main
        id="content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl grow px-4 pb-28 outline-none sm:px-6"
      >
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/products/:slug" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage shop={shop} />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderPage />} />
          {shop.demo && <Route path="/demo" element={<DemoPage />} />}
          <Route path="*" element={<Problem error={new Error('not_found')} />} />
        </Routes>
      </main>
      {shop.assistant && <Assistant />}
    </div>
  );
}

function DemoBar() {
  const t = useTexts();
  return (
    <aside className="flex flex-wrap items-center justify-center gap-x-4 border-b border-line px-4 py-1 text-center text-sm text-muted">
      {t.demoBar}
      <Link
        to="/demo"
        className="inline-flex min-h-8 items-center text-ink underline underline-offset-4"
      >
        {t.demoLink}
      </Link>
      <a
        href="/admin"
        className="inline-flex min-h-8 items-center text-ink underline underline-offset-4"
      >
        {t.adminLink}
      </a>
    </aside>
  );
}

function Header() {
  const t = useTexts();
  const language = useLanguage();
  const count = Object.values(useCart()).reduce((sum, quantity) => sum + quantity, 0);
  const other = language === 'uk' ? 'en' : 'uk';
  const link =
    'inline-flex min-h-11 items-center underline-offset-8 decoration-2 decoration-thread hover:underline aria-[current=page]:underline';

  return (
    <header className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-6 pt-2">
        <Link
          to="/"
          className="mr-auto inline-flex min-h-12 items-center gap-2 text-xl font-semibold tracking-tight"
        >
          <Spindle />
          {t.shopName}
        </Link>
        <button
          type="button"
          lang={other}
          className="order-1 min-h-11 text-sm text-muted hover:text-ink sm:order-3"
          onClick={() => {
            setLanguage(other);
            void api.saveLanguage(other).catch(() => undefined);
          }}
        >
          {t.otherLanguage}
        </button>
        <nav aria-label={t.menu} className="order-2 flex w-full gap-6 sm:w-auto">
          <NavLink to="/" end className={link}>
            {t.catalog}
          </NavLink>
          <NavLink to="/orders" className={link}>
            {t.orders}
          </NavLink>
          <NavLink to="/cart" className={`${link} ml-auto gap-1.5 sm:ml-0`}>
            {t.cart}
            {count > 0 && (
              <span className="inline-grid h-6 min-w-6 place-items-center rounded-full bg-button px-1.5 text-sm font-semibold text-white">
                {count}
              </span>
            )}
          </NavLink>
        </nav>
      </div>
      <Thread />
    </header>
  );
}

function Spindle() {
  return (
    <svg viewBox="0 0 24 32" aria-hidden="true" className="h-8 w-6">
      <path d="M12 1v30" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 7c6 3 8 6 8 9s-2 6-8 9c-6-3-8-6-8-9s2-6 8-9z" fill="var(--button)" />
      <path d="M6 12.5l12 2.5M4.5 16l14.5 3" stroke="#fff" strokeOpacity=".55" strokeWidth="1.3" />
    </svg>
  );
}

/** The thread that runs off the spindle; on the order page it becomes the order's timeline. */
function Thread() {
  return (
    <svg
      viewBox="0 0 1200 12"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="mt-1 mb-6 h-3 w-full"
    >
      <path
        d="M0 4c60 0 90 5 160 5s120-7 220-7 180 8 300 8 160-6 260-6 170 4 260 3"
        fill="none"
        stroke="var(--thread)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Telegram's own "back" arrow takes the place of the browser's. */
function useBackButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    const button = telegram()?.BackButton;
    if (!button) return;
    if (pathname === '/') {
      button.hide();
      return;
    }
    const goBack = () => void navigate(-1);
    button.show();
    button.onClick(goBack);
    return () => button.offClick(goBack);
  }, [pathname, navigate]);
}

function useScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname]);
}
