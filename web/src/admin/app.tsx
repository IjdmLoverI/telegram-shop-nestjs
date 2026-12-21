import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router';
import { setLanguage, useLanguage } from '../ui/language.ts';
import { SummaryQuery, login, logout, run } from './api.ts';
import { OrderPage } from './pages/order.tsx';
import { OrdersPage } from './pages/orders.tsx';
import { ProductPage } from './pages/product.tsx';
import { ProductsPage } from './pages/products.tsx';
import { Failure, TextField, Waiting } from './parts.tsx';
import { useTexts } from './texts.ts';

export function App() {
  const t = useTexts();
  useEffect(() => {
    document.title = t.title;
  }, [t]);
  // Also answers whether the owner is signed in.
  const summary = useQuery({
    queryKey: ['summary'],
    queryFn: () => run(SummaryQuery),
    refetchInterval: 15_000,
  });

  if (summary.error?.message === 'not_signed_in') return <Login />;
  if (summary.error && !summary.data) {
    return <Failure error={summary.error} retry={() => void summary.refetch()} />;
  }
  if (!summary.data) return <Waiting />;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<OrdersPage summary={summary.data.summary} />} />
          <Route path="/orders/:id" element={<OrderPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/new" element={<ProductPage key="new" />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Header() {
  const t = useTexts();
  const queries = useQueryClient();
  const link =
    'inline-flex min-h-11 items-center font-medium underline-offset-8 decoration-2 decoration-thread hover:underline aria-[current=page]:underline';
  const quiet = 'inline-flex min-h-11 items-center text-sm text-muted hover:text-ink';
  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-6 border-b border-line py-2">
      <nav aria-label={t.menu} className="mr-auto flex gap-6">
        <NavLink to="/" end className={link}>
          {t.orders}
        </NavLink>
        <NavLink to="/products" className={link}>
          {t.products}
        </NavLink>
      </nav>
      <a href="/" className={quiet}>
        {t.toShop}
      </a>
      <LanguageButton className={quiet} />
      <button
        type="button"
        className={quiet}
        onClick={() => void logout().then(() => queries.resetQueries())}
      >
        {t.signOut}
      </button>
    </header>
  );
}

function LanguageButton({ className }: { className: string }) {
  const t = useTexts();
  const other = useLanguage() === 'uk' ? 'en' : 'uk';
  return (
    <button type="button" lang={other} className={className} onClick={() => setLanguage(other)}>
      {t.otherLanguage}
    </button>
  );
}

function Login() {
  const t = useTexts();
  const queries = useQueryClient();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const { data: shop } = useQuery({
    queryKey: ['shop'],
    queryFn: async () => (await (await fetch('/api/shop')).json()) as { demo: boolean },
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await login(name, password);
      await queries.resetQueries();
    } catch (problem) {
      setError(problem as Error);
    }
  };
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center px-4">
      <h1 className="mb-6 text-2xl">{t.title}</h1>
      {shop?.demo && (
        <p className="mb-6 rounded-lg border border-dashed border-line px-4 py-3 text-sm text-muted">
          {t.demoLogin}
        </p>
      )}
      <form className="grid gap-4" onSubmit={(event) => void submit(event)}>
        <TextField label={t.login} value={name} onChange={setName} autoComplete="username" />
        <TextField
          label={t.password}
          value={password}
          onChange={setPassword}
          type="password"
          autoComplete="current-password"
        />
        {error && <Failure error={error} />}
        <button type="submit" className="button">
          {t.signIn}
        </button>
      </form>
      <LanguageButton className="mt-4 min-h-11 justify-self-center text-sm text-muted hover:text-ink" />
    </main>
  );
}
