import { test } from '../testing/fixtures.ts';
import { storageStatePath } from '../testing/storage-state.ts';

// Lot L8 builds these screens; each pending spec lists the steps to write once they exist.

test.describe('pricing rules (L8)', () => {
  test.use({ storageState: storageStatePath('pricing_manager') });

  test.fixme('lists rules with filters, sorting and pagination kept in the URL', async () => {
    // 1. Go to /en/rules: a table (getByRole('table', { name: 'Pricing rules' })) of seeded rules.
    // 2. Filter by status "Active" (combobox) and type a name in the search box: URL gets
    //    ?status=active&q=..., rows shrink, reloading keeps the filters.
    // 3. Sort by "Priority" (column header button, aria-sort toggles) and go to page 2.
    // 4. Empty filter result shows the empty state, not an empty table.
  });

  test.fixme('creates a rule, validates fields and shows it in the list', async () => {
    // 1. "New rule" link -> /en/rules/new; submit empty: each required field gets an error
    //    linked by aria-describedby, focus moves to the first invalid field.
    // 2. Fill name, scope, discount type/value, validity dates, priority; submit.
    // 3. Toast "Rule created" (role=status), redirect to the rule page, the list shows it.
    // 4. Same name again: the API conflict is shown on the name field.
  });

  test.fixme('edits and archives a rule with optimistic feedback', async () => {
    // 1. Open a seeded rule, change its priority, save: the new value shows at once.
    // 2. Archive it through the confirm dialog (role=alertdialog, focus trapped, Escape closes).
    // 3. The rule leaves the active filter and appears under "Archived".
  });
});

test.describe('quote simulator (L8)', () => {
  test.use({ storageState: storageStatePath('pricing_manager') });

  test.fixme('prices a basket and explains each applied rule', async () => {
    // 1. Go to /en/quotes; add two seeded products with quantities (labelled spinbuttons).
    // 2. "Simulate": the result lists the lines, the rules applied with their discounts, and the
    //    total, formatted for the locale (switch to /fr: comma decimals, € after the amount).
    // 3. An unknown product reference shows a field error, never a blank result.
  });
});

test.describe('effectiveness reports (L8)', () => {
  test.use({ storageState: storageStatePath('data_analyst') });

  test.fixme('shows the dashboard with period filters and accessible charts', async () => {
    // 1. Go to /en/reports: KPI tiles and charts render for the default period.
    // 2. Change the period (date range inputs): URL updates, figures reload with skeletons that
    //    keep the layout (no shift above 0.1 CLS).
    // 3. Each chart has a text alternative or data table (getByRole('table')) for screen readers.
    // 4. Add visual baselines for /en/reports and /en/rules in specs/visual.e2e.test.ts.
  });
});

// L8 turns the sections into links; then each role sees what its API permissions allow.
test.describe('sections by role (L8)', () => {
  test.fixme('a pricing manager reaches rules, simulator and reports', async () => {
    // 1. storageState pricing_manager, go to /en.
    // 2. Main navigation: links "Rules", "Simulator", "Reports" (getByRole('link')), each
    //    navigates to /en/rules, /en/quotes, /en/reports with aria-current="page" on the active one.
    // 3. The rules list shows a "New rule" link (write access).
  });

  test.fixme('a data analyst reads rules and reports but cannot write', async () => {
    // 1. storageState data_analyst, go to /en/rules.
    // 2. No "New rule" link, no edit/archive actions in the rows (getByRole('link'/'button')).
    // 3. /en/rules/new answers the localised forbidden or not-found page, never the form.
    // 4. "Reports" is reachable and renders the dashboard heading.
  });
});
