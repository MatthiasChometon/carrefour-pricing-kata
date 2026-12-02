import { describe, expect, it } from 'vitest';
import { escapeLike } from './escape-like.ts';
import { SqlWhereBuilder } from './sql-where-builder.ts';

describe('SqlWhereBuilder', () => {
  it('filters nothing without conditions', () => {
    expect(new SqlWhereBuilder().build()).toEqual({ where: '', values: [] });
  });

  it('joins the conditions with and, numbering the placeholders in order', () => {
    const builder = new SqlWhereBuilder();
    builder.and(`r.status = ${builder.param('active')}`);
    builder.and(`r.id = any(${builder.param([3, 4])}::bigint[])`);

    expect(builder.build()).toEqual({
      where: 'where r.status = $1 and r.id = any($2::bigint[])',
      values: ['active', [3, 4]],
    });
  });
});

describe('escapeLike', () => {
  it('escapes the LIKE wildcards and the escape character', () => {
    expect(escapeLike('50%_\\')).toBe('50\\%\\_\\\\');
  });
});
