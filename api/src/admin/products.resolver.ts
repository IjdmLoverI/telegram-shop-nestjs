import { Inject, ParseUUIDPipe } from '@nestjs/common';
import {
  Args,
  Context,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import type { AdminContext } from './admin.context.js';
import { AdminService } from './admin.service.js';
import { ProductInput, ProductType, StockInput, VariantInput, VariantType } from './admin.types.js';

@Resolver(() => ProductType)
export class ProductsResolver {
  constructor(@Inject(AdminService) private readonly admin: AdminService) {}

  @Query(() => [ProductType])
  products(): Promise<ProductType[]> {
    return this.admin.products();
  }

  @Query(() => ProductType)
  product(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string): Promise<ProductType> {
    return this.admin.product(id);
  }

  @ResolveField(() => [VariantType])
  async variants(
    @Parent() product: ProductType,
    @Context() context: AdminContext,
  ): Promise<VariantType[]> {
    return (await context.variants.load(product.id)) ?? [];
  }

  @Mutation(() => ProductType)
  saveProduct(@Args('input') input: ProductInput): Promise<ProductType> {
    return this.admin.saveProduct(input);
  }

  @Mutation(() => VariantType)
  addVariant(@Args('input') input: VariantInput): Promise<VariantType> {
    return this.admin.addVariant(input);
  }

  @Mutation(() => VariantType)
  setStock(@Args('input') input: StockInput): Promise<VariantType> {
    return this.admin.setStock(input);
  }
}
