---
id: REQ-156
title: "Render the bar's panels from the consumer manifest (phase 2: generic panel host)"
kind: requirement
status: in-progress
lane: 2 — bounded implementation
links:
  openspec: none
  bmad: none
  design: dotfiles-v3/docs/118-icon-consumer-manifest.md (§4.5)
worktree: .worktrees/REQ-156/
branch: ticket/REQ-156-manifest-panel-host
---

# Render the bar's panels from the consumer manifest

Base: `818b515` (top, `v0.8.0`); tuple `ags-platform v1.9.0` /
`dotfiles-assets v1.5.0` / `contracts v0.12.0`.

## Requirement

Phase 1 (`REQ-155`) authored `icon-consumer.yaml` and moved the bar strip and
descriptor emission onto it. The panels still render from their components. This
ticket adds the generic manifest panel host: a panel declared with standard
elements renders from the manifest, its `trigger {slot, open}` opens it, and a
manifest-only panel needs no code.

## Acceptance

- [ ] A generic host renders a manifest panel with standard elements through
      `ags-platform/kit/desktop/panels`, using the standard element catalog.
- [ ] A manifest-only panel's open flag is derived from the panel id
      (`<panelId>Open`) and managed by the host; existing panels keep their
      registered open flags.
- [ ] A new panel with only standard elements + static (`variant`) slots works
      end-to-end without code: appears in the manifest, renders, its trigger
      slot opens it, and the descriptor emits it.
- [ ] A dynamic (`state`) slot whose function is unregistered fails the
      manifest lint.
- [ ] Bespoke panels (audio transport, Wi-Fi/Bluetooth device lists, tray)
      stay app components declared as `component` elements; their slot ids come
      from the manifest.
- [ ] `bar-layout.json` still emits from the manifest + live values, and the
      regen-equals gate holds for the new-panel fixture.
- [ ] `make gates`, conformance, drift and consumer-check are green; annotated
      `v0.9.0`.

Tag: `v0.9.0` (annotated, after the implementation commit).

## Deferred

- Panel headers/footers remain app chrome (the manifest schema carries body
  elements only).
- The bench UI is out of scope; this ticket makes the bar side of the flow real.
