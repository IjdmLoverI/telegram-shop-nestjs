import { z } from 'zod';
import { CATEGORIES, GARMENTS } from '../db/schema.js';

export const SIZES = ['S', 'M', 'L', 'XL'] as const;

/**
 * All a model may tell the shop: what the question is about.
 * There is no field for a price, a stock count or a ready answer, so it cannot invent one.
 */
export const understandingSchema = z.object({
  topic: z
    .enum(['size', 'product', 'delivery', 'payment', 'returns', 'order', 'other'])
    .describe(
      'size: which size fits. product: price, availability or a search for clothes. delivery, payment, returns: how the shop works. order: an order that is already placed. other: anything else.',
    ),
  category: z.enum(CATEGORIES).nullable().describe('Kind of clothes the customer names, if any.'),
  garment: z.enum(GARMENTS).nullable().describe('The exact garment, if the customer names one.'),
  size: z.enum(SIZES).nullable().describe('Size the customer asks for, if any.'),
  heightCm: z.number().nullable().describe('Height of the wearer in centimetres.'),
  weightKg: z.number().nullable().describe('Weight of the wearer in kilograms.'),
  chestCm: z.number().nullable().describe('Chest measurement in centimetres.'),
});
export type Understanding = z.infer<typeof understandingSchema>;

export interface QuestionReader {
  read(question: string): Promise<Understanding>;
}
