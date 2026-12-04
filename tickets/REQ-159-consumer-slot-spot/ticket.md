---
id: REQ-159
title: "Group the bar's three runtime Network slots under one manifest spot"
kind: requirement
status: done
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

- [x] `icon-consumer.yaml` declares `spot: network` on exactly
      `bar-network`, `bar-network-wifi-status` and `bar-network-ethernet`.
- [x] Every other slot carries no `spot`.
- [x] `icon-consumer.json` is regenerated from the YAML and
      `make consumer-check` stays green; `consumer-registry.json` is unchanged.
- [x] `AGS_PLATFORM_VERSION := v1.9.2` in the Makefile; the CI checkout refs
      and the version assertions/tests pin `v1.9.2`.
- [x] Tests assert the shared spot, the platform reader accepts it, the
      non-network slots stay spot-less, and the registry is unchanged.
- [x] `make gates` passes on the ticket branch.
- [x] Annotated `v0.9.3` is tagged, merged fast-forward to `main`, and pushed.

## Done-when

`make gates` passes on `ticket/REQ-159-consumer-slot-spot`, the branch is merged
fast-forward to `main`, and an annotated patch release is tagged and pushed.

## Evidence

**Manifest slot spot.**

- `icon-consumer.yaml:43-45` declares `spot: network` on exactly
  `bar-network`, `bar-network-wifi-status` and `bar-network-ethernet`; the
  comment at `:39-42` states they are modes of one visual place.
- `icon-consumer.json:75,83,91` carries the generated `"spot": "network"` on
  those three slots. A direct read of the built JSON reports `17 slots, 3 with
  spot`, the three being exactly the Network ids; the other 14 slots have no
  `spot` key.
- `consumer-registry.json` is unchanged: `git diff v0.9.2 v0.9.3 --
  consumer-registry.json` is empty (0 lines). `make consumer-check` reports
  `ok: consumer artifacts are current (17 slots, 10 panels, 20 states)`.

**Platform reader and tests.**

- The platform source proves the field: `ags-platform/ports/consumer-manifest.ts:147-152`
  documents `spot` ("slots with the same `spot` are MODES of one visual
  place") and `:553` reads it through `readOptionalString`; the external v1.9.2
  suite pins the same at `tests/consumer-manifest.test.ts:236-300`.
- `tests/ts/consumer-manifest.test.ts:83-95` — exactly the three Network slots
  carry `spot: network`; every other slot asserts `"spot" in slot === false`.
- `:98-108` — re-reads the raw built `icon-consumer.json` through
  `readConsumerManifest` and confirms the grouping survives the platform
  reader.
- `:110-116` — `consumer-registry.json` contains no `"spot"` and still has the
  four buckets only.
- `node --import ./tests/ts/resolve-hooks.mjs --test
  tests/ts/consumer-manifest.test.ts` → 10/10 pass.

**Pin.**

- `Makefile:20` `AGS_PLATFORM_VERSION := v1.9.2` (header `:3-5` and help
  `:44` updated); `contracts` stays `v0.12.0`.
- `.github/workflows/ci.yml:11,38-39,50` checks out and asserts
  `.dev/ags-platform/v1.9.2`.
- `tests/app-contract.test.mjs:297` and
  `tests/validation/skin-plane.test.mjs:167-170` pin `v1.9.2`.
- `README.md:102,413,418`, `AGENTS.md:189-190`, `bar/consumer.ts:2` and
  `lib/icons.ts:8` name the v1.9.2 tuple.

**Gates.** `make gates` → exit 0:

- `make test` — 299/299 ts tests, 47/47 validation, symbol check OK, test
  program tsc 0 errors.
- `make conformance` — 14/14.
- `make drift` — `all checks passed`.
- `make consumer-check` — `ok: consumer artifacts are current (17 slots, 10
  panels, 20 states)`.
- `make bundle` — `OK: build/ags-bar.js (4,499,560 bytes)`.
- `make typecheck` — 0 errors in the ags-bar tree (29 tolerated runtime
  errors, 0 platform errors).

**Release.** Annotated tag `v0.9.3` = commit
`330c8b5e94f004b918028ffa98c29d381a6da46c`; `main` fast-forwarded
`c5d800b..330c8b5`; both `main` and the tag were pushed to `origin`.

## Commits

| Commit | Subject |
| --- | --- |
| `a63088b` | `docs(REQ-159): file the consumer slot spot ticket` |
| `330c8b5` | `feat(REQ-159): group the network slots under one manifest spot` |
| (this commit) | `docs(REQ-159): record the slot-spot release evidence` |

## Deviations

- The task named `scripts/gen-icon-consumer.mjs` as the edit site. That script
  is the generator, not the source: slots are authored in `icon-consumer.yaml`
  and the generator converts the YAML to JSON (AGENTS.md §3: never hand-edit
  the JSON). The three `spot: network` entries were added to the YAML, then
  `make consumer` regenerated `icon-consumer.json` from it.

## Deferred

- The composition pin `bar: v0.9.3` lives in `dotfiles-v3`'s
  `dotfiles/provisioning/apps.yaml`, outside this repo; it was not edited here
  per the one-repo instruction.
- No app runtime code consumes `spot` yet: `networkSlotId` still picks the
  active Network slot by id. Projecting the spot grouping onto a live
  descriptor/consumer surface is a later slice.
