# 0001 — Record architecture decisions

- Status: Accepted
- Date: 2026-12-02

## Context

The kata is evaluated on its choices and will be discussed in a debrief. Reasons given orally are lost; reasons buried in commit messages are hard to find.

## Decision

Every decision that is costly to reverse or likely to be questioned gets a short record in `docs/adr/`, numbered, in the Nygard format (context, decision, consequences). The architecture overview ([`docs/architecture.md`](../architecture.md)) links to them.

## Consequences

- A reviewer can read why, not only what.
- Records are cheap (one page) but must stay honest: a reversed decision gets a new record marked as superseding the old one.
