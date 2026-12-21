import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { GraphQLSchemaBuilderModule, GraphQLSchemaFactory } from '@nestjs/graphql';
import { lexicographicSortSchema, printSchema } from 'graphql';
import { OrdersResolver } from './admin/orders.resolver.js';
import { ProductsResolver } from './admin/products.resolver.js';

/** Writes schema.graphql, from which the admin's types are generated. */
const app = await NestFactory.create(GraphQLSchemaBuilderModule, { logger: ['error'] });
await app.init();
const schema = await app.get(GraphQLSchemaFactory).create([OrdersResolver, ProductsResolver]);
await writeFile('schema.graphql', `${printSchema(lexicographicSortSchema(schema))}\n`);
await app.close();
