import { Garment, type GarmentName } from './garment.tsx';

/** The owner's photo when there is one, a drawing otherwise. */
export function Picture({
  product,
  color,
  className = '',
}: {
  product: { garment: GarmentName; photoUrl: string | null };
  color: string;
  className?: string;
}) {
  return product.photoUrl ? (
    <img
      src={product.photoUrl}
      alt=""
      loading="lazy"
      className={`aspect-square w-full object-cover ${className}`}
    />
  ) : (
    <Garment name={product.garment} color={color} className={`aspect-square w-full ${className}`} />
  );
}
