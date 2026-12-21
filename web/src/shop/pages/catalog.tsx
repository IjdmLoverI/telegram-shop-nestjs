import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { Picture } from '../../ui/picture.tsx';
import { type Category, type ListedProduct, api } from '../api.ts';
import { Loading, Problem } from '../states.tsx';
import { useTexts } from '../texts.ts';

export function CatalogPage() {
  const t = useTexts();
  const [params, setParams] = useSearchParams();
  const { data, error, refetch } = useQuery({ queryKey: ['products'], queryFn: api.products });
  if (error) return <Problem error={error} retry={() => void refetch()} />;
  if (!data) return <Loading />;

  const used = (Object.keys(t.categories) as Category[]).filter((category) =>
    data.some((product) => product.category === category),
  );
  const chosen = used.find((category) => category === params.get('category'));
  const shown = chosen ? data.filter((product) => product.category === chosen) : data;

  return (
    <>
      <h1 className="text-3xl tracking-tight sm:text-4xl">{t.heading}</h1>
      <p className="mt-2 text-muted">{t.intro}</p>
      <div className="-mx-4 my-6 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[undefined, ...used].map((category) => (
          <button
            key={category ?? 'all'}
            type="button"
            aria-pressed={category === chosen}
            className="min-h-11 shrink-0 rounded-full border border-line bg-card px-4 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper"
            onClick={() => setParams(category ? { category } : {}, { replace: true })}
          >
            {category ? t.categories[category] : t.all}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
        {shown.map((product) => (
          <li key={product.slug}>
            <Card product={product} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Card({ product }: { product: ListedProduct }) {
  const t = useTexts();
  const language = useLanguage();
  return (
    <Link to={`/products/${product.slug}`} className="group block rounded-xl">
      <Picture
        product={product}
        color={product.colors[0] ?? '#8fb3d1'}
        className={`rounded-xl ${product.inStock ? '' : 'opacity-55 grayscale'}`}
      />
      <h2 className="mt-3 leading-snug font-medium underline-offset-4 group-hover:underline">
        {product.name[language]}
      </h2>
      <p className="mt-1 font-semibold">{money(product.price)}</p>
      <p className="mt-1.5 flex min-h-6 items-center gap-1.5 text-sm text-muted">
        {product.inStock ? (
          <>
            <span className="sr-only">{t.colors(product.colors.length)}</span>
            {product.colors.map((color) => (
              <span
                key={color}
                className="size-4 rounded-full border border-ink/40"
                style={{ backgroundColor: color }}
              />
            ))}
          </>
        ) : (
          t.soldOut
        )}
      </p>
    </Link>
  );
}
