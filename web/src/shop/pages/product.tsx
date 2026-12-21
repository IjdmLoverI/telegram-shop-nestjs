import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { Picture } from '../../ui/picture.tsx';
import { type Product, type SizeRow, api } from '../api.ts';
import { quantityOf, setQuantity, useCart } from '../cart.ts';
import { Loading, Problem } from '../states.tsx';
import { useTexts } from '../texts.ts';

export function ProductPage() {
  const { slug = '' } = useParams();
  const { data, error, refetch } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.product(slug),
  });
  if (error)
    return (
      <Problem
        error={error}
        retry={error.message === 'offline' ? () => void refetch() : undefined}
      />
    );
  return data ? <Details key={data.slug} product={data} /> : <Loading />;
}

function Details({ product }: { product: Product }) {
  const t = useTexts();
  const language = useLanguage();
  const cart = useCart();
  const colors = [
    ...new Map(product.variants.map((variant) => [variant.color.hex, variant.color])).values(),
  ];
  const sizes = [...new Set(product.variants.map((variant) => variant.size))];
  const [hex, setHex] = useState(
    () =>
      (product.variants.find((variant) => variant.available > 0) ?? product.variants[0])?.color.hex,
  );
  const [chosenSize, setSize] = useState(sizes.length === 1 ? sizes[0] : undefined);
  const [asked, setAsked] = useState(false);

  const find = (size: string | undefined) =>
    product.variants.find((variant) => variant.size === size && variant.color.hex === hex);
  const variant = find(chosenSize);
  const color = colors.find((one) => one.hex === hex);
  const soldOut = product.variants.every((one) => one.available === 0);
  const inCart = variant ? (cart[variant.id] ?? 0) : 0;
  const canAdd = !variant || variant.available > inCart;

  const add = () => {
    if (!variant) return setAsked(true);
    setQuantity(variant.id, quantityOf(variant.id) + 1);
  };

  return (
    <article className="grid gap-6 md:grid-cols-2 md:gap-12">
      <Picture product={product} color={hex ?? '#8fb3d1'} className="rounded-xl" />
      <div>
        <h1 className="text-3xl tracking-tight">{product.name[language]}</h1>
        <p className="mt-2 text-2xl font-semibold">{money(product.price)}</p>
        <p className="mt-4 max-w-prose whitespace-pre-line text-muted">
          {product.description[language]}
        </p>

        {colors.length > 0 && (
          <fieldset className="mt-6">
            <legend className="mb-2">
              {t.color}: <span className="font-medium">{color?.[language]}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {colors.map((one) => (
                <label
                  key={one.hex}
                  className="grid size-12 place-items-center rounded-full border-2 border-transparent has-checked:border-ink has-focus-visible:outline-3 has-focus-visible:outline-thread"
                >
                  <input
                    type="radio"
                    name="color"
                    className="sr-only"
                    checked={one.hex === hex}
                    onChange={() => setHex(one.hex)}
                    aria-label={one[language]}
                  />
                  <span
                    className="size-9 rounded-full border border-ink/40"
                    style={{ backgroundColor: one.hex }}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {sizes.length > 1 && (
          <fieldset
            className="mt-6"
            aria-describedby={asked && !chosenSize ? 'size-error' : undefined}
          >
            <legend className="mb-2">{t.size}</legend>
            <div className="flex flex-wrap gap-2">
              {sizes.map((size) => {
                const none = (find(size)?.available ?? 0) === 0;
                return (
                  <label
                    key={size}
                    className={`grid min-h-12 min-w-14 place-items-center rounded-lg border border-line bg-card px-3 font-medium has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-thread ${none ? 'text-muted line-through' : ''}`}
                  >
                    <input
                      type="radio"
                      name="size"
                      className="sr-only"
                      checked={size === chosenSize}
                      onChange={() => setSize(size)}
                      aria-label={none ? `${size}, ${t.soldOut.toLowerCase()}` : size}
                    />
                    {size}
                  </label>
                );
              })}
            </div>
            {asked && !chosenSize && (
              <p id="size-error" role="alert" className="mt-2 text-thread">
                {t.chooseSize}
              </p>
            )}
          </fieldset>
        )}

        <p className="mt-5 min-h-6 text-sm" aria-live="polite">
          {soldOut || variant?.available === 0 ? (
            <span className="text-muted">{t.soldOut}</span>
          ) : variant && inCart >= variant.available ? (
            <span className="text-muted">{t.noMore}</span>
          ) : variant && variant.available <= 3 ? (
            <span className="text-warn">{t.lastPieces(variant.available)}</span>
          ) : variant ? (
            <span className="text-good">{t.inStock}</span>
          ) : null}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <button
            type="button"
            className="button grow sm:grow-0"
            disabled={soldOut || !canAdd}
            onClick={add}
          >
            {t.addToCart}
          </button>
          {inCart > 0 && (
            <Link to="/cart" className="button-quiet min-h-12 grow sm:grow-0">
              {t.toCart} ({inCart})
            </Link>
          )}
        </div>
        {product.sizeChart.length > 0 && <SizeChart rows={product.sizeChart} />}
      </div>
    </article>
  );
}

function SizeChart({ rows }: { rows: SizeRow[] }) {
  const t = useTexts();
  return (
    <details className="mt-8 border-t border-line">
      <summary className="min-h-12 cursor-pointer py-3 font-medium">{t.sizeChart}</summary>
      <table className="w-full text-left text-sm tabular-nums">
        <thead className="text-muted">
          <tr>
            {[t.size, t.height, t.weight, t.chest].map((title) => (
              <th key={title} scope="col" className="py-2 pr-3 font-normal">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.size} className="border-t border-line">
              <th scope="row" className="py-2 pr-3 font-semibold">
                {row.size}
              </th>
              <td className="pr-3">
                {row.heightMin}–{row.heightMax}
              </td>
              <td className="pr-3">
                {row.weightMin}–{row.weightMax}
              </td>
              <td>
                {row.chestMin}–{row.chestMax}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
