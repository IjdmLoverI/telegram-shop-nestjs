import type { Category, Garment } from '../db/schema.js';
import { type QuestionReader, SIZES, type Understanding } from './understanding.js';

const GARMENT_WORDS: [RegExp, Garment, Category][] = [
  [/футболк|t-?shirt|\btee/, 'tee', 'tops'],
  [/сорочк|\bshirt/, 'shirt', 'tops'],
  [/худі|толстовк|hoodie/, 'hoodie', 'tops'],
  [/светр|sweater|jumper/, 'sweater', 'knitwear'],
  [/кардиган|cardigan/, 'cardigan', 'knitwear'],
  [/сукн|плаття|dress/, 'dress', 'dresses'],
  [/спідниц|skirt/, 'skirt', 'bottoms'],
  [/штан|брюк|trousers|pants/, 'trousers', 'bottoms'],
  [/шорт|shorts/, 'shorts', 'bottoms'],
  [/шапк|beanie|\bhat/, 'beanie', 'accessories'],
  [/шарф|scarf/, 'scarf', 'accessories'],
  [/шкарпет|socks/, 'socks', 'accessories'],
];
const CATEGORY_WORDS: [RegExp, Category][] = [
  [/трикотаж|в'язан|knit/, 'knitwear'],
  [/аксесуар|accessor/, 'accessories'],
];

/** Understands common questions by keywords. Runs the demo without a key. */
export class DemoReader implements QuestionReader {
  read(question: string): Promise<Understanding> {
    const text = question.toLowerCase().replaceAll('’', "'");
    const garment = GARMENT_WORDS.find(([words]) => words.test(text));
    const category = garment?.[2] ?? CATEGORY_WORDS.find(([words]) => words.test(text))?.[1];
    const measures = readMeasures(text);
    return Promise.resolve({
      topic: topicOf(text, garment !== undefined || category !== undefined, measures),
      category: category ?? null,
      garment: garment?.[1] ?? null,
      size: SIZES.find((size) => sizePattern(size).test(question)) ?? null,
      ...measures,
    });
  }
}

type Measures = Pick<Understanding, 'heightCm' | 'weightKg' | 'chestCm'>;

function readMeasures(text: string): Measures {
  const number = (pattern: RegExp) => {
    const found = pattern.exec(text)?.slice(1).find(Boolean);
    return found ? Number(found) : null;
  };
  return {
    heightCm: number(
      /(?:зріст\D{0,5}|height\D{0,8})(1\d\d)|\b(1[4-9]\d|2[01]\d)\s*(?:см|cm)?(?!\s*(?:кг|kg))/,
    ),
    weightKg: number(/(?:вага\D{0,5}|важу\D{0,5}|weigh\w*\D{0,5})(\d{2,3})|(\d{2,3})\s*(?:кг|kg)/),
    chestCm: number(/(?:груд\S*\D{0,6}|chest\D{0,6})(\d{2,3})/),
  };
}

function topicOf(text: string, namesClothes: boolean, measures: Measures): Understanding['topic'] {
  if (/повер(н|т)|обмін|return|exchange|refund/.test(text)) return 'returns';
  if (measures.weightKg !== null || measures.chestCm !== null) return 'size';
  if (/який розмір|розмір\S* (мені|підійде|брати)|what size|which size|size chart/.test(text))
    return 'size';
  if (/(моє|мого|де) замовлен|my order|where is/.test(text)) return 'order';
  if (/достав|нов\S+ пошт|відділен|поштомат|deliver|shipping/.test(text)) return 'delivery';
  if (/оплат|карт(к|о)|накладен|\bpay|\bcard|cash/.test(text)) return 'payment';
  if (namesClothes || /є в наявн|скільки кошт|ціна|price|how much|in stock/.test(text))
    return 'product';
  return /розмір|\bsize/.test(text) ? 'size' : 'other';
}

function sizePattern(size: string): RegExp {
  return new RegExp(`(?:^|[^\\p{L}\\d])${size}(?=$|[^\\p{L}\\d])`, 'u');
}
