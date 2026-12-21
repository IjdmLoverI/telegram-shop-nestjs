import { type ReactNode, useId } from 'react';
import type { CrmState, OrderStatus } from './graphql/graphql.ts';
import { problemText, useTexts } from './texts.ts';

export function Waiting() {
  const t = useTexts();
  return (
    <p role="status" className="py-16 text-center text-muted">
      {t.loading}
    </p>
  );
}

export function Failure({ error, retry }: { error: Error; retry?: () => void }) {
  const t = useTexts();
  return (
    <div role="alert" className="rounded-lg border border-thread px-4 py-3">
      {problemText(t, error)}
      {retry && (
        <button type="button" className="button-quiet ml-4" onClick={retry}>
          {t.retry}
        </button>
      )}
    </div>
  );
}

const STATUS_COLOR: Record<OrderStatus, string> = {
  pending_payment: 'text-warn',
  accepted: 'text-thread',
  shipped: 'text-ink',
  completed: 'text-good',
  cancelled: 'text-muted',
  expired: 'text-muted',
};

export function StatusLabel({ status }: { status: OrderStatus }) {
  const t = useTexts();
  return <span className={`font-medium ${STATUS_COLOR[status]}`}>{t.statuses[status]}</span>;
}

export function CrmLabel({ state }: { state: CrmState }) {
  const t = useTexts();
  const color = { sent: 'text-good', failed: 'text-thread', retrying: 'text-warn' }[
    state as string
  ];
  return <span className={color ?? 'text-muted'}>{t.crmStates[state]}</span>;
}

export function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  long = false,
  ...input
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  long?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: 'numeric' | 'decimal';
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm">
        {label}
      </label>
      {long ? (
        <textarea
          id={id}
          rows={3}
          className="field field-sizing-content py-2.5"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          id={id}
          type="text"
          className="field"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          {...input}
        />
      )}
    </div>
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm">
        {label}
      </label>
      <select
        id={id}
        className="field"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {(Object.entries(options) as [T, string][]).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
