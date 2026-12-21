import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { Picture } from '../../ui/picture.tsx';
import { type CartLine, api } from '../api.ts';
import { MAX_PER_LINE, clearCart, setQuantity, useCart } from '../cart.ts';
import { Empty, Loading, Problem } from '../states.tsx';
import { useTexts } from '../texts.ts';

/** The cart with today's names, prices and stock. */
export function useCartLines() {
  const cart = useCart();
  const ids = Object.keys(cart).sort();
  const query = useQuery({
    queryKey: ['cart', ids],
    queryFn: () => api.cart(ids),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
  const lines = ids.flatMap((id) => {
    const line = query.data?.find((one) => one.variantId === id);
    return line ? { ...line, quantity: cart[id]! } : [];
  });
  return {
    ...query,
    isEmpty: ids.length === 0,
    lines,
    total: lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
    ready: lines.length > 0 && lines.every((line) => line.quantity <= line.available),
  };
}

export function CartPage() {
  const t = useTexts();
  const navigate = useNavigate();
  const { data, error, refetch, isEmpty, lines, total, ready } = useCartLines();
  if (error) return <Problem error={error} retry={() => void refetch()} />;
  if (isEmpty) return <Empty>{t.emptyCart}</Empty>;
  if (!data) return <Loading />;
  // Everything in the cart has been taken off sale.
  if (lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="mb-6 text-lg">{t.onlyLeft(0)}</p>
        <button type="button" className="button" onClick={clearCart}>
          {t.remove}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl tracking-tight">{t.cart}</h1>
      <ul className="mt-6">
        {lines.map((line) => (
          <Line key={line.variantId} line={line} />
        ))}
      </ul>
      <div className="mt-6 flex items-baseline justify-between text-xl font-semibold">
        <span>{t.total}</span>
        <span data-testid="total">{money(total)}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{t.deliveryNote}</p>
      <button
        type="button"
        className="button mt-6 w-full"
        disabled={!ready}
        onClick={() => void navigate('/checkout')}
      >
        {t.checkout}
      </button>
    </div>
  );
}

function Line({ line }: { line: CartLine & { quantity: number } }) {
  const t = useTexts();
  const language = useLanguage();
  const tooMany = line.quantity > line.available;
  const step = 'grid size-11 place-items-center text-xl disabled:opacity-35';
  return (
    <li className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 border-b border-line py-5">
      <Picture product={line} color={line.color.hex} className="rounded-lg" />
      <div>
        <div className="flex flex-wrap justify-between gap-x-3">
          <h2 className="leading-snug font-medium">
            <Link to={`/products/${line.slug}`} className="underline-offset-4 hover:underline">
              {line.name[language]}
            </Link>
          </h2>
          <p className="font-semibold whitespace-nowrap">{money(line.price * line.quantity)}</p>
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {line.color[language]}, {line.size === 'ONE' ? t.oneSize : line.size}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4">
          <div
            role="group"
            aria-label={t.quantity}
            className="flex items-center rounded-lg border border-line bg-card"
          >
            <button
              type="button"
              className={step}
              aria-label={t.less}
              disabled={line.quantity === 1}
              onClick={() => setQuantity(line.variantId, line.quantity - 1)}
            >
              −
            </button>
            <output className="min-w-7 text-center tabular-nums">{line.quantity}</output>
            <button
              type="button"
              className={step}
              aria-label={t.more}
              disabled={line.quantity >= Math.min(line.available, MAX_PER_LINE)}
              onClick={() => setQuantity(line.variantId, line.quantity + 1)}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="min-h-11 text-sm text-muted underline underline-offset-4 hover:text-ink"
            aria-label={`${t.remove}: ${line.name[language]}`}
            onClick={() => setQuantity(line.variantId, 0)}
          >
            {t.remove}
          </button>
        </div>
        {tooMany && (
          <p role="alert" className="mt-2 text-sm text-thread">
            {t.onlyLeft(line.available)}
          </p>
        )}
      </div>
    </li>
  );
}
