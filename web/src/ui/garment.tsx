import type { CSSProperties, ReactNode } from 'react';

export type GarmentName =
  | 'tee'
  | 'shirt'
  | 'hoodie'
  | 'sweater'
  | 'cardigan'
  | 'dress'
  | 'skirt'
  | 'trousers'
  | 'shorts'
  | 'beanie'
  | 'scarf'
  | 'socks';

/** Body in the chosen colour, `shade` for folds and ribs, `line` for seams. */
const shade = { fill: '#000', opacity: 0.14 };
const seam = { fill: 'none', stroke: '#000', strokeOpacity: 0.38, strokeWidth: 1.6 };
const stitch = { ...seam, strokeDasharray: '4 3.5', strokeOpacity: 0.3 };

const SLEEVED =
  'M74 40 44 54 22 122l24 10 14-36v76h80V96l14 36 24-10-22-68-30-14c-6 12-46 12-52 0z';

const ribs = (x: number, y: number, width: number, height: number, step = 6) =>
  Array.from({ length: Math.floor(width / step) - 1 }, (_, index) => (
    <path
      key={`${x}-${y}-${index}`}
      d={`M${x + step * (index + 1)} ${y}v${height}`}
      {...seam}
      strokeWidth={1.1}
    />
  ));

const DRAWINGS: Record<GarmentName, ReactNode> = {
  tee: (
    <>
      <path d="M74 42 40 58l-16 42 26 10 10-18v78h80V92l10 18 26-10-16-42-34-16c-6 14-46 14-52 0z" />
      <path d="M74 42c6 14 46 14 52 0l5 2.5c-8 19-54 19-62 0z" {...shade} />
      <path d="M62 164h76M29 97l24 9M171 97l-24 9" {...stitch} />
    </>
  ),
  shirt: (
    <>
      <path d={SLEEVED} />
      <path d="M76 36c9 10 39 10 48 0l3 9c-11 11-43 11-54 0z" />
      <path d="M76 36c9 10 39 10 48 0l3 9c-11 11-43 11-54 0z" {...shade} />
      <path d="M100 52v120M60 96V76M140 96V76" {...seam} />
      <path d="M112 84h18v20l-9 5-9-5z" {...seam} />
      {[66, 86, 106, 126, 146].map((y) => (
        <circle key={y} cx="104.5" cy={y} r="2.2" fill="#5b4632" />
      ))}
      <path d="m24 116 24 10M176 116l-24 10" {...stitch} />
    </>
  ),
  hoodie: (
    <>
      <path d={SLEEVED} />
      <path d="M68 46c2-24 18-30 32-30s30 6 32 30c-6 18-20 26-32 30-12-4-26-12-32-30z" />
      <path
        d="M78 46c2-16 12-20 22-20s20 4 22 20c-5 11-14 17-22 20-8-3-17-9-22-20z"
        {...shade}
        opacity={0.3}
      />
      <path d="M68 46c2-24 18-30 32-30s30 6 32 30c-6 18-20 26-32 30-12-4-26-12-32-30z" {...seam} />
      <path d="M74 122h52l10 32H64z" {...shade} />
      <path d="M74 122h52l10 32H64z" {...seam} />
      <path d="M92 70v24M108 70v20" stroke="#f3f5f4" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M60 162h80v10H60z" {...shade} />
    </>
  ),
  sweater: (
    <>
      <path d={SLEEVED} />
      <path d="M74 38c8 14 44 14 52 0l5 4c-8 20-54 20-62 0z" {...shade} />
      <path d="M60 158h80v14H60z" {...shade} />
      {ribs(60, 158, 80, 14)}
      {[74, 92, 110, 128, 144].map((y) => (
        <path key={y} d={`M64 ${y}l9-7 9 7 9-7 9 7 9-7 9 7 9-7 9 7`} {...seam} />
      ))}
      <path d="m25 112 25 10M175 112l-25 10" {...seam} />
    </>
  ),
  cardigan: (
    <>
      <path d={SLEEVED} />
      <path d="M78 41 100 98l22-57c-8 6-36 6-44 0z" fill="var(--backdrop)" />
      <path d="M78 41 100 98v74M122 41l-22 57" {...seam} strokeWidth={5} strokeOpacity={0.18} />
      {[108, 126, 144, 162].map((y) => (
        <circle key={y} cx="106" cy={y} r="3.6" fill="#5b4632" />
      ))}
      <path d="M66 128h24v26H66zM110 128h24v26h-24z" {...seam} />
      {ribs(60, 162, 36, 10)}
      {ribs(110, 162, 30, 10)}
    </>
  ),
  dress: (
    <>
      <path d="M80 28 66 34l-10 34 14 6 6-10 2 28-28 86c24 10 76 10 100 0l-28-86 2-28 6 10 14-6-10-34-14-6c-6 14-34 14-40 0z" />
      <path d="M80 28c6 14 34 14 40 0l4 2c-6 19-42 19-48 0z" {...shade} />
      <path d="M78 92h44v7H78z" {...shade} />
      <path d="M88 100 72 180M100 100v84M112 100l16 80" {...seam} />
      <path d="M52 172c26 10 70 10 96 0" {...stitch} />
    </>
  ),
  skirt: (
    <>
      <path d="M68 38h64l30 124c-34 14-90 14-124 0z" />
      <path d="M68 38h64l3 14H65z" {...shade} />
      {ribs(68, 38, 64, 13, 5)}
      <path d="M80 54 58 168M94 54l-8 117M106 54l8 117M120 54l22 114" {...seam} />
      <path d="M40 154c34 14 86 14 120 0" {...stitch} />
    </>
  ),
  trousers: (
    <>
      <path d="M66 24h68l10 156h-32L100 74 88 180H56z" />
      <path d="M66 24h68l1 12H65z" {...shade} />
      <path d="M100 36v38M70 38c2 14-2 20-8 22M130 38c-2 14 2 20 8 22" {...seam} />
      <circle cx="100" cy="30" r="2.6" fill="#5b4632" />
      <path d="M57 170h31M112 170h31" {...stitch} />
      <path d="M74 62 72 166M126 62l2 104" {...seam} strokeOpacity={0.16} />
    </>
  ),
  shorts: (
    <>
      <path d="M58 48h84l16 88h-48l-10-36-10 36H42z" />
      <path d="M58 48h84l2 13H56z" {...shade} />
      {ribs(58, 48, 84, 12, 6)}
      <path
        d="M94 60c-4 10-6 14-8 24M104 60c4 10 4 14 8 22"
        stroke="#f3f5f4"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M44 126h46M110 126h46M100 62v38" {...seam} />
    </>
  ),
  beanie: (
    <>
      <path d="M48 118c0-54 24-76 52-76s52 22 52 76z" />
      <path d="M42 112h116c5 0 7 3 7 8v22c0 5-2 8-7 8H42c-5 0-7-3-7-8v-22c0-5 2-8 7-8z" />
      <path
        d="M42 112h116c5 0 7 3 7 8v22c0 5-2 8-7 8H42c-5 0-7-3-7-8v-22c0-5 2-8 7-8z"
        {...shade}
      />
      {ribs(38, 112, 126, 38, 9)}
      <path d="M100 42v70M82 46c-8 18-10 40-10 66M118 46c8 18 10 40 10 66" {...seam} />
    </>
  ),
  scarf: (
    <>
      <path d="M62 40c22-14 54-14 76 0 8 6 8 24-2 30-20 12-52 12-72 0-10-6-10-24-2-30z" />
      <path d="M74 48c16-8 36-8 52 0-14 9-38 9-52 0z" {...shade} opacity={0.3} />
      <path d="M104 64h32v98h-32zM78 68l28 6-12 72-29-6z" />
      <path d="M104 74 94 146l-29-6 3-14 26 5z" {...shade} />
      {[84, 98, 112, 126, 140].map((y) => (
        <path key={y} d={`M104 ${y}h32`} {...seam} strokeWidth={y % 4 ? 1.6 : 4} />
      ))}
      <path
        d="M108 162v14M115 162v14M122 162v14M129 162v14M68 141l-3 13M76 143l-3 13M84 144l-3 13"
        stroke="currentColor"
        strokeWidth="3"
      />
    </>
  ),
  socks: (
    <>
      <path d="M58 30h36v74c0 8-4 13-10 18l-24 22c-10 9-25 8-31-2s-3-19 6-25l23-17z" />
      <path d="M116 42h36v74c0 8-4 13-10 18l-24 22c-10 9-25 8-31-2s-3-19 6-25l23-17z" />
      <path d="M58 30h36v14H58zM116 42h36v14h-36z" {...shade} />
      {ribs(58, 30, 36, 14, 5)}
      {ribs(116, 42, 36, 14, 5)}
      <path
        d="M36 118c10 2 18 12 16 32M94 130c10 2 18 12 16 32M94 96c-12 0-18 10-14 24M152 108c-12 0-18 10-14 24"
        {...seam}
      />
      <path d="M116 42h36v74c0 8-4 13-10 18l-24 22c-10 9-25 8-31-2s-3-19 6-25l23-17z" {...seam} />
    </>
  ),
};

/** A drawing of the product in the chosen colour, on a pale tint of the same colour. */
export function Garment({
  name,
  color,
  className,
}: {
  name: GarmentName;
  color: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className={className}
      style={
        { color, '--backdrop': `color-mix(in oklab, ${color} 20%, var(--card))` } as CSSProperties
      }
    >
      <rect width="200" height="200" fill="var(--backdrop)" />
      <g fill="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {DRAWINGS[name]}
      </g>
    </svg>
  );
}
