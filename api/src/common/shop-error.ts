import { HttpException, HttpStatus } from '@nestjs/common';

export type ShopErrorCode =
  | 'invalid_request'
  | 'not_signed_in'
  | 'not_found'
  | 'out_of_stock'
  | 'price_changed'
  | 'too_many_unpaid'
  | 'too_many_requests'
  | 'wrong_branch'
  | 'delivery_unavailable'
  | 'payment_unavailable'
  | 'payment_in_progress'
  | 'order_closed'
  | 'assistant_off'
  | 'assistant_busy'
  | 'wrong_password';

/** An expected refusal. The storefront and the admin translate the code for people. */
export class ShopError extends HttpException {
  constructor(
    readonly code: ShopErrorCode,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    details: Record<string, unknown> = {},
  ) {
    super({ code, ...details }, status);
  }
}
