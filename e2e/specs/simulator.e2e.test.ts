import { expect, test } from '../testing/fixtures.ts';
import { storageStatePath } from '../testing/storage-state.ts';

/** A seeded coffee, in the category of the seeded loyalty rule "-30 % sur le café". */
const COFFEE = 'Café en grains Carrefour Bio 1 kg';

// Both roles price baskets: nothing is recorded.
test.use({ storageState: storageStatePath('data_analyst') });

test('prices a basket with the rules in force and explains them', async ({ simulator }) => {
  await simulator.goto();
  await expect(simulator.heading).toBeVisible();

  await simulator.addProduct('caf', COFFEE);
  await simulator.quantityOf(COFFEE).fill('2');
  await simulator.segment.selectOption('Loyalty card holders');
  // A Tuesday of the seed's calendar, as written (e2e/stack/database/seed-calendar.constants.ts).
  await simulator.instant.fill('2026-11-24T10:00');
  await simulator.priceButton.click();

  await expect(simulator.result).toBeVisible();
  await expect(await simulator.basketTotal('Before discounts')).toHaveText('€17.18');
  await expect(await simulator.basketTotal('To pay')).toHaveText('€12.03');
  await expect(simulator.result).toContainText('Carte fidélité : -30 % sur le café');
});
