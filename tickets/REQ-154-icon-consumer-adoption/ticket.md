---
id: REQ-154
title: "Adopt the shared runtime icon provider, derive the bar manifest/consumer declaration, and unify trigger ids"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
worktree: .worktrees/REQ-154/
branch: ticket/REQ-154-icon-consumer-adoption
---

# Adopt the shared runtime icon provider, derive the bar manifest/consumer declaration, and unify trigger ids

Base: `1ee8581` (main, `v0.6.44`); platform tuple `v1.8.1`.

## Requirement

`ags-bar` still duplicates the live-manifest reader ported into
`ags-platform v1.8.0`, carries a hand-maintained `ICON_GROUPS` list, emits a
phantom `media` group from two panel rows, and hands consumers a trigger id /
slot id mismatch. This ticket adopts the shared provider, fixes the verified
source defects, unifies the id seam at the source, and makes the bar's icon
usage derivable and checked.

1. `lib/icons.ts` becomes a thin binding over
   `ags-platform/adapters/icon-runtime`; `bar/icon-provider.ts` and its tests
   are deleted (tests repoint to the platform port). `AGS_PLATFORM_VERSION`
   becomes `v1.8.1`.
2. Source defects: replace the phantom `group: "media"` rows with the real
   media slots (`media-transport`, `media-transport-panel`, `media-controls`,
   `app-icons`); fix the `app-icons` fallback to `generic`; keep the dead
   `settings-panel` `signal-*` variants out of the bar's manifest input; drop
   the false `capture-tool` bar capability icon group (the recording widget
   draws nothing and the group is dark-glass only).
3. `PANEL_TABLE.trigger.nodeId` names the emitted slot ids
   (`bar-settings`, `bar-network`, `bar-bluetooth`, `bar-battery`, `bar-audio`,
   `bar-media`); no runtime path depends on the old layout ids.
4. `bar/bar-manifest.ts` derives its icon groups and state vocabulary from the
   layout/panel tables + the bundled `icons.json`, through a generated file
   with a `--check` gate. The validator gains a real missing-group failure.
5. A generated `icon-consumers.yaml` (`version: 1`, `id: bar`) declares the
   bar/panel categories from the same walk, gated by regeneration.
6. Descriptor completeness: the mechanically-safe gaps (media internals,
   power-mode, workspace/clock values, panel visibility, settings sub-page
   `activeView`) are filled; the rest are reported.

## Acceptance

- [ ] `make test`, `make typecheck`, and the generator `--check` are green.
- [ ] `bar/icon-provider.ts` is gone; every test imports the platform port.
- [ ] Trigger ids are the emitted slot ids; the six before/after pairs are
      reported and no runtime path uses the old ids.
- [ ] `bar/bar-manifest.generated.ts` and `icon-consumers.yaml` regenerate
      without diff; `readIconConsumerDeclaration` accepts the declaration.
- [ ] Annotated `v0.7.0`, merged/pushed; composition pin reported, not edited.

## Out of scope

The corpus (`dotfiles-assets`), `ags-icme`'s copied alias table, and every
composition pin. Reported, not edited.
