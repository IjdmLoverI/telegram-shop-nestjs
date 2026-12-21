import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useLanguage } from '../../ui/language.ts';
import { type CrmFault, type DemoMessage, api } from '../api.ts';
import { Loading, Problem } from '../states.tsx';
import { useTexts } from '../texts.ts';

/** What the stand-ins for Telegram and KeyCRM have received. Exists only in the demo. */
export function DemoPage() {
  const t = useTexts();
  const language = useLanguage();
  const queries = useQueryClient();
  const refresh = () => queries.invalidateQueries({ queryKey: ['demo'] });
  const { data, error, refetch } = useQuery({
    queryKey: ['demo'],
    queryFn: api.demoActivity,
    refetchInterval: 2000,
  });
  const say = useMutation({ mutationFn: api.sayToBot, onSettled: refresh });
  const breakCrm = useMutation({ mutationFn: api.setCrmFault, onSettled: refresh });
  if (error && !data) return <Problem error={error} retry={() => void refetch()} />;
  if (!data) return <Loading />;
  const clock = (at: string) => new Date(at).toLocaleTimeString(language);

  return (
    <>
      <h1 className="text-3xl tracking-tight">{t.demoTitle}</h1>
      <p className="mt-2 max-w-2xl text-muted">{t.demoIntro}</p>
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-3">
        <Box title={t.customerChat}>
          <div className="mb-4 flex gap-2">
            {['/start', '/orders'].map((command) => (
              <button
                key={command}
                type="button"
                className="button-quiet"
                onClick={() => say.mutate(command)}
              >
                {command}
              </button>
            ))}
          </div>
          <Chat messages={data.customerChat} />
        </Box>
        <Box title={t.ownerChat}>
          <Chat messages={data.ownerChat} />
        </Box>
        <Box title={t.crmTitle}>
          {data.crmOrders.length === 0 && <p className="text-muted">{t.crmEmpty}</p>}
          <ul className="grid gap-3">
            {data.crmOrders.map((order) => (
              <li key={order.id} className="border-b border-line pb-3 last:border-0">
                <span className="flex justify-between gap-3">
                  <span className="font-semibold">{t.order(Number(order.source_uuid))}</span>
                  <span className="text-sm text-muted">{clock(order.receivedAt)}</span>
                </span>
                <span className="block text-sm text-muted">
                  {order.body.buyer.full_name}:{' '}
                  {order.body.products.map((item) => `${item.name} × ${item.quantity}`).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </Box>
        <Box title={t.crmFaultTitle} className="lg:col-span-2">
          <p className="mb-4 text-sm text-muted">{t.crmFaultNote}</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(t.crmFaults) as CrmFault[]).map((fault) => (
              <button
                key={fault}
                type="button"
                className="button-quiet aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper"
                aria-pressed={data.crmFault === fault}
                onClick={() => breakCrm.mutate(fault)}
              >
                {t.crmFaults[fault]}
              </button>
            ))}
          </div>
        </Box>
        <Box title={t.crmRequests}>
          <ol className="grid gap-1 font-mono text-xs break-words">
            {data.crmRequests.map((request, index) => (
              <li key={index}>
                {clock(request.at)} {request.what}
              </li>
            ))}
          </ol>
        </Box>
      </div>
    </>
  );
}

function Box({
  title,
  children,
  className = '',
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel p-5 ${className}`}>
      <h2 className="mb-4 text-lg">{title}</h2>
      {children}
    </section>
  );
}

function Chat({ messages }: { messages: DemoMessage[] }) {
  const t = useTexts();
  if (messages.length === 0) return <p className="text-muted">{t.noMessages}</p>;
  return (
    <ul className="grid gap-3">
      {messages.map((message, index) => (
        <li key={index} className="rounded-xl rounded-bl-none bg-paper px-4 py-3 text-sm">
          <p className="whitespace-pre-line">{message.text}</p>
          {message.link && (
            <a href={message.link.url} className="button-quiet mt-3 w-full">
              {message.link.label}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
