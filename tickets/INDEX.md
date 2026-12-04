# Ticket index

> Counting rule: completeness checks cover item files (`tickets/<id>-<slug>/ticket.md`) only.
> `tickets/_template/` (and any `tickets/_fixtures/`) are excluded from INDEX completeness counting.
> Entry format: link — title | `status` | execution links. Epics add `done/total children done`, done-when, and one nested line per child. Bugs add severity. Spikes add timebox state.

## Epics

(none)

## Requirements

- [REQ-001-standalone-bar-extraction/ticket.md](./REQ-001-standalone-bar-extraction/ticket.md) — Extract the bar into the standalone ags-bar repo | `done` | links: worktree none, branch main
- [REQ-002-theme-roles/ticket.md](./REQ-002-theme-roles/ticket.md) — Migrate the bar CSS to semantic tpr roles (Phase B) | `done` | links: worktree `.worktrees/REQ-002/`, branch `ticket/REQ-002-theme-roles`
- [REQ-003-skin-plane-pilot/ticket.md](./REQ-003-skin-plane-pilot/ticket.md) — Pilot the skin plane in the bar at USER priority | `done` | links: worktree `.worktrees/REQ-003/`, branch `ticket/REQ-003-skin-plane-pilot`
- [REQ-004-appearance-migration/ticket.md](./REQ-004-appearance-migration/ticket.md) — Migrate the bar to the v2 Appearance plane | `done` | links: worktree `.worktrees/REQ-004/`, branch `ticket/REQ-004-appearance-migration`
- [REQ-005-sound-panel-design/ticket.md](./REQ-005-sound-panel-design/ticket.md) — Redesign the sound panel as an anchored popover | `in-progress` | links: worktree `.worktrees/REQ-005/`, branch `ticket/REQ-005-sound-panel-design`
- [REQ-006-generations-v3/ticket.md](./REQ-006-generations-v3/ticket.md) — Consume Generations v3 from the current state pointer | `done` | links: worktree `.worktrees/REQ-006/`, branch `ticket/REQ-006-generations-v3`
- [REQ-007-wifi-panel-design/ticket.md](./REQ-007-wifi-panel-design/ticket.md) — Redesign the Wi-Fi panel as an anchored popover | `in-progress` | links: worktree `.worktrees/REQ-007/`, branch `ticket/REQ-007-wifi-panel-design`
- [REQ-008-battery-panel-design/ticket.md](./REQ-008-battery-panel-design/ticket.md) — Redesign the battery panel as an anchored popover | `in-progress` | links: worktree `.worktrees/REQ-008/`, branch `ticket/REQ-008-battery-panel-design`
- [REQ-009-bluetooth-panel-design/ticket.md](./REQ-009-bluetooth-panel-design/ticket.md) — Redesign the Bluetooth panel as an anchored popover | `in-progress` | links: worktree `.worktrees/REQ-009/`, branch `ticket/REQ-009-bluetooth-panel-design`
- [REQ-010-scoped-app-launch/ticket.md](./REQ-010-scoped-app-launch/ticket.md) — Launch long-lived GUI apps in transient systemd scopes | `done` | links: worktree `.worktrees/REQ-010/`, branch `ticket/REQ-010-scoped-app-launch`

## Bugs

- [BUG-001-wrong-icon-surface-call-sites/ticket.md](./BUG-001-wrong-icon-surface-call-sites/ticket.md) — Brightness and media glyphs name the wrong icon surface | `done` | tag: v0.6.39 | worktree: `.worktrees/BUG-001/` | branch: `ticket/BUG-001-wrong-icon-surface-call-sites`

## Ops tasks

- [OPS-001-cutover-state-migration/ticket.md](./OPS-001-cutover-state-migration/ticket.md) — Move wifi-speedtest state and verify install-time artifacts before cutover | `done` | links: worktree `.worktrees/OPS-001/`, branch `ticket/OPS-001-cutover-state-migration`
- [OPS-002-green-colors-pointer-conformance/ticket.md](./OPS-002-green-colors-pointer-conformance/ticket.md) — Green the conformance gate for the committed colors.css pointer | `done` | links: worktree none, branch main
- [OPS-003-dev-pin-parity/ticket.md](./OPS-003-dev-pin-parity/ticket.md) — Bump the local ags-platform pin to v1.0.1 | `done` | links: worktree `.worktrees/OPS-003/`, branch `ticket/OPS-003-dev-pin-parity`
- [OPS-004-dev-pin-parity/ticket.md](./OPS-004-dev-pin-parity/ticket.md) — Bump the local program tuple to ags-platform v1.1.0 / contracts v0.12.0 | `done` | links: worktree `.worktrees/OPS-004/`, branch `ticket/OPS-004-dev-pin-parity`
- [OPS-005-platform-icons-v1.4.1/ticket.md](./OPS-005-platform-icons-v1.4.1/ticket.md) — Bump the platform pin to ags-platform v1.4.1 and refresh the committed icons.json | `done` | tag: v0.6.40 | worktree: `.worktrees/OPS-005/` | branch: `ticket/OPS-005-platform-icons-v1.4.1`

## Spikes

(none)

## Tasks

(none)

## Done (links only, newest last)

(none)
- [REQ-011-sound-panel-qa/ticket.md](./REQ-011-sound-panel-qa/ticket.md) — Sound panel QA: single settings surface, mock header, no Mixer playback, thumbnails, position poll, content height, bare icons | `in-progress` | worktree: .worktrees/REQ-011/ | branch: ticket/REQ-011-sound-panel-qa
- [REQ-012-sound-panel-radius/ticket.md](./REQ-012-sound-panel-radius/ticket.md) — Muted big value + spawned settings/tray outer radius; host-radius verification | `in-progress` | worktree: .worktrees/REQ-012/ | branch: ticket/REQ-012-sound-panel-radius
- [REQ-013-sound-round2/ticket.md](./REQ-013-sound-round2/ticket.md) — Sound panel round 2: input fit, owner icons, strip, tray | `done` | worktree: .worktrees/REQ-013/ | branch: ticket/REQ-013-sound-round2
- [REQ-014-sound-round3/ticket.md](./REQ-014-sound-round3/ticket.md) — Sound round three: footer copy, shared labels, compact switch | `in-progress` | worktree: .worktrees/REQ-014/ | branch: ticket/REQ-014-sound-round3
- [REQ-025-display-clock/ticket.md](./REQ-025-display-clock/ticket.md) — Display-only position clock (no MPRIS poll) | `in-progress` | worktree: .worktrees/REQ-025/ | branch: ticket/REQ-025-display-clock
- [REQ-026-label-caps/ticket.md](./REQ-026-label-caps/ticket.md) — Long-label truncation on the v0.6.32 display-clock candidate | `in-progress` | worktree: .worktrees/REQ-025/ | branch: ticket/REQ-025-display-clock
- [REQ-027-transport-zones/ticket.md](./REQ-027-transport-zones/ticket.md) — Transport row fixed left/center/right zones | `in-progress` | worktree: .worktrees/REQ-027/ | branch: ticket/REQ-027-transport-zones
- [REQ-028-icon-surface-migration/ticket.md](./REQ-028-icon-surface-migration/ticket.md) — Migrate the bar to the surface-aware icon API and the runtime-emitted manifest | `done` | tag: v0.6.38 | worktree: .worktrees/REQ-028/ | branch: ticket/REQ-028-icon-surface-migration
- [REQ-029-bar-layout-descriptor/ticket.md](./REQ-029-bar-layout-descriptor/ticket.md) — Emit the bar layout descriptor for the Icon Workbench | `done` | tag: v0.6.41 | worktree: `.worktrees/REQ-029/` | branch: `ticket/REQ-029-bar-layout-descriptor`
- [REQ-030-desktop-kit-render/ticket.md](./REQ-030-desktop-kit-render/ticket.md) — Render the bar from the shared desktop kit (ags-platform v1.5.0) | `done` | tag: v0.6.42 | worktree: `.worktrees/REQ-030/` | branch: `ticket/REQ-030-desktop-kit-render`
- [REQ-031-desktop-panels-kit/ticket.md](./REQ-031-desktop-panels-kit/ticket.md) — Render the bar's panels from the shared desktop kit and emit them in the descriptor | `done` | tag: v0.6.43 | worktree: `.worktrees/REQ-031/` | branch: `ticket/REQ-031-desktop-panels-kit`
- [REQ-154-icon-consumer-adoption/ticket.md](./REQ-154-icon-consumer-adoption/ticket.md) — Adopt the shared runtime icon provider, derive the bar manifest/consumer declaration, and unify trigger ids | `done` | tag: v0.7.0 | worktree: `.worktrees/REQ-154/` | branch: `ticket/REQ-154-icon-consumer-adoption`
- [REQ-155-consumer-manifest/ticket.md](./REQ-155-consumer-manifest/ticket.md) — Author `icon-consumer.yaml`, derive the registry, bind the bar and emit the descriptor | `done` | tag: v0.8.0 | worktree: `.worktrees/REQ-155/` | branch: `ticket/REQ-155-consumer-manifest`
- [REQ-156-manifest-panel-host/ticket.md](./REQ-156-manifest-panel-host/ticket.md) — Render the bar's panels from the consumer manifest (generic host, derived open flags, new-panel proof) | `done` | tag: v0.9.0 | worktree: `.worktrees/REQ-156/` | branch: `ticket/REQ-156-manifest-panel-host`
- [REQ-157-runtime-consumer-manifest/ticket.md](./REQ-157-runtime-consumer-manifest/ticket.md) — Load the consumer manifest from the runtime projection with a bundled fallback | `done` | tag: v0.9.1 | worktree: `.worktrees/REQ-157/` | branch: `ticket/REQ-157-runtime-consumer-manifest`
- [REQ-158-manifest-actions/ticket.md](./REQ-158-manifest-actions/ticket.md) — Make manifest-declared actions invokable and add the devLaunch test action | `done` | tag: v0.9.2 | worktree: `.worktrees/REQ-158/` | branch: `ticket/REQ-158-manifest-actions`
- [REQ-159-consumer-slot-spot/ticket.md](./REQ-159-consumer-slot-spot/ticket.md) — Group the bar's three runtime Network slots under one manifest spot | `done` | tag: v0.9.3 | worktree: `.worktrees/REQ-159/` | branch: `ticket/REQ-159-consumer-slot-spot`
| [VFX-001](tickets/VFX-001-display-slider-min/ticket.md) | Display slider min 0 (v0.6.44) | done |
