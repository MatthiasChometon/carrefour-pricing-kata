# 0017 — Recharts with a data table, back-office state in the URL

- Status: Accepted (amends the table note of [0010](0010-nextjs-and-shadcn-ui.md))
- Date: 2026-12-02

## Context

The US2 dashboard shows a daily trend per rule. A chart must stay readable without colour, with a keyboard and with a screen reader, in light and dark mode, and must not slow the first paint of a page whose figures are all server-rendered.

The rule list and the dashboard both sort, filter and page. ADR 0010 expected TanStack Table for the sortable table and Radix for the date range.

## Decision

- **Recharts 3** draws the trend, in one client component (`report/rule-focus/rule-trend-chart.tsx`); every other dashboard block is a server component.
  - It is declarative React and SVG, themed with the CSS tokens `--chart-1` and `--chart-2`, which `.dark` redefines.
  - Its accessibility layer makes the chart a keyboard-focusable `application` whose arrow keys move the tooltip from day to day, and the chart carries a `title`.
  - The two series differ by more than colour: a solid line with filled dots for revenue, a dashed line with hollow dots for the discount, repeated in the legend.
  - Animation is off when `prefers-reduced-motion` asks for it.
- **The same figures are an HTML table** (`report/rule-focus/rule-trend-table.tsx`, inside a `<details>`): this is the alternative a screen reader and a copy-paste rely on, not the SVG. The uplift is a description list whose direction is said in words and drawn by an arrow.
- **The state of a list lives in the URL**: period, filters, sort, order, page and rule in focus are search params, parsed with zod into one typed object (`rule-list-params.ts`, `report-params.ts`). An unknown or refused value falls back to its default, and a refused period says so.
- **The API sorts and pages.** A sortable header is a link to the next URL, with `aria-sort`; filters are a `GET` form (`next/form`). The pages are rendered on the server from the URL, so they work without client JavaScript, survive a reload and can be shared. No TanStack Table: there is nothing to sort or page in the browser.

Why not the alternatives:

| Option              | Why not                                                                            |
| ------------------- | ---------------------------------------------------------------------------------- |
| Chart.js            | Canvas: nothing for a screen reader inside it, no CSS tokens without a plugin      |
| Hand-written SVG    | Axes, ticks, tooltips and keyboard navigation to rebuild and test                  |
| Visx / D3           | Low level: more code for one line chart                                            |
| Client-side sorting | Only sorts the current page; a 20-row page of a 300-rule table would sort a sample |

## Consequences

- Recharts (with its D3 modules) loads only on `/reports`, in that page's client chunk.
- Tests do not render Recharts: jsdom cannot measure its container. They assert the data table, which carries every figure; the chart itself is left to the Playwright and visual tests of L9.
- Each new filter is a search param and a zod field; a link to the dashboard reproduces exactly what its author saw.
