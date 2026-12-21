import type { sizeChart } from '../db/schema.js';
import type { Understanding } from './understanding.js';

type SizeRow = typeof sizeChart.$inferSelect;
export type SizeAdvice =
  { kind: 'fits'; row: SizeRow } | { kind: 'too_small' | 'too_big' | 'need_measures' };

/** The chest decides when it is known; otherwise the weight does, one size up for tall people. */
export function adviseSize(
  chart: SizeRow[],
  { heightCm, weightKg, chestCm }: Pick<Understanding, 'heightCm' | 'weightKg' | 'chestCm'>,
): SizeAdvice {
  const [measure, min, max] =
    chestCm !== null
      ? ([chestCm, 'chestMin', 'chestMax'] as const)
      : ([weightKg, 'weightMin', 'weightMax'] as const);
  if (measure === null || chart.length === 0) return { kind: 'need_measures' };
  if (measure < chart[0]![min]) return { kind: 'too_small' };

  let index = chart.findIndex((row) => measure <= row[max]);
  if (index === -1) return { kind: 'too_big' };
  const tall = chestCm === null && heightCm !== null && heightCm > chart[index]!.heightMax;
  if (tall) index = Math.min(index + 1, chart.length - 1);
  return { kind: 'fits', row: chart[index]! };
}
