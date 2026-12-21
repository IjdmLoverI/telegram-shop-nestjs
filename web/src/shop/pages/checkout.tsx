import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { money } from '../../ui/money.ts';
import {
  ApiError,
  type City,
  type PaymentMethod,
  type ShopInfo,
  type Warehouse,
  api,
} from '../api.ts';
import { checkoutKey, clearCart } from '../cart.ts';
import { Combobox, type Option } from '../combobox.tsx';
import { Empty, Loading, Notice, Problem } from '../states.tsx';
import { openPayment } from '../telegram.ts';
import { problemText, useTexts } from '../texts.ts';
import { useCartLines } from './cart.tsx';

type Field = 'recipientName' | 'phone' | 'cityRef' | 'warehouseRef';

const asCity = (city: City): City & Option => ({ ...city, id: city.ref });
const asBranch = (branch: Warehouse): Warehouse & Option => ({
  ...branch,
  id: branch.ref,
  label: branch.name,
});

export function CheckoutPage({ shop }: { shop: ShopInfo }) {
  const t = useTexts();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const cart = useCartLines();
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(shop.demo ? 'Демченко Олена' : '');
  const [phone, setPhone] = useState(shop.demo ? '050 123 45 67' : '');
  const [city, setCity] = useState<(City & Option) | null>(null);
  const [branch, setBranch] = useState<(Warehouse & Option) | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>('card');
  const [comment, setComment] = useState('');
  const [wrong, setWrong] = useState<Field[]>([]);

  const showWrong = (fields: Field[]) => {
    setWrong(fields);
    // After React has marked the fields, move to the first of them.
    setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus());
  };

  const place = useMutation({
    mutationFn: async () => {
      const order = await api.placeOrder(
        {
          items: cart.lines.map(({ variantId, quantity }) => ({ variantId, quantity })),
          expectedTotal: cart.total,
          paymentMethod: payment,
          recipientName: name,
          phone,
          cityRef: city!.ref,
          cityName: city!.name,
          warehouseRef: branch!.ref,
          comment,
        },
        checkoutKey(),
      );
      // The order exists. If the payment page fails now, the order page offers it again.
      const page = payment === 'card' ? await api.pay(order.id).catch(() => null) : null;
      return { id: order.id, page };
    },
    onSuccess: async ({ id, page }) => {
      await navigate(`/orders/${id}`, { replace: true });
      clearCart();
      void queries.invalidateQueries({ queryKey: ['products'] });
      if (page) openPayment(page.url);
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.code === 'invalid_request') showWrong((error.details.fields ?? []) as Field[]);
      if (error.code === 'out_of_stock' || error.code === 'price_changed') void cart.refetch();
      if (error.code === 'wrong_branch') setBranch(null);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const fields: Field[] = [];
    if (!/^\S{2,}\s+\S{2,}/.test(name.trim())) fields.push('recipientName');
    if (!/^(38)?0\d{9}$/.test(phone.replace(/\D/g, ''))) fields.push('phone');
    if (!city) fields.push('cityRef');
    if (!branch) fields.push('warehouseRef');
    showWrong(fields);
    if (fields.length === 0) place.mutate();
  };
  const errorOf = (field: Field) => (wrong.includes(field) ? t.errors[field] : undefined);

  if (place.isSuccess) return <Loading />;
  if (cart.error) return <Problem error={cart.error} retry={() => void cart.refetch()} />;
  if (cart.isEmpty) return <Empty>{t.emptyCart}</Empty>;
  if (!cart.data) return <Loading />;

  const total = money(cart.total);
  return (
    <form ref={form} noValidate onSubmit={submit} className="mx-auto max-w-2xl">
      <h1 className="text-3xl tracking-tight">{t.checkout}</h1>
      {shop.demo && (
        <div className="mt-4">
          <Notice tone="plain">{t.demoForm}</Notice>
        </div>
      )}

      <section className="mt-8 grid gap-4">
        <h2 className="text-xl">{t.recipient}</h2>
        <TextField
          label={t.fullName}
          value={name}
          onChange={setName}
          autoComplete="name"
          maxLength={80}
          error={errorOf('recipientName')}
        />
        <TextField
          label={t.phone}
          value={phone}
          onChange={setPhone}
          type="tel"
          autoComplete="tel"
          maxLength={20}
          error={errorOf('phone')}
        />
      </section>

      <section className="mt-8 grid gap-4">
        <h2 className="text-xl">{t.delivery}</h2>
        <Combobox
          label={t.city}
          hint={t.cityHint}
          chosen={city}
          onChoose={(next) => {
            setCity(next);
            setBranch(null);
          }}
          search={async (query) => (await api.cities(query)).map(asCity)}
          searchKey="cities"
          minLength={2}
          error={errorOf('cityRef')}
        />
        <Combobox
          key={city?.ref}
          label={t.branch}
          hint={t.branchHint}
          chosen={branch}
          onChoose={setBranch}
          search={async (query) => (await api.warehouses(city!.ref, query)).map(asBranch)}
          searchKey={`branches-${city?.ref}`}
          minLength={0}
          disabled={!city}
          error={errorOf('warehouseRef')}
        />
        <p className="text-sm text-muted">{t.deliveryNote}</p>
      </section>

      <fieldset className="mt-8 grid gap-3">
        <legend className="mb-4 text-xl font-semibold">{t.payment}</legend>
        {(['card', 'cod'] as const).map((method) => (
          <label
            key={method}
            className="panel flex min-h-16 items-center gap-4 px-4 py-3 has-checked:border-ink has-focus-visible:outline-3 has-focus-visible:outline-thread"
          >
            <input
              type="radio"
              name="payment"
              className="size-5 accent-button outline-none"
              checked={payment === method}
              onChange={() => setPayment(method)}
            />
            <span>
              <span className="block font-medium">{t[`payment_${method}`]}</span>
              <span className="block text-sm text-muted">
                {method === 'card' ? t.payment_card_note(shop.reserveMinutes) : t.payment_cod_note}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="mt-8">
        <TextField label={t.comment} value={comment} onChange={setComment} maxLength={500} />
      </div>

      <div className="mt-8 flex items-baseline justify-between text-xl font-semibold">
        <span>{t.total}</span>
        <span>{total}</span>
      </div>
      {place.error && (
        <div className="mt-4">
          <Notice>{problemText(t, place.error)}</Notice>
        </div>
      )}
      <button
        type="submit"
        className="button mt-4 w-full"
        disabled={!cart.ready || place.isPending}
      >
        {place.isPending ? t.placing : payment === 'card' ? t.placeAndPay(total) : t.place(total)}
      </button>
    </form>
  );
}

function TextField({
  label,
  value,
  onChange,
  error,
  ...input
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
  autoComplete?: string;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block">
        {label}
      </label>
      <input
        id={id}
        type="text"
        className="field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-thread">
          {error}
        </p>
      )}
    </div>
  );
}
