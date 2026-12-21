import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useParams } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { type Order, api } from '../api.ts';
import { Loading, Notice, Problem } from '../states.tsx';
import { openPayment } from '../telegram.ts';
import { problemText, useTexts } from '../texts.ts';

const POLL_MS: Partial<Record<Order['status'], number>> = {
  pending_payment: 3000,
  accepted: 15_000,
  shipped: 60_000,
};

export function OrderPage() {
  const { id = '' } = useParams();
  const { data, error, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.order(id),
    staleTime: 0,
    refetchInterval: ({ state }) => (state.data ? (POLL_MS[state.data.status] ?? false) : false),
  });
  if (data) return <Details order={data} />;
  if (!error) return <Loading />;
  return error.message === 'offline' ? (
    <Problem error={error} retry={() => void refetch()} />
  ) : (
    <Problem error={new Error('not_found')} />
  );
}

function Details({ order }: { order: Order }) {
  const t = useTexts();
  const language = useLanguage();
  const paidLate = order.history.some((event) => event.type === 'paid_too_late');
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl tracking-tight">{t.order(order.number)}</h1>
      <p className="mt-1 text-lg" role="status">
        {t.statuses[order.status]}
      </p>
      <Timeline order={order} />
      {order.status === 'pending_payment' && <Payment order={order} />}
      {paidLate && <Notice>{t.paidLate}</Notice>}
      {order.status === 'expired' && !order.paid && <Notice tone="plain">{t.expiredNote}</Notice>}
      {order.status === 'cancelled' && order.paid && !paidLate && (
        <Notice tone="plain">{t.cancelledPaid}</Notice>
      )}

      <ul className="mt-8 border-t border-line">
        {order.items.map((item) => (
          <li
            key={`${item.name.en}-${item.size}-${item.color.en}`}
            className="flex justify-between gap-4 border-b border-line py-3"
          >
            <span>
              <span className="block font-medium">{item.name[language]}</span>
              <span className="text-sm text-muted">
                {item.color[language]}, {item.size === 'ONE' ? t.oneSize : item.size} ×{' '}
                {item.quantity}
              </span>
            </span>
            <span className="font-medium whitespace-nowrap">
              {money(item.price * item.quantity)}
            </span>
          </li>
        ))}
        <li className="flex justify-between py-3 text-xl font-semibold">
          <span>{t.total}</span>
          <span>{money(order.total)}</span>
        </li>
      </ul>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <Fact name={t.delivery}>
          {order.cityName}, {order.warehouseName}
          {order.trackingNumber && (
            <span className="mt-1 block">
              {t.tracking}: <span className="font-medium tabular-nums">{order.trackingNumber}</span>
            </span>
          )}
        </Fact>
        <Fact name={t.recipient}>
          {order.recipientName}
          <span className="block">{order.phone}</span>
        </Fact>
        <Fact name={t.payment}>
          {order.paymentMethod === 'cod'
            ? t.payOnDelivery
            : order.paid
              ? t.paidByCard
              : t.payByCard}
        </Fact>
      </dl>
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const STEPS = {
  card: ['created', 'paid', 'shipped', 'completed'],
  cod: ['created', 'accepted', 'shipped', 'completed'],
} as const;

/** The shop's thread with a knot for every step that is done. */
function Timeline({ order }: { order: Order }) {
  const t = useTexts();
  const language = useLanguage();
  const time = new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  if (order.status === 'cancelled' || order.status === 'expired') return <div className="my-6" />;

  const steps = STEPS[order.paymentMethod].map((step) => ({
    step,
    at: order.history.find((event) => event.type === step)?.at,
  }));
  const last = steps.findLastIndex(({ at }) => at);
  return (
    <ol className="my-8 sm:grid sm:grid-cols-4">
      {steps.map(({ step, at }, index) => {
        const isLast = index === steps.length - 1;
        return (
          <li
            key={step}
            className={`relative pl-8 text-sm sm:pt-7 sm:pr-2 sm:pl-0 ${isLast ? '' : 'pb-5 sm:pb-0'}`}
          >
            {!isLast && (
              <span
                className={`absolute top-1 left-2 h-full border-l-2 sm:top-2 sm:left-0 sm:h-auto sm:w-full sm:border-t-2 sm:border-l-0 ${index < last ? 'border-thread' : 'border-dashed border-line'}`}
              />
            )}
            <span
              className={`absolute top-0 left-0 size-4.5 rounded-full border-2 ${at ? 'border-thread bg-thread' : 'border-line bg-paper'}`}
            />
            <span className={`block ${at ? 'font-medium' : 'text-muted'}`}>{t.steps[step]}</span>
            {at && (
              <time dateTime={at} className="block text-xs text-muted">
                {time.format(new Date(at))}
              </time>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Payment({ order }: { order: Order }) {
  const t = useTexts();
  const language = useLanguage();
  const queries = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const refresh = () => queries.invalidateQueries({ queryKey: ['order', order.id] });
  const pay = useMutation({
    mutationFn: () => api.pay(order.id),
    onSuccess: ({ url }) => openPayment(url),
    onError: refresh,
  });
  const cancel = useMutation({ mutationFn: () => api.cancel(order.id), onSettled: refresh });
  const problem = pay.error ?? cancel.error;

  if (order.paymentInProgress) return <Notice tone="plain">{t.paymentInProgress}</Notice>;
  return (
    <section className="panel grid gap-4 p-5" aria-label={t.payment}>
      {order.paymentFailed && <Notice>{t.paymentFailed}</Notice>}
      {order.reservedUntil && (
        <p>
          {t.heldUntil(
            new Date(order.reservedUntil).toLocaleTimeString(language, {
              hour: '2-digit',
              minute: '2-digit',
            }),
          )}
        </p>
      )}
      {problem && <Notice>{problemText(t, problem)}</Notice>}
      {confirming ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="w-full font-medium">{t.confirmCancel}</p>
          <button
            type="button"
            className="button-quiet"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
          >
            {t.yesCancel}
          </button>
          <button type="button" className="button-quiet" onClick={() => setConfirming(false)}>
            {t.keep}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="button grow"
            disabled={pay.isPending}
            onClick={() => pay.mutate()}
          >
            {order.paymentFailed ? t.payAgain : `${t.payNow} ${money(order.total)}`}
          </button>
          <button
            type="button"
            className="button-quiet min-h-12"
            onClick={() => setConfirming(true)}
          >
            {t.cancelOrder}
          </button>
        </div>
      )}
    </section>
  );
}
