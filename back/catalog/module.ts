import { Module } from '@nestjs/common';
import pg from 'pg';
import { ConstraintProblems } from '../shared/application/http/problem-details/constraint-problems/constraint-problems.ts';
import { CatalogController } from './application/controller.ts';
import { CATALOG_CONSTRAINT_PROBLEMS } from './application/catalog-constraint-problems.constants.ts';
import { BrowseCatalog } from './domain/browse-catalog.use-case.ts';
import { CatalogReader } from './domain/catalog-reader.ts';
import { PgCatalogReader } from './infrastructure/pg-catalog-reader.ts';

/** Read-only slice over the reference data: products, categories, customer segments. */
@Module({
  controllers: [CatalogController],
  providers: [
    {
      provide: CatalogReader,
      useFactory: (pool: pg.Pool): CatalogReader => new PgCatalogReader(pool),
      inject: [pg.Pool],
    },
    {
      provide: BrowseCatalog,
      useFactory: (reader: CatalogReader): BrowseCatalog => new BrowseCatalog(reader),
      inject: [CatalogReader],
    },
  ],
})
export class CatalogModule {
  constructor(constraints: ConstraintProblems) {
    constraints.register(CATALOG_CONSTRAINT_PROBLEMS);
  }
}
