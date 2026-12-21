import type { PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { ShopError } from './shop-error.js';

/** Checks a request part with a Zod schema. */
export class Parse<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new ShopError('invalid_request', 400, {
      fields: result.error.issues.map((issue) => issue.path.join('.')),
    });
  }
}
