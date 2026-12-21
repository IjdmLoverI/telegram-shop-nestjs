import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { ShopError } from './shop-error.js';

/**
 * Counts requests per signed-in customer, or per address before the sign-in:
 * mobile operators put many people behind one address.
 */
@Injectable()
export class RateLimit extends ThrottlerGuard {
  protected override getTracker(request: Request & { customer?: { id: string } }): Promise<string> {
    return Promise.resolve(request.customer?.id ?? request.ip ?? '');
  }

  protected override throwThrottlingException(): Promise<void> {
    throw new ShopError('too_many_requests', 429);
  }
}
