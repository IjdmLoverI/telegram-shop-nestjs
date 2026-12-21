import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { api } from '../api.ts';
import { Empty, Loading, Problem } from '../states.tsx';
import { useTexts } from '../texts.ts';

export function OrdersPage() {
  const t = useTexts();
  const language = useLanguage();
  const { data, error, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: api.orders,
    staleTime: 0,
  });
  if (error) return <Problem error={error} retry={() => void refetch()} />;
  if (!data) return <Loading />;
  if (data.length === 0) return <Empty>{t.noOrders}</Empty>;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-3xl tracking-tight">{t.orders}</h1>
      <ul className="grid gap-3">
        {data.map((order) => (
          <li key={order.id}>
            <Link
              to={`/orders/${order.id}`}
              className="panel block px-5 py-4 transition-colors hover:border-ink"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-semibold">{t.order(order.number)}</span>
                <span className={order.status === 'pending_payment' ? 'text-warn' : 'text-muted'}>
                  {t.statuses[order.status]}
                </span>
              </span>
              <span className="mt-1 flex justify-between gap-4 text-sm text-muted">
                <span className="truncate">
                  {order.items.map((item) => item.name[language]).join(', ')}
                </span>
                <span className="font-medium whitespace-nowrap text-ink">{money(order.total)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
