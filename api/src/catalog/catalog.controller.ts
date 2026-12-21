import { Body, Controller, Get, HttpCode, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { Parse } from '../common/parse.js';
import { RateLimit } from '../common/rate-limit.js';
import { CatalogService } from './catalog.service.js';

const cartSchema = z.object({ variantIds: z.array(z.uuid()).max(30) });

@Controller('api')
@UseGuards(RateLimit)
export class CatalogController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get('products')
  list() {
    return this.catalog.list();
  }

  @Get('products/:slug')
  product(@Param('slug') slug: string) {
    return this.catalog.product(slug);
  }

  @Post('cart')
  @HttpCode(200)
  cart(@Body(new Parse(cartSchema)) body: z.infer<typeof cartSchema>) {
    return this.catalog.cart(body.variantIds);
  }
}
