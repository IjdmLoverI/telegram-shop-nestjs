import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { CustomerGuard } from '../sessions/customer.guard.js';
import { NovaPoshta } from './nova-poshta.js';

const citiesSchema = z.object({ q: z.string().trim().min(2).max(60) });
const warehousesSchema = z.object({
  city: z.uuid(),
  q: z.string().trim().max(60).default(''),
});

@Controller('api/delivery')
@UseGuards(CustomerGuard, RateLimit)
export class DeliveryController {
  constructor(@Inject(NovaPoshta) private readonly novaPoshta: NovaPoshta) {}

  @Get('cities')
  cities(@Query(new Parse(citiesSchema)) query: z.infer<typeof citiesSchema>) {
    return this.novaPoshta.cities(query.q);
  }

  @Get('warehouses')
  warehouses(@Query(new Parse(warehousesSchema)) query: z.infer<typeof warehousesSchema>) {
    return this.novaPoshta.warehouses(query.city, query.q);
  }
}
