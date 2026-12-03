---
id: REQ-157
title: "Load the bar's consumer manifest from the runtime projection with a bundled fallback"
kind: requirement
status: in-progress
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

- [ ] `bar/consumer.ts` calls `loadRuntimeConsumerManifest("bar", bundled)` and
      uses the returned `manifest` everywhere.
- [ ] An invalid runtime projection logs its `issue` once and falls back.
- [ ] A runtime projection naming an unregistered state/value/condition/action
      falls back to the bundled manifest with a warning (`lintConsumerNames`).
- [ ] Startup stays non-fatal; the bar still resolves its slots.
- [ ] Tests cover runtime-preferred, missing, invalid and registry-mismatch.
- [ ] `AGS_PLATFORM_VERSION := v1.9.1` in the Makefile and CI.
- [ ] `make gates` passes; annotated `v0.9.1` tagged, merged and pushed.

## Done-when

`make gates` passes on `ticket/REQ-157-runtime-consumer-manifest`, the branch is
merged fast-forward to `main`, and an annotated patch release is tagged and
pushed.
