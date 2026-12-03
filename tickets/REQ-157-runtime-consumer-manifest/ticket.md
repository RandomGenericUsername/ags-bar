---
id: REQ-157
title: "Load the bar's consumer manifest from the runtime projection with a bundled fallback"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
  design: dotfiles-v3/docs/118-icon-consumer-manifest.md (§4)
worktree: .worktrees/REQ-157/
branch: ticket/REQ-157-runtime-consumer-manifest
---

# Load the bar's consumer manifest from the runtime projection with a bundled fallback

## Requirement

`ags-platform v1.9.1` adds `loadRuntimeConsumerManifest(id, bundled)`: the app
reads the projection provisioning/the bench write at
`<XDG_DATA_HOME>/dotfiles/icon-consumers/<id>.json` first and falls back to the
bundled `icon-consumer.json`. The bar must use that loader, guard the loaded
manifest's code names against its registry, and still resolve its slots.

## Acceptance

- [x] `bar/consumer.ts` calls `loadRuntimeConsumerManifest("bar", bundled)` and
      uses the returned `manifest` everywhere.
- [x] An invalid runtime projection logs its `issue` once and falls back.
- [x] A runtime projection naming an unregistered state/value/condition/action
      falls back to the bundled manifest with a warning (`lintConsumerNames`).
- [x] Startup stays non-fatal; the bar still resolves its slots.
- [x] Tests cover runtime-preferred, missing, invalid and registry-mismatch.
- [x] `AGS_PLATFORM_VERSION := v1.9.1` in the Makefile and CI.
- [x] `make gates` passes; annotated `v0.9.1` tagged, merged and pushed.

## Done-when

`make gates` passes on `ticket/REQ-157-runtime-consumer-manifest`, the branch is
merged fast-forward to `main`, and an annotated patch release is tagged and
pushed.

## Evidence

- `bar/consumer.ts:28,50-54` imports `loadRuntimeConsumerManifest` from
  `ags-platform/adapters/consumer-runtime` and exports
  `CONSUMER_MANIFEST = selectConsumerManifest(loadRuntimeConsumerManifest("bar",
  manifestData), manifestData, CONSUMER_REGISTRY).manifest`; every slot read
  uses that manifest.
- `bar/consumer-runtime.ts:51-80` is the PURE selector: it returns the runtime
  manifest when `lintConsumerNames` is clean, and otherwise warns once and
  returns `readConsumerManifest(bundled)` with the registry issue. A missing
  runtime file (`RUNTIME_MANIFEST_MISSING`, `:29`) is silent; an invalid one is
  re-emitted through the app sink (the adapter warns once too).
- `tests/ts/consumer-runtime.test.ts` covers runtime-preferred, missing →
  bundled, invalid → bundled with a warning, unregistered names → bundled with
  a warning, and slot resolution from the selected manifest.
- `Makefile:18` `AGS_PLATFORM_VERSION := v1.9.1`; `.github/workflows/ci.yml:38`
  checks out `v1.9.1` and `:50` asserts it; `tests/app-contract.test.mjs:297`
  and `tests/validation/skin-plane.test.mjs:167` pin the same.
- `make gates` → exit 0:
  - `make test` — 290/290 ts tests, 47/47 validation, symbol check OK, test
    tsc 0 errors;
  - `make conformance` — 14/14;
  - `make drift` — `all checks passed`;
  - `make consumer-check` — current (17 slots, 10 panels, 20 states);
  - `make bundle` — `build/ags-bar.js` 4478364 bytes;
  - `make typecheck` — 0 errors in the ags-bar tree (29 tolerated runtime).
- Annotated tag `v0.9.1` = `4cc004e2bc79cd89c9868712c41714123837793f`,
  merged fast-forward to `main` and pushed.

## Commits

| Commit | Subject |
| --- | --- |
| `694ed80` | `docs(REQ-157): file the runtime consumer-manifest ticket` |
| `4cc004e` | `feat(REQ-157): load the consumer manifest from the runtime projection` |

## Deviations

- The app and the platform adapter both log the invalid-runtime fallback (one
  line each, once per process); the adapter owns the file/path detail, the app
  line repeats the `issue` through its own sink.
- The bundled manifest is validated only when it is actually used (the platform
  loader's behavior), so a valid runtime projection does not read it.
