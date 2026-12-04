---
id: REQ-158
title: "Make manifest-declared actions invokable and add the devLaunch test action"
kind: requirement
status: done
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
  design: dotfiles-v3/docs/118-icon-consumer-manifest.md (§4.5)
worktree: .worktrees/REQ-158/
branch: ticket/REQ-158-manifest-actions
---

# Make manifest-declared actions invokable

Base: `394fe46` (top, `v0.9.1`); tuple `ags-platform v1.9.1` /
`contracts v0.12.0`.

## Requirement

The manifest panel host rendered standard elements from `icon-consumer.yaml`,
but an element's `action` name was still a declaration only: `ACTION_FNS` was
empty and the host threw on an unknown name. This ticket makes a manifest-only
panel's `action` invokable through the ONE registry (`bar/consumer-registry.ts`
→ `consumer-registry.json` `actions`), and registers a safe `devLaunch` test
action so a panel created only in the manifest can be exercised end-to-end.

The action is a NAME looked up in the app registry. The manifest never carries a
command, path or argv; the activation context only carries the element's id and
literal `text`. Bespoke app components keep their existing id-based handlers.

## Acceptance

- [x] A manifest-only panel element with `action: <name>` invokes the
      registered handler on activation, with the element id/text.
- [x] A missing handler is a build/test failure (the existing registry lint)
      and, at runtime, a no-op with one warning — never a thrown error.
- [x] `devLaunch` is registered, documented as dev/test, and runs the fixed
      `/usr/bin/kitty --hold -e sh -c 'printf "%s\n" "$1"; sleep 5' sh <text>`
      argv with the element `text` (fallback: element id) as ONE argument.
- [x] No shell interpolation of manifest text and no arbitrary command: the
      script is a constant, the text is `$1`, and kitty is a fixed path.
- [x] A missing kitty binary fails quietly with one warning.
- [x] `consumer-registry.json` carries `"devLaunch"`; `make consumer-check`
      stays current.
- [x] Tests cover: manifest-only button invokes the handler; a missing handler
      no-ops with one warning; the registry carries the action; the argv is the
      exact safe form.
- [x] `make gates` passes; annotated `v0.9.2` tagged, merged and pushed.

## Done-when

`make gates` passes on `ticket/REQ-158-manifest-actions`, the branch is merged
fast-forward to `main`, and an annotated patch release is tagged and pushed.

## Evidence

**Action wiring.**

- `bar/consumer-registry.ts:207-211` registers `ACTION_FNS.devLaunch`; the
  handler builds the fixed argv and calls the injected executor.
- `bar/consumer-registry.ts:87-98` is `devLaunchArgv`: exactly
  `["/usr/bin/kitty", "--hold", "-e", "sh", "-c",
  'printf "%s\n" "$1"; sleep 5', "sh", label]`. The script is a constant and
  the label is the last, single argv element.
- `bar/consumer-registry.ts:73-78` falls back from an empty/missing `text` to
  the element id; `:248-250` `findAction` is the non-throwing live lookup.
- `bar/manifest-actions.ts:39-58` maps element id → declared action + literal
  text; `:64-92` activates the registered handler, ignores ids with no action,
  and warns once per missing name instead of throwing.
- `bar/manifest-panel-host.tsx:75-84` gives the generic host a process-wide
  warning set and the live executor; `:101` passes the activation handler to
  `renderDesktopPanel`. Bespoke components are untouched.
- `lib/actionExec.ts:21-31,39-53` requires the executable once
  (`/usr/bin/kitty`), warns once if it is missing, and runs the registry-built
  argv with `execAsync` (no shell string).

**Registry / build.**

- `consumer-registry.json:61-63` now carries `"actions": ["devLaunch"]`
  (`make consumer` re-derived it; `make consumer-check` is current).
- The existing platform `lintConsumerNames` (run by `make consumer` and
  `tests/ts/consumer-manifest.test.ts`) makes an unregistered `action` a
  build/test failure; the live path degrades to the warning/no-op instead.

**Tests.**

- `tests/ts/manifest-actions.test.ts:90-114` — a manifest-only button with
  `action: devLaunch` invokes the handler with the exact kitty argv.
- `:126-159` — a missing handler does not execute, warns once across two
  activations, and the same name is a `lintConsumerNames` issue.
- `:161-166` — `CONSUMER_REGISTRY.actions` and `ACTION_FNS` carry `devLaunch`.
- `:168-191` — the argv is byte-for-byte the fixed form; shell metacharacters
  stay inside the single label argument and never enter the script.
- `:193-206` — fallback to the element id when `text` is absent.

**Gates.** `make gates` → exit 0:

- `make test` — 296/296 ts tests (20 suites), 47/47 validation, symbol check
  OK, test-program tsc 0 errors.
- `make conformance` — 14/14.
- `make drift` — `all checks passed`.
- `make consumer-check` — `ok: consumer artifacts are current (17 slots, 10
  panels, 20 states)`; registry actions `["devLaunch"]`.
- `make bundle` — `OK: build/ags-bar.js (4,497,860 bytes)`.
- `make typecheck` — 0 errors in the ags-bar tree (29 tolerated runtime errors,
  0 platform errors).

**Release.** Annotated tag `v0.9.2` = commit
`086a4e5c53a01c8d8c5799a1849de4d0937ff233`; `main` fast-forwarded
`394fe46..086a4e5` and both `main` and the tag were pushed to `origin`.

## Commits

| Commit | Subject |
| --- | --- |
| `a422417` | `docs(REQ-158): file the manifest-actions ticket` |
| `086a4e5` | `feat(REQ-158): invoke manifest actions and add devLaunch` |

## Deferred

- Real panel actions (Wi-Fi connect/pair, audio transport, tray, power) still
  live in their bespoke `component` elements. Only `devLaunch` is
  manifest-addressable today; moving each domain action onto the registry is a
  later slice.
- `devLaunch` runs kitty directly, not through `lib/scopedLauncher.ts`: it is a
  fixed 5-second dev/test probe and the requested argv is the direct kitty
  form. A user-facing Kitty launch remains in `SCOPED_APPS`. Revisit scoping if
  the probe becomes a product surface.
- `--hold` keeps the test window visible after `sleep 5`; the operator closes
  it manually.
- The composition pin `bar: v0.9.2` lives in `dotfiles-v3`'s
  `provisioning/apps.yaml`, outside this repo; it was not edited in this
  worktree per the one-repo instruction.
