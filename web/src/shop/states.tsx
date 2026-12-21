import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { problemText, useTexts } from './texts.ts';

export function Loading() {
  const t = useTexts();
  return (
    <p role="status" className="py-16 text-center text-muted">
      {t.loading}
    </p>
  );
}

export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  const t = useTexts();
  return (
    <div role="alert" className="mx-auto max-w-md px-4 py-16 text-center">
      <p className="mb-6 text-lg">{problemText(t, error)}</p>
      {retry ? (
        <button type="button" className="button" onClick={retry}>
          {t.retry}
        </button>
      ) : (
        <Link to="/" className="button">
          {t.toCatalog}
        </Link>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  const t = useTexts();
  return (
    <div className="py-16 text-center">
      <p className="mb-6 text-lg">{children}</p>
      <Link to="/" className="button">
        {t.toCatalog}
      </Link>
    </div>
  );
}

export function Notice({
  children,
  tone = 'warn',
}: {
  children: ReactNode;
  tone?: 'warn' | 'plain';
}) {
  return (
    <p
      role={tone === 'warn' ? 'alert' : 'note'}
      className={`rounded-lg border px-4 py-3 ${tone === 'warn' ? 'border-thread' : 'border-dashed border-line text-sm text-muted'}`}
    >
      {children}
    </p>
  );
}
