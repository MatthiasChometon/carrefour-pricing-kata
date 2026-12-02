import type { Pool } from 'pg';

type IdRow = { id: string };

export const insertCategory = async (pool: Pool, code = 'drinks'): Promise<number> => {
  const { rows } = await pool.query<IdRow>(
    'insert into category (code, label) values ($1, $2) returning id',
    [code, `Category ${code}`],
  );
  return Number(rows[0]?.id);
};

export const insertProduct = async (
  pool: Pool,
  categoryId: number,
  overrides: { ean?: string; label?: string; basePriceCents?: number } = {},
): Promise<number> => {
  const { rows } = await pool.query<IdRow>(
    `insert into product (ean, label, category_id, base_price_cents)
     values ($1, $2, $3, $4) returning id`,
    [
      overrides.ean ?? validEan(1),
      overrides.label ?? 'Test product',
      categoryId,
      overrides.basePriceCents ?? 250,
    ],
  );
  return Number(rows[0]?.id);
};

export const insertSale = async (pool: Pool): Promise<number> => {
  const { rows } = await pool.query<IdRow>(
    `insert into sale (sold_at, segment_code, store_code)
     values ('2026-10-03T10:00:00Z', 'standard', 'LYON-01') returning id`,
  );
  return Number(rows[0]?.id);
};

export const validEan = (sequence: number): string => {
  const body = `3${String(sequence).padStart(11, '0')}`;
  return `${body}${checkDigit(body)}`;
};

const checkDigit = (body: string): number => {
  const sum = body
    .split('')
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
};
