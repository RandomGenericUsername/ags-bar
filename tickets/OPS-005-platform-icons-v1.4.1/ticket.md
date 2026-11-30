---
id: OPS-005
title: "Bump the platform pin to ags-platform v1.4.1 and refresh the committed icons.json"
kind: ops-task
status: in-progress
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/OPS-005/
branch: ticket/OPS-005-platform-icons-v1.4.1
---

# Bump the platform pin to ags-platform v1.4.1 and refresh the committed icons.json

## Work

`ags-platform v1.4.1` regenerated its bundled `icons.json` from
`dotfiles-assets v1.2.0` (BUG-003 there). The bar commits that artifact byte for
byte for the installer's AD-37 equality check, so the `v1.4.0` copy
(`febcbe9f…`, 32,336 bytes) fails the check and falls back to stale surfaces.

- `icons.json`: replace with the `ags-platform v1.4.1` artifact
  (`sha256 4f58b9855cada5881560d645de78be6a33202670211b2b9614ca3d9f35a7a194`,
  32,514 bytes) byte for byte.
- `Makefile`: `AGS_PLATFORM_VERSION := v1.4.1`, tuple comment and help text.
- CI: check out `ags-platform` `v1.4.1` at `.dev/ags-platform/v1.4.1`.
- Conformance/validation tests: assert the `v1.4.1` pin.
- `tests/ts/icon-surface-migration.test.ts`: the committed artifact now serves
  both surfaces for `brightness` and the `media-*` groups, so resolve the fixed
  call sites against the real manifest instead of projecting `serves`.
- `README.md`, `AGENTS.md`, `lib/icons.ts`, `CHANGELOG.md`: name `v1.4.1`.
- No bar runtime code, `style.css`, layout token, handler/lane or behaviour
  change. Historical ticket records stay untouched.

## Done when

`AGS_PLATFORM_DEV=/home/inumaki/Development/dotfiles/ags-platform CONTRACTS_ROOT=/home/inumaki/Development/dotfiles/contracts make gates` passes on the ticket branch, the release is the annotated patch tag `v0.6.40`, and `main` + tag are pushed (no existing tag moved).

## Implementation

Filled in at closeout.

## Evidence

Filled in at closeout.

## Deviations

None.
