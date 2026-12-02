import type { SqlWhere } from './sql-where.type.ts';

/**
 * Builds a WHERE clause from the criteria a query actually has, so each combination gets its own
 * plan. Values never enter the SQL text: `param` hands back their `$n` placeholder.
 */
export class SqlWhereBuilder {
  private readonly values: unknown[] = [];
  private readonly conditions: string[] = [];

  param(value: unknown): string {
    return `$${String(this.values.push(value))}`;
  }

  and(condition: string): this {
    this.conditions.push(condition);
    return this;
  }

  build(): SqlWhere {
    return {
      where: this.conditions.length === 0 ? '' : `where ${this.conditions.join(' and ')}`,
      values: [...this.values],
    };
  }
}
