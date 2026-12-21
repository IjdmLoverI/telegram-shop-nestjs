import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { Picture } from '../../ui/picture.tsx';
import { AddVariant, ProductQuery, SaveProduct, SetStock, run } from '../api.ts';
import type { ProductDetailsFragment } from '../graphql/graphql.ts';
import { Choice, Failure, TextField, Waiting } from '../parts.tsx';
import { useTexts } from '../texts.ts';

type Variant = ProductDetailsFragment['variants'][number];

/** Edits a product, or adds one when the address has no id. */
export function ProductPage() {
  const t = useTexts();
  const { id } = useParams();
  const { data, error, refetch } = useQuery({
    queryKey: ['product', id],
    queryFn: () => run(ProductQuery, { id: id! }),
    enabled: id !== undefined,
  });
  return (
    <>
      <Link
        to="/products"
        className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink"
      >
        ← {t.products}
      </Link>
      {!id ? (
        <Editor />
      ) : error && !data ? (
        <Failure error={error} retry={() => void refetch()} />
      ) : data ? (
        <Editor key={data.product.id} product={data.product} />
      ) : (
        <Waiting />
      )}
    </>
  );
}

function Editor({ product }: { product?: ProductDetailsFragment }) {
  const t = useTexts();
  const language = useLanguage();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const [form, setForm] = useState({
    nameUk: product?.nameUk ?? '',
    nameEn: product?.nameEn ?? '',
    descriptionUk: product?.descriptionUk ?? '',
    descriptionEn: product?.descriptionEn ?? '',
    category: product?.category ?? 'tops',
    garment: product?.garment ?? 'tee',
    photoUrl: product?.photoUrl ?? '',
    price: product ? String(product.price / 100) : '',
    active: product?.active ?? true,
  });
  const set =
    <K extends keyof typeof form>(key: K) =>
    (value: (typeof form)[K]) => {
      save.reset();
      setForm((before) => ({ ...before, [key]: value }));
    };

  const save = useMutation({
    mutationFn: () =>
      run(SaveProduct, {
        input: {
          ...form,
          id: product?.id ?? null,
          photoUrl: form.photoUrl || null,
          price: Math.round(Number(form.price.replace(',', '.')) * 100) || 0,
        },
      }),
    onSuccess: async ({ saveProduct }) => {
      await queries.invalidateQueries();
      if (!product) await navigate(`/products/${saveProduct.id}`, { replace: true });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <>
      <h1 className="mb-6 text-2xl">
        {product ? (language === 'uk' ? product.nameUk : product.nameEn) : t.newProduct}
      </h1>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
        <form className="panel grid gap-4 p-5" onSubmit={submit}>
          <Picture
            product={{ garment: form.garment, photoUrl: product?.photoUrl ?? null }}
            color={product?.variants[0]?.colorHex ?? '#8fb3d1'}
            className="max-w-40 justify-self-center rounded-lg"
          />
          <TextField label={t.nameUk} value={form.nameUk} onChange={set('nameUk')} />
          <TextField label={t.nameEn} value={form.nameEn} onChange={set('nameEn')} />
          <TextField
            label={t.price}
            value={form.price}
            onChange={set('price')}
            inputMode="decimal"
          />
          <TextField
            long
            label={t.descriptionUk}
            value={form.descriptionUk}
            onChange={set('descriptionUk')}
          />
          <TextField
            long
            label={t.descriptionEn}
            value={form.descriptionEn}
            onChange={set('descriptionEn')}
          />
          <Choice
            label={t.category}
            value={form.category}
            options={t.categories}
            onChange={set('category')}
          />
          <Choice
            label={t.garment}
            value={form.garment}
            options={t.garments}
            onChange={set('garment')}
          />
          <TextField
            label={t.photoUrl}
            value={form.photoUrl}
            onChange={set('photoUrl')}
            type="url"
          />
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5 accent-button"
              checked={form.active}
              onChange={(event) => set('active')(event.target.checked)}
            />
            {t.active}
          </label>
          {save.error && <Failure error={save.error} />}
          <button type="submit" className="button" disabled={save.isPending}>
            {t.save}
          </button>
          <p role="status" className="text-center text-sm text-good empty:hidden">
            {save.isSuccess && t.saved}
          </p>
        </form>

        <section className="panel p-5">
          <h2 className="mb-4 text-lg">{t.variants}</h2>
          {product ? (
            <>
              <ul>
                {product.variants.map((variant) => (
                  <StockRow key={variant.id} variant={variant} />
                ))}
              </ul>
              <NewVariant product={product} />
            </>
          ) : (
            <p className="text-muted">{t.variantsAfterSave}</p>
          )}
        </section>
      </div>
    </>
  );
}

function StockRow({ variant }: { variant: Variant }) {
  const t = useTexts();
  const language = useLanguage();
  const queries = useQueryClient();
  const id = useId();
  /** What the owner has typed; null while the field shows the saved number. */
  const [typed, setTyped] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (stock: number) =>
      run(SetStock, {
        input: { variantId: variant.id, stock, expectedStock: variant.stock },
      }),
    onSettled: async () => {
      await queries.invalidateQueries();
      setTyped(null);
    },
  });
  const color = language === 'uk' ? variant.colorUk : variant.colorEn;
  const changed = typed !== null && /^\d+$/.test(typed) && Number(typed) !== variant.stock;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (changed) save.mutate(Number(typed));
  };
  return (
    <li className="border-b border-line py-3">
      <form className="flex flex-wrap items-center gap-x-4 gap-y-2" onSubmit={submit}>
        <span
          className="size-6 shrink-0 rounded-full border border-ink/40"
          style={{ backgroundColor: variant.colorHex }}
        />
        <span className="min-w-32 grow">
          <span className="block font-medium">
            {variant.size}, {color}
          </span>
          <span className="block text-sm text-muted">
            {variant.sku}
            {variant.reserved > 0 && `, ${t.held(variant.reserved)}`}
          </span>
        </span>
        <label htmlFor={id} className="sr-only">
          {t.stockOf(`${variant.size}, ${color}`)}
        </label>
        <input
          id={id}
          inputMode="numeric"
          className="field w-20 text-right tabular-nums"
          value={typed ?? variant.stock}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button type="submit" className="button-quiet" disabled={!changed || save.isPending}>
          {t.save}
        </button>
        {save.error && (
          <div className="w-full">
            <Failure error={save.error} />
          </div>
        )}
      </form>
    </li>
  );
}

function NewVariant({ product }: { product: ProductDetailsFragment }) {
  const t = useTexts();
  const queries = useQueryClient();
  const last = product.variants.at(-1);
  const empty = {
    sku: '',
    size: '',
    colorUk: last?.colorUk ?? '',
    colorEn: last?.colorEn ?? '',
    colorHex: last?.colorHex ?? '#8fb3d1',
    stock: '1',
  };
  const [form, setForm] = useState(empty);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((before) => ({ ...before, [key]: value }));
  const add = useMutation({
    mutationFn: () =>
      run(AddVariant, {
        input: { ...form, productId: product.id, stock: Math.trunc(Number(form.stock)) || 0 },
      }),
    onSuccess: async () => {
      await queries.invalidateQueries();
      setForm({ ...form, sku: '', size: '' });
    },
  });
  const id = useId();
  return (
    <details className="mt-4" open={product.variants.length === 0}>
      <summary className="min-h-11 cursor-pointer py-2.5 font-medium">{t.addVariant}</summary>
      <form
        className="mt-3 grid grid-cols-2 gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate();
        }}
      >
        <TextField label={t.size} value={form.size} onChange={set('size')} />
        <TextField label={t.sku} value={form.sku} onChange={set('sku')} />
        <TextField label={t.colorUk} value={form.colorUk} onChange={set('colorUk')} />
        <TextField label={t.colorEn} value={form.colorEn} onChange={set('colorEn')} />
        <div>
          <label htmlFor={id} className="mb-1.5 block text-sm">
            {t.colorHex}
          </label>
          <input
            id={id}
            type="color"
            className="field p-1"
            value={form.colorHex}
            onChange={(event) => set('colorHex')(event.target.value)}
          />
        </div>
        <TextField label={t.stock} value={form.stock} onChange={set('stock')} inputMode="numeric" />
        <div className="col-span-2 grid gap-3">
          {add.error && <Failure error={add.error} />}
          <button type="submit" className="button-quiet" disabled={add.isPending}>
            {t.addVariant}
          </button>
        </div>
      </form>
    </details>
  );
}
