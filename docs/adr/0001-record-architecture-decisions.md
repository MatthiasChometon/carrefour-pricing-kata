# 0001 — Record architecture decisions

- Status: Accepted
- Date: 2026-12-02

## Context

The kata is evaluated on its choices and will be discussed in a debrief. Reasons given orally are lost; reasons buried in commit messages are hard to find.

## Decision

Every decision that is costly to reverse or likely to be questioned gets a short record in `docs/adr/`, numbered, in the Nygard format (context, decision, consequences). The architecture overview ([`docs/architecture.md`](../architecture.md)) links to them.

## Consequences

- A reviewer can read why, not only what.
- Records are cheap (one page) but must stay honest: a reversed or extended decision gets a new record, and the old one gains a status note ("Amended by", "Superseded by") instead of being rewritten. Wording fixes that change no decision are allowed.
- Numbers are never reused: 0016 was drafted, then withdrawn before acceptance, so the sequence has a gap.
