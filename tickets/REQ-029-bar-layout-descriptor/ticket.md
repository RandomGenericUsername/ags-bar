---
id: REQ-029
title: "Emit the bar layout descriptor for the Icon Workbench"
kind: requirement
status: done
lane: direct
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-029/
branch: ticket/REQ-029-bar-layout-descriptor
---

# Emit the bar layout descriptor for the Icon Workbench

## Requirement

Apps may not depend on apps. The Icon Workbench therefore cannot import the bar;
the bar declares its REAL layout as DATA and the workbench consumes it.

- ONE layout table is the source of both rendering and the descriptor. The
  default layout (`kit/layout.ts` placement) is derived from that table, so the
  rendered bar and the emitted descriptor cannot drift into two lists.
- At startup the bar writes the descriptor to
  `$XDG_STATE_HOME/ags/bar-layout.json` (mkdir + atomic write). The descriptor is
  versioned (`version: 1`) and carries the CURRENT resolved state:
  - bar entries in real render order, including conditional widgets only when
    actually shown (media strip, tray, recording, audio, mic, battery);
  - current clock text and current icon state keys;
  - the real settings-panel rows (Wi-Fi, Bluetooth, Hyprmod, Display, Sound).

## Acceptance

- [x] `bar/layout-table.ts` is the single table: `DEFAULT_LAYOUT` derives from it.
- [x] `$XDG_STATE_HOME/ags/bar-layout.json` is created atomically at startup and
      refreshed while the bar runs.
- [x] The bar's current look/order/behaviour is unchanged.
- [x] Tests pin the descriptor shape, the single-table derivation, the
      conditional rules, current state keys, and the atomic write.
- [x] `make gates` passes; annotated tag (never moves `v0.6.40`).

## Closeout (2026-11-30)

Tag `v0.6.41`. `make gates` PASS: 245 pure TS tests, 47 validation checks,
14 conformance checks, drift green, bundle 3,698,672 bytes, typecheck 0 errors
in the bar tree.

Files:

- `bar/layout-table.ts` — the one table (`BAR_LAYOUT_TABLE`,
  `PANEL_LAYOUT_TABLE`), versioned descriptor builder, widget icon helpers.
- `bar/layout.default.ts:31-49` — `DEFAULT_LAYOUT` derived section by section.
- `bar/descriptor.ts` — live state collector + GLib atomic writer, started from
  `app.tsx:191`.
- `bar/descriptor-write.ts` — pure mkdir → temp → rename atomic writer.
- `bar/widgets/*` — icon group/surface/size now read from the table.
- `lib/bluetooth-icon.ts` — one Bluetooth state-key vocabulary.
- `tests/ts/bar-layout-descriptor.test.ts`,
  `tests/ts/descriptor-write.test.ts` — the pinned contract.

Descriptor shape deviation from the brief's sample, because the brief also says
"whatever the panel actually shows":

- extra bar kinds `media` / `tray` / `recording` (inert chrome, conditional);
- btop/thunderbird/power-menu are declared as icon slots;
- the panel rows are the REAL SettingsPanel MainView order and groups:
  `Wi-Fi` (`settings-panel`), `Bluetooth` (`settings-panel`), `Hyprmod`
  (`settings-panel`), `Display` (`brightness`), `Sound` (`volume`) — the real
  panel has no battery row;
- battery `iconSize` is the real 36 (the rest are 28).
