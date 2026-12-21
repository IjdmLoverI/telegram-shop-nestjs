import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { CancelOrder, CompleteOrder, OrderQuery, ResendToCrm, ShipOrder, run } from '../api.ts';
import type { OrderDetailsFragment } from '../graphql/graphql.ts';
import { CrmLabel, Fact, Failure, StatusLabel, TextField, Waiting } from '../parts.tsx';
import { useTexts } from '../texts.ts';

export function OrderPage() {
  const t = useTexts();
  const { id = '' } = useParams();
  const { data, error, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => run(OrderQuery, { id }),
    refetchInterval: 5000,
  });
  return (
    <>
      <Link to="/" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
        ← {t.orders}
      </Link>
      {error && !data ? (
        <Failure error={error} retry={() => void refetch()} />
      ) : data ? (
        <Details order={data.order} />
      ) : (
        <Waiting />
      )}
    </>
  );
}

function Details({ order }: { order: OrderDetailsFragment }) {
  const t = useTexts();
  const language = useLanguage();
  const time = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h1 className="text-2xl">{t.order(order.number)}</h1>
        <span className="text-lg">
          <StatusLabel status={order.status} />
        </span>
      </div>
      <p className="mb-6 text-sm text-muted">{time.format(new Date(order.createdAt))}</p>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid grid-cols-1 gap-6">
          <Actions key={order.status} order={order} />
          <section className="panel px-5 py-2">
            <ul>
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 border-b border-line py-3">
                  <span>
                    <span className="block font-medium">
                      {language === 'uk' ? item.nameUk : item.nameEn}
                    </span>
                    <span className="text-sm text-muted">
                      {language === 'uk' ? item.colorUk : item.colorEn}, {item.size} ×{' '}
                      {item.quantity}, {item.sku}
                    </span>
                  </span>
                  <span className="font-medium whitespace-nowrap">
                    {money(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between py-3 text-lg font-semibold">
              <span>{t.total}</span>
              <span>{money(order.total)}</span>
            </p>
          </section>
          <section className="panel p-5">
            <h2 className="mb-3 text-lg">{t.history}</h2>
            <ol className="grid gap-2 text-sm">
              {order.history.map((event) => (
                <li key={event.id} className="flex justify-between gap-4">
                  <span>
                    {t.events[event.type]}
                    {event.details && <span className="text-muted"> ({event.details})</span>}
                  </span>
                  <time dateTime={event.createdAt} className="whitespace-nowrap text-muted">
                    {time.format(new Date(event.createdAt))}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="grid grid-cols-1 gap-6">
          <Crm order={order} />
          <dl className="panel grid gap-4 p-5">
            <Fact name={t.recipient}>
              {order.recipientName}
              <a href={`tel:${order.phone}`} className="block underline underline-offset-4">
                {order.phone}
              </a>
            </Fact>
            <Fact name={t.delivery}>
              {order.cityName}, {order.warehouseName}
            </Fact>
            {order.trackingNumber && (
              <Fact name={t.tracking}>
                <span className="tabular-nums">{order.trackingNumber}</span>
              </Fact>
            )}
            <Fact name={t.payment}>
              {order.paymentMethod === 'cod' ? t.cod : order.paidAt ? t.paidByCard : t.card}
            </Fact>
            {order.comment && <Fact name={t.comment}>{order.comment}</Fact>}
          </dl>
        </div>
      </div>
    </>
  );
}

function useRefresh() {
  const queries = useQueryClient();
  return () => queries.invalidateQueries();
}

function Actions({ order }: { order: OrderDetailsFragment }) {
  const t = useTexts();
  const refresh = useRefresh();
  const [tracking, setTracking] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { id } = order;
  const ship = useMutation({
    mutationFn: () => run(ShipOrder, { id, trackingNumber: tracking }),
    onSuccess: refresh,
  });
  const complete = useMutation({
    mutationFn: () => run(CompleteOrder, { id }),
    onSuccess: refresh,
  });
  const cancel = useMutation({ mutationFn: () => run(CancelOrder, { id }), onSuccess: refresh });
  const error = ship.error ?? complete.error ?? cancel.error;

  if (order.status !== 'accepted' && order.status !== 'shipped') return null;
  if (order.status === 'shipped') {
    return (
      <section className="panel grid gap-4 p-5">
        {error && <Failure error={error} />}
        <button
          type="button"
          className="button"
          disabled={complete.isPending}
          onClick={() => complete.mutate()}
        >
          {t.complete}
        </button>
      </section>
    );
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    ship.mutate();
  };
  return (
    <section className="panel grid gap-4 p-5">
      {error && <Failure error={error} />}
      <form className="grid items-end gap-3 sm:grid-cols-[1fr_auto]" onSubmit={submit}>
        <TextField
          label={t.tracking}
          value={tracking}
          onChange={setTracking}
          inputMode="numeric"
          placeholder={t.trackingHint}
        />
        <button type="submit" className="button" disabled={ship.isPending}>
          {t.ship}
        </button>
      </form>
      {confirming ? (
        <div className="border-t border-line pt-4">
          <p>{t.confirmCancel}</p>
          {order.paidAt && <p className="mt-1 text-warn">{t.refundNote}</p>}
          {order.crm.crmOrderId && <p className="mt-1 text-warn">{t.crmCancelNote}</p>}
          <div className="mt-3 flex gap-3">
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
        </div>
      ) : (
        <button
          type="button"
          className="min-h-11 justify-self-start text-sm text-muted underline underline-offset-4 hover:text-ink"
          onClick={() => setConfirming(true)}
        >
          {t.cancel}
        </button>
      )}
    </section>
  );
}

function Crm({ order: { id, crm } }: { order: OrderDetailsFragment }) {
  const t = useTexts();
  const refresh = useRefresh();
  const resend = useMutation({
    mutationFn: () => run(ResendToCrm, { id }),
    onSuccess: refresh,
  });
  return (
    <section className="panel p-5">
      <h2 className="flex justify-between gap-4 text-lg">
        {t.crm}
        <span className="text-base">
          <CrmLabel state={crm.state} />
        </span>
      </h2>
      {crm.crmOrderId && <p className="mt-1 text-sm text-muted">{t.crmId(crm.crmOrderId)}</p>}
      {crm.lastError && (
        <p className="mt-2 text-sm break-words text-muted">
          {t.attempts(crm.attempts)}. {crm.lastError}
        </p>
      )}
      {resend.error && <Failure error={resend.error} />}
      {crm.state === 'failed' && (
        <button
          type="button"
          className="button mt-4"
          disabled={resend.isPending}
          onClick={() => resend.mutate()}
        >
          {t.resend}
        </button>
      )}
    </section>
  );
}
