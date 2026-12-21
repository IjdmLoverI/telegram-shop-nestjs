import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  createParamDecorator,
} from '@nestjs/common';
import type { Request } from 'express';
import { type Customer, SessionsService } from './sessions.service.js';

type CustomerRequest = Request & { customer: Customer };

@Injectable()
export class CustomerGuard implements CanActivate {
  constructor(@Inject(SessionsService) private readonly sessions: SessionsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CustomerRequest>();
    request.customer = await this.sessions.customer(request.headers.authorization);
    return true;
  }
}

export const CurrentCustomer = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<CustomerRequest>().customer,
);
