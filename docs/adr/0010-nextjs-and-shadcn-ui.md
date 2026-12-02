# 0010 — Next.js App Router with shadcn/ui, not MUI

- Status: Accepted
- Date: 2026-12-02

## Context

The front-end is a bonus of the kata. The Good Price job description asks for React, accessible interfaces built with UI libraries, front-end tests and attention to Core Web Vitals. MUI is the most common React component library and a natural default.

## Decision

- **Next.js 16 (App Router, React 19)**: server components fetch data close to the API without shipping it as client JavaScript; Server Actions handle forms with progressive enhancement; `proxy.ts` guards private routes; the server side is the BFF of [ADR-0008](0008-jwt-roles-and-bff.md).
- **shadcn/ui on Radix primitives + Tailwind CSS v4** for components.

Why not MUI:

| Criterion         | shadcn/ui + Radix                                            | MUI                                                              |
| ----------------- | ------------------------------------------------------------ | ---------------------------------------------------------------- |
| Server components | Plain components with static CSS — usable in RSC as they are | Emotion CSS-in-JS needs client components and a style registry   |
| Bundle and LCP    | Only the components copied in; no runtime styling            | Larger runtime (Emotion + theme), styles computed in the browser |
| Accessibility     | Radix implements the WAI-ARIA patterns (focus, keyboard)     | Good as well — not a differentiator                              |
| Ownership         | Source copied into the repo: readable, adaptable, no lock-in | Customisation through theme overrides of a large dependency      |
| Design            | Neutral, easy to align on a brand's design tokens            | Material Design look unless heavily themed                       |

## Consequences

- A smaller client bundle, which serves the LCP ≤ 2.5 s and INP ≤ 200 ms budgets.
- The team owns the component code; updates are deliberate, through the shadcn CLI.
- No off-the-shelf data grid or date picker as in MUI X; the few needs (sortable table, date range) are built on TanStack Table and Radix.
