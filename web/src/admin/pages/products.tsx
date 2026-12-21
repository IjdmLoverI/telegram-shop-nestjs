import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useLanguage } from '../../ui/language.ts';
import { money } from '../../ui/money.ts';
import { Picture } from '../../ui/picture.tsx';
import { ProductsQuery, run } from '../api.ts';
import { Failure, Waiting } from '../parts.tsx';
import { useTexts } from '../texts.ts';

export function ProductsPage() {
  const t = useTexts();
  const language = useLanguage();
  const { data, error, refetch } = useQuery({
    queryKey: ['products'],
    queryFn: () => run(ProductsQuery),
  });
  if (error && !data) return <Failure error={error} retry={() => void refetch()} />;
  if (!data) return <Waiting />;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl">{t.products}</h1>
        <Link to="/products/new" className="button">
          {t.addProduct}
        </Link>
      </div>
      <ul className="grid gap-2 lg:grid-cols-2">
        {data.products.map((product) => {
          const stock = product.variants.reduce(
            (sum, variant) => sum + variant.stock - variant.reserved,
            0,
          );
          return (
            <li key={product.id}>
              <Link
                to={`/products/${product.id}`}
                className="panel flex items-center gap-4 overflow-hidden pr-4 transition-colors hover:border-ink"
              >
                <Picture
                  product={{ garment: product.garment, photoUrl: product.photoUrl ?? null }}
                  color={product.variants[0]?.colorHex ?? '#8fb3d1'}
                  className="max-w-20"
                />
                <span className="grow">
                  <span className="block font-medium">
                    {language === 'uk' ? product.nameUk : product.nameEn}
                  </span>
                  <span className={`text-sm ${stock === 0 ? 'text-thread' : 'text-muted'}`}>
                    {t.inStock(stock)}
                    {!product.active && `, ${t.hidden.toLowerCase()}`}
                  </span>
                </span>
                <span className="font-semibold whitespace-nowrap">{money(product.price)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
