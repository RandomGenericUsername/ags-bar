---
id: OPS-005
title: "Bump the platform pin to ags-platform v1.4.1 and refresh the committed icons.json"
kind: ops-task
status: done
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

- `icons.json`: replaced with the `ags-platform v1.4.1` artifact extracted from
  the tag (`git show v1.4.1:icons.json`), 32,514 bytes,
  `sha256 4f58b9855cada5881560d645de78be6a33202670211b2b9614ca3d9f35a7a194`;
  `cmp` against the platform `v1.4.1` tree is byte-identical.
- `Makefile:3-15`: `AGS_PLATFORM_VERSION := v1.4.1`; tuple comment names the
  `dotfiles-assets v1.2.0` regeneration and the two-surface
  `brightness`/`media-*` groups. Help text (`:37`) links
  `.dev/ags-platform/v1.4.1`.
- `.github/workflows/ci.yml:11,38-39,50`: checks out `ags-platform` `v1.4.1`
  at `.dev/ags-platform/v1.4.1` and asserts its `index.ts`. It had still been
  pinned at `v1.2.0`.
- `tests/app-contract.test.mjs:294-296` and
  `tests/validation/skin-plane.test.mjs:169-170`: assert
  `^AGS_PLATFORM_VERSION := v1\.4\.1$`.
- `tests/ts/icon-surface-migration.test.ts:273-278`: the fixed call-site test
  now resolves against the committed manifest directly; the local `serves`
  projection is gone because the artifact serves both surfaces itself.
- `lib/icons.ts:18`, `README.md:356-361`, `AGENTS.md:134`: name `v1.4.1`.
- `CHANGELOG.md:1-16`: new `v0.6.40` section; the `v0.6.39` dependency note is
  closed by this refresh.

No bar runtime code, `style.css`, layout token, handler/lane or behaviour
changed. Historical ticket records are untouched.

## Evidence

### Byte equality (AD-37)

```sh
git -C ../ags-platform show v1.4.1:icons.json > icons.json
sha256sum icons.json
# 4f58b9855cada5881560d645de78be6a33202670211b2b9614ca3d9f35a7a194  icons.json
wc -c icons.json
# 32514 icons.json
cmp icons.json ../ags-platform/icons.json && echo CMP-OK
# CMP-OK (tag artifact == v1.4.1 tree)
```

The previous committed copy was `febcbe9f…`, 32,336 bytes (the `v1.4.0`
artifact).

### Gates

Command (worktree `.worktrees/OPS-005/`, branch
`ticket/OPS-005-platform-icons-v1.4.1`, implementation commit `4c07d1e`):

```sh
AGS_PLATFORM_DEV=/home/inumaki/Development/dotfiles/ags-platform \
CONTRACTS_ROOT=/home/inumaki/Development/dotfiles/ags-bar/.worktrees/OPS-005/.dev/contracts/v0.12.0 \
make gates
```

Result: exit status `0`. Full log:
`/tmp/opencode/ags-bar-ops005-gates.log`.

| Gate | Result |
| --- | --- |
| `make test` — `tests/ts` | `tests 230`, `pass 230`, `fail 0` |
| `make test` — `tests/validation` | `tests 47`, `pass 47`, `fail 0` |
| `make test` — symbol check | `SYMBOL CHECK OK` |
| `make test` — test-program tsc | `OK: 0 type errors in the pure-module test program` |
| `make conformance` | `tests 14`, `pass 14`, `fail 0` |
| `make drift` | `all checks passed` (contracts v0.12.0) |
| `make bundle` | `OK: build/ags-bar.js (3618312 bytes)` |
| `make typecheck` | `OK: 0 errors in the ags-bar tree`; 29 tolerated `/usr/share/ags/js` errors, 0 `ags-platform` errors |

`platform-dev` linked
`node_modules/ags-platform -> /home/inumaki/Development/dotfiles/ags-platform`
(tag `v1.4.1`, commit `f18bad7`). Drift read the extracted `contracts v0.12.0`
tag (`CONTRACTS_ROOT=.dev/contracts/v0.12.0`) because the sibling checkout is
at `v0.14.0`.

### Release and merge

- Planning commit: `067e496` — `tickets: file OPS-005 platform icon manifest refresh`.
- Implementation commit: `4c07d1e` —
  `chore(OPS-005): bump platform pin to v1.4.1 and refresh icons.json`.
- Docs commit: `500bdd0` —
  `docs(OPS-005): name the v1.4.1 tuple and release v0.6.40`.
- This closeout commit is fast-forwarded into `main` (no merge commit), then
  annotated as `v0.6.40`, the patch after `v0.6.39`. `v0.6.39` is not moved.
- `main` and the tag are pushed to `origin`; tag-only release, no GitHub
  Release (same convention as `v0.1.x`…`v0.6.39`).

## Deviations

- CI was still checking out `ags-platform` `v1.2.0` while the Makefile pinned
  `v1.4.0` (pre-existing drift). This ticket moves CI directly to `v1.4.1`
  rather than re-creating the intermediate state.
- The committed manifest now serves both surfaces, so the REQ-028/BUG-001 test
  that projected `serves` was tightened to read the real artifact; this is a
  test-only change, not a call-site change.
- No composition pin (`dotfiles/provisioning/apps.yaml`) was edited from this
  repo; the bar pin value is reported to the parent session for that bump.

