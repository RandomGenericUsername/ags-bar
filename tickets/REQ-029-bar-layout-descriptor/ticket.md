---
id: REQ-029
title: "Emit the bar layout descriptor for the Icon Workbench"
kind: requirement
status: in-progress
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

- [ ] `bar/layout-table.ts` is the single table: `DEFAULT_LAYOUT` derives from it.
- [ ] `$XDG_STATE_HOME/ags/bar-layout.json` is created atomically at startup and
      refreshed while the bar runs.
- [ ] The bar's current look/order/behaviour is unchanged.
- [ ] Tests pin the descriptor shape, the single-table derivation, the
      conditional rules, current state keys, and the atomic write.
- [ ] `make gates` passes; annotated tag (never moves `v0.6.40`).
