import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { OrdersQuery, run } from '../api.ts';
import type { OrderRowFragment, OrderStatus, SummaryQuery } from '../graphql/graphql.ts';
import { CrmLabel, Failure, StatusLabel, Waiting } from '../parts.tsx';
import { useTexts } from '../texts.ts';

const PAGE_SIZE = 20;

export function OrdersPage({ summary }: { summary: SummaryQuery['summary'] }) {
  const t = useTexts();
  const [params, setParams] = useSearchParams();
  const status = (Object.keys(t.statuses) as OrderStatus[]).find(
    (one) => one === params.get('status'),
  );
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [search, setSearch] = useState(params.get('search') ?? '');
  const asked = params.get('search') ?? '';

  const { data, error, refetch } = useQuery({
    queryKey: ['orders', status, asked, page],
    queryFn: () => run(OrdersQuery, { status: status ?? null, search: asked, page }),
    refetchInterval: 10_000,
    placeholderData: keepPreviousData,
  });

  const show = (changes: Record<string, string>) =>
    setParams(
      (before) => {
        const values = { ...Object.fromEntries(before), page: '', ...changes };
        return Object.entries(values).filter(([, value]) => value !== '');
      },
      { replace: true },
    );
  useEffect(() => {
    if (search === asked) return;
    const timer = setTimeout(() => show({ search }), 300);
    return () => clearTimeout(timer);
  });

  const pages = Math.max(1, Math.ceil((data?.orders.total ?? 0) / PAGE_SIZE));
  return (
    <>
      <h1 className="sr-only">{t.orders}</h1>
      <dl className="mb-6 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
        <Figure name={t.toShip} value={summary.toShip} />
        <Figure name={t.waitingForPayment} value={summary.waitingForPayment} />
        <Figure name={t.crmFailed} value={summary.crmFailed} alarm={summary.crmFailed > 0} />
        <Figure name={t.lowStock} value={summary.lowStock} />
        <Figure name={t.weekRevenue} value={money(summary.weekRevenue)} />
      </dl>
      <input
        type="search"
        className="field mb-3"
        aria-label={t.search}
        placeholder={t.search}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
        {[undefined, ...(Object.keys(t.statuses) as OrderStatus[])].map((one) => (
          <button
            key={one ?? 'all'}
            type="button"
            aria-pressed={one === status}
            className="min-h-11 shrink-0 rounded-full border border-line bg-card px-4 text-sm aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper"
            onClick={() => show({ status: one ?? '' })}
          >
            {one ? t.statuses[one] : t.all}
          </button>
        ))}
      </div>
      {error && !data && <Failure error={error} retry={() => void refetch()} />}
      {!data && !error && <Waiting />}
      {data?.orders.total === 0 && <p className="py-10 text-center text-muted">{t.noOrders}</p>}
      <ul className="grid gap-2">
        {data?.orders.items.map((order) => (
          <li key={order.id}>
            <Row order={order} />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            type="button"
            className="button-quiet"
            disabled={page === 1}
            onClick={() => show({ page: String(page - 1) })}
          >
            {t.previous}
          </button>
          <span className="text-sm">{t.page(page, pages)}</span>
          <button
            type="button"
            className="button-quiet"
            disabled={page >= pages}
            onClick={() => show({ page: String(page + 1) })}
          >
            {t.next}
          </button>
        </div>
      )}
    </>
  );
}

function Figure({
  name,
  value,
  alarm = false,
}: {
  name: string;
  value: number | string;
  alarm?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-muted">{name}</dt>
      <dd className={`text-2xl font-semibold tabular-nums ${alarm ? 'text-thread' : ''}`}>
        {value}
      </dd>
    </div>
  );
}

function Row({ order }: { order: OrderRowFragment }) {
  const t = useTexts();
  const language = useLanguage();
  const items = order.items
    .map(
      (item) =>
        `${language === 'uk' ? item.nameUk : item.nameEn}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`,
    )
    .join(', ');
  return (
    <Link
      to={`/orders/${order.id}`}
      className="panel grid grid-cols-[auto_1fr_auto] items-center gap-x-5 gap-y-1 px-4 py-3 transition-colors hover:border-ink sm:grid-cols-[4rem_10rem_1fr_9rem_7rem]"
    >
      <span className="font-semibold tabular-nums">№{order.number}</span>
      <StatusLabel status={order.status} />
      <span className="order-last col-span-3 min-w-0 sm:order-none sm:col-span-1">
        <span className="block truncate">{items}</span>
        <span className="block truncate text-sm text-muted">
          {order.recipientName}, {order.cityName}
        </span>
      </span>
      <span className="hidden text-sm sm:block">
        <CrmLabel state={order.crm.state} />
      </span>
      <span className="text-right">
        <span className="block font-semibold whitespace-nowrap">{money(order.total)}</span>
        <span className="block text-sm whitespace-nowrap text-muted">
          {order.paymentMethod === 'cod' ? t.cod : t.card}
        </span>
      </span>
    </Link>
  );
}
