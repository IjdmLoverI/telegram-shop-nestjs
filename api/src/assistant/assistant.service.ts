import { Inject, Injectable, Logger } from '@nestjs/common';
import { lt, sql } from 'drizzle-orm';
import { CatalogService, cardOf } from '../catalog/catalog.service.js';
import { ShopError } from '../common/shop-error.js';
import { Config } from '../config.js';
import { DB, type Database } from '../db/db.js';
import { type Language, assistantUsage } from '../db/schema.js';
import { TEXTS } from './answers.js';
import { ClaudeReader } from './claude-reader.js';
import { DemoReader } from './demo-reader.js';
import { adviseSize } from './size-advice.js';
import type { QuestionReader, Understanding } from './understanding.js';

export interface Answer {
  text: string;
  products: ReturnType<typeof cardOf>[];
}

/**
 * Answers questions about sizes, stock, delivery and payment.
 * The model only sorts the question. Every fact in the answer is read from the database here,
 * and nothing in this class can create or change an order.
 */
@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);
  private readonly reader: QuestionReader | null;

  constructor(
    @Inject(Config) private readonly config: Config,
    @Inject(DB) private readonly db: Database,
    @Inject(CatalogService) private readonly catalog: CatalogService,
  ) {
    const { mode, apiKey, model } = config.assistant;
    this.reader =
      mode === 'claude'
        ? new ClaudeReader(apiKey!, model)
        : mode === 'demo'
          ? new DemoReader()
          : null;
  }

  /** `slug` is the product on the customer's screen, if there is one. */
  async answer(question: string, language: Language, slug?: string): Promise<Answer> {
    if (!this.reader) throw new ShopError('assistant_off', 404);
    await this.countQuestion();
    let understood: Understanding;
    try {
      understood = await this.reader.read(question);
    } catch (error) {
      this.logger.warn(`Question not understood: ${String(error)}`);
      throw new ShopError('assistant_busy', 503);
    }
    return this.compose(understood, language, slug);
  }

  private async compose(
    question: Understanding,
    language: Language,
    slug: string | undefined,
  ): Promise<Answer> {
    const text = TEXTS[language];
    switch (question.topic) {
      case 'size':
        return { text: await this.sizeText(question, language, slug), products: [] };
      case 'product':
        return this.productAnswer(question, language, slug);
      case 'payment':
        return { text: text.payment(this.config.reserveMinutes), products: [] };
      case 'delivery':
      case 'returns':
      case 'order':
      case 'other':
        return { text: text[question.topic], products: [] };
    }
  }

  private async sizeText(
    question: Understanding,
    language: Language,
    slug: string | undefined,
  ): Promise<string> {
    const text = TEXTS[language];
    const advice = adviseSize(await this.catalog.sizeChart(), question);
    if (advice.kind !== 'fits') return text[advice.kind];

    const { row } = advice;
    const fits = text.fits(row);
    const product = slug ? await this.catalog.product(slug) : null;
    if (!product?.sizeChart.length) return fits;
    const colors = product.variants
      .filter((variant) => variant.size === row.size && variant.available > 0)
      .map((variant) => variant.color[language].toLowerCase());
    return `${fits} ${colors.length > 0 ? text.sizeInStock(product.name[language], colors) : text.sizeGone(product.name[language])}`;
  }

  private async productAnswer(
    question: Understanding,
    language: Language,
    slug: string | undefined,
  ): Promise<Answer> {
    const text = TEXTS[language];
    // "How much is it?" on a product page is about that product.
    if (!question.garment && !question.category && slug) {
      const product = await this.catalog.product(slug);
      const sizes = product.variants.filter((variant) => variant.available > 0);
      return {
        text: text.oneProduct(product.name[language], product.price, [
          ...new Set(sizes.map((variant) => variant.size)),
        ]),
        products: [],
      };
    }
    const found = await this.catalog.search(
      {
        garment: question.garment ?? undefined,
        category: question.category ?? undefined,
        size: question.size ?? undefined,
      },
      3,
    );
    return {
      text: found.length > 0 ? text.found(question.size) : text.notFound(question.size),
      products: found.map(cardOf),
    };
  }

  /** A hard daily ceiling: no visitor can run up the bill. */
  private async countQuestion(): Promise<void> {
    const counted = await this.db
      .insert(assistantUsage)
      .values({ day: sql`current_date`, questions: 1 })
      .onConflictDoUpdate({
        target: assistantUsage.day,
        set: { questions: sql`${assistantUsage.questions} + 1` },
        setWhere: lt(assistantUsage.questions, this.config.assistant.dailyLimit),
      })
      .returning();
    if (counted.length === 0) throw new ShopError('assistant_busy', 429);
  }
}
