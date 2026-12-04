---
id: REQ-158
title: "Make manifest-declared actions invokable and add the devLaunch test action"
kind: requirement
status: in-progress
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

The manifest panel host renders standard elements from `icon-consumer.yaml`, but
an element's `action` name was still a declaration only: `ACTION_FNS` was empty
and the host threw on an unknown name. This ticket makes a manifest-only panel's
`action` invokable through the ONE registry (`bar/consumer-registry.ts` →
`consumer-registry.json` `actions`), and registers a safe `devLaunch` test
action so a panel created only in the manifest can be exercised end-to-end.

The action is a NAME looked up in the app registry. The manifest never carries a
command, path or argv; the activation context only carries the element's id and
literal `text`. Bespoke app components keep their existing id-based handlers.

## Acceptance

- [ ] A manifest-only panel element with `action: <name>` invokes the
      registered handler on activation, with the element id/text.
- [ ] A missing handler is a build/test failure (the existing registry lint)
      and, at runtime, a no-op with one warning — never a thrown error.
- [ ] `devLaunch` is registered, documented as dev/test, and runs the fixed
      `/usr/bin/kitty --hold -e sh -c 'printf "%s\n" "$1"; sleep 5' sh <text>`
      argv with the element `text` (fallback: element id) as ONE argument.
- [ ] No shell interpolation of manifest text and no arbitrary command: the
      script is a constant, the text is `$1`, and kitty is a fixed path.
- [ ] A missing kitty binary fails quietly with one warning.
- [ ] `consumer-registry.json` carries `"devLaunch"`; `make consumer-check`
      stays current.
- [ ] Tests cover: manifest-only button invokes the handler; a missing handler
      no-ops with one warning; the registry carries the action; the argv is the
      exact safe form.
- [ ] `make gates` passes; annotated `v0.9.2` tagged, merged and pushed.

## Done-when

`make gates` passes on `ticket/REQ-158-manifest-actions`, the branch is merged
fast-forward to `main`, and an annotated patch release is tagged and pushed.

## Evidence

Evidence: MISSING — filled after the gates and tag.

## Deviations

Evidence: MISSING.
