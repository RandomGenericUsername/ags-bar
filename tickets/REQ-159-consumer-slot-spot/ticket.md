---
id: REQ-159
title: "Group the bar's three runtime Network slots under one manifest spot"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
  design: dotfiles-v3/docs/118-icon-consumer-manifest.md (§4)
worktree: .worktrees/REQ-159/
branch: ticket/REQ-159-consumer-slot-spot
---

# Group the bar's three runtime Network slots under one manifest spot

Base: `c5d800b` (top, `v0.9.2`); tuple `ags-platform v1.9.2` /
`contracts v0.12.0`.

## Requirement

`ags-platform v1.9.2` adds the optional `spot?: string` field to a consumer
manifest slot: slots that share a `spot` are MODES of one visual place, while a
slot without `spot` remains its own place keyed by its id.

The bar's Network is one visual place with three runtime modes. The app picks
one of `bar-network`, `bar-network-wifi-status`, `bar-network-ethernet` from the
live reading (`networkSlotId`); the manifest must say they occupy the same spot
instead of three unrelated places. No other slot changes.

## Acceptance

- [ ] `icon-consumer.yaml` declares `spot: network` on exactly
      `bar-network`, `bar-network-wifi-status` and `bar-network-ethernet`.
- [ ] Every other slot carries no `spot`.
- [ ] `icon-consumer.json` is regenerated from the YAML and
      `make consumer-check` stays green; `consumer-registry.json` is unchanged.
- [ ] `AGS_PLATFORM_VERSION := v1.9.2` in the Makefile; the CI checkout refs
      and the version assertions/tests pin `v1.9.2`.
- [ ] Tests assert the shared spot, the platform reader accepts it, the
      non-network slots stay spot-less, and the registry is unchanged.
- [ ] `make gates` passes on the ticket branch.
- [ ] Annotated `v0.9.3` is tagged, merged fast-forward to `main`, and pushed.

## Done-when

`make gates` passes on `ticket/REQ-159-consumer-slot-spot`, the branch is merged
fast-forward to `main`, and an annotated patch release is tagged and pushed.
