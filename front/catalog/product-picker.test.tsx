// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/shared/testing/render-with-intl';
import type { Product } from './catalog.type';
import { ProductPicker } from './product-picker';
import { searchProductsAction } from './search-products.action';

vi.mock('./search-products.action', () => ({ searchProductsAction: vi.fn() }));

const COFFEE: Product = {
  id: 12,
  ean: '3017620422003',
  label: 'Coffee beans',
  categoryId: 1,
  basePriceCents: 450,
};

describe('ProductPicker', () => {
  beforeEach(() => {
    vi.mocked(searchProductsAction).mockResolvedValue({ ok: true, products: [COFFEE] });
  });

  it('hands the chosen product over and puts focus back on the search field', async () => {
    const onChoose = vi.fn();
    renderWithIntl(<ProductPicker onChoose={onChoose} />);
    const user = userEvent.setup();

    await user.type(screen.getByRole('searchbox', { name: 'Search a product' }), 'cof');
    await user.click(await screen.findByRole('button', { name: 'Choose Coffee beans' }));

    expect(onChoose).toHaveBeenCalledWith(COFFEE);
    expect(screen.queryByRole('button', { name: 'Choose Coffee beans' })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search a product' })).toHaveFocus();
  });
});
