---
id: BUG-001
title: "Brightness and media glyphs name the wrong icon surface at two call sites"
kind: bug
status: done
lane: direct
severity: medium
links:
  openspec: none
  bmad: none
worktree: .worktrees/BUG-001/
branch: ticket/BUG-001-wrong-icon-surface-call-sites
repro: "rg -n 'resolveVariant\\(\"brightness\"' components/sliders/BrightnessSlider.tsx; rg -n 'icon\\(\"media-' audio/ui/controls.tsx"
observed: "BrightnessSlider passes BAR_ICON_SURFACE (wallpaper) for a glyph painted on the dark-glass settings panel; TransportRow's media-controls/media-transport/media-transport-panel glyphs fall back to the icon() default PANEL_ICON_SURFACE (dark-glass) while the bar media strip paints on the wallpaper band."
expected: "The brightness glyph resolves on dark-glass (its real container: .settings-surface, alpha(@surface, .94)); the media strip's transport glyphs resolve on wallpaper, while the panel and tray rows stay on dark-glass."
---

# Brightness and media glyphs name the wrong icon surface

REQ-028 (v0.6.38) migrated every call site to the surface-aware API and
recorded the corpus gap it could not fix: `brightness` and the three media
groups published only their default drawing, so two call sites declared the
group's surface instead of their own container's. `dotfiles-assets v1.2.0`
(REQ-151, `b1c40e9`) now declares both surfaces for those groups:

| Group | `surface` (default) | `serves` |
| --- | --- | --- |
| `brightness` | `wallpaper` | `[wallpaper, dark-glass]` |
| `media-controls` | `dark-glass` | `[wallpaper, dark-glass]` |
| `media-transport` | `dark-glass` | `[wallpaper, dark-glass]` |
| `media-transport-panel` | `dark-glass` | `[wallpaper, dark-glass]` |

So each call site can now declare the surface it actually paints on.

## Repro

```sh
rg -n 'resolveVariant\("brightness"' components/sliders/BrightnessSlider.tsx
rg -n 'icon\("media-' audio/ui/controls.tsx
```

## Observed

- `components/sliders/BrightnessSlider.tsx:82` resolves
  `resolveVariant("brightness", BAR_ICON_SURFACE, "default")`. The slider is
  mounted only by `settings-panel/controls/brightness.tsx:13`, inside
  `.settings-surface` — `background-color: alpha(@surface, 0.94)`, the dark
  glass surface (`style.css:170`). Wrong surface: the panel asks for
  `brightness@wallpaper.svg`, i.e. the `on_backdrop` ink drawing.
- `audio/ui/controls.tsx` `icon()` defaults to `PANEL_ICON_SURFACE`
  (`dark-glass`), and `TransportRow`'s media glyphs call it without a surface
  (`media-controls` shuffle/repeat, `media-transport` previous/next,
  `media-transport-panel` play/pause). `bar/widgets/media.tsx:119` renders that
  row in the bar strip (`surface="strip"`), which sits on the wallpaper. Wrong
  surface: the strip asks for `media-*@dark-glass.svg`.

Ink evidence: `project_document` (`dotfiles-runtime`,
`src/runtime/domain/icon_corpus.py:290`) bakes `SURFACE_INK[surface]` into the
artifact (`wallpaper` -> `on_backdrop`, `dark-glass` -> `on_surface`). On the
current composed palette both roles are `#e3e2e9`
(`$XDG_STATE_HOME/dotfiles/current/colors.gtk.css:11,60`), so the mismatch does
not blank the glyph here; on any skin whose backdrop and surface inks differ it
bakes the other surface's ink — the dead-widget class. It is also a hard blank
against the platform fallback manifest, which (pinned `ags-platform v1.4.0`)
still serves these groups on one surface only.

Runtime projection of `dotfiles-assets v1.2.0` (`IconCorpus.claimed_artifacts`,
23 groups, 168 artifacts):

```text
brightness            wallpaper 1 ['brightness@wallpaper.svg']          dark-glass 1 ['brightness@dark-glass.svg']
media-controls        wallpaper 5 [...]@wallpaper.svg                    dark-glass 5 [...]@dark-glass.svg
media-transport       wallpaper 4 [...]@wallpaper.svg                    dark-glass 4 [...]@dark-glass.svg
media-transport-panel wallpaper 2 [...]@wallpaper.svg                    dark-glass 2 [...]@dark-glass.svg
```

## Expected

- The brightness slider's leading glyph declares `dark-glass`.
- `TransportRow` resolves its media glyphs on the surface its container paints
  on: `wallpaper` for the bar strip, `dark-glass` for the panel page and the
  tray dropdown (both `.audio-settings` / `.tray-surface`, skin-painted
  `surface.panel`).
- The surface is threaded from the container (`TransportSurface`), not
  hardcoded once in the shared helper.

## Acceptance

- [x] `BrightnessSlider` resolves `brightness` on `PANEL_ICON_SURFACE`.
- [x] `TransportRow` derives its icon surface from the container
      (`transportIconSurface(surface)`): strip -> `wallpaper`, panel/tray ->
      `dark-glass`; all four media glyph groups pass it explicitly.
- [x] Unit test pins the container -> surface map (total over `TransportSurface`).
- [x] Source gate pins both call sites (no regression to the wrong surface).
- [x] Manifest test: the call-site surfaces resolve on a corpus that serves both
      surfaces (synthetic projection mirroring `dotfiles-assets v1.2.0`).
- [x] `make gates` green; annotated tag `v0.6.39`; `v0.6.38` never moved.

## Fix notes

| Site | Before | After |
| --- | --- | --- |
| `components/sliders/BrightnessSlider.tsx` (slider leading glyph) | `resolveVariant("brightness", BAR_ICON_SURFACE, …)` -> `wallpaper` | `resolveVariant("brightness", PANEL_ICON_SURFACE, …)` -> `dark-glass` |
| `audio/ui/controls.tsx` `TransportRow` (media glyphs) | `icon(group, variant)` -> helper default `dark-glass` | `icon(group, variant, glyphSurface)` where `glyphSurface = transportIconSurface(surface)` |

The surface is threaded, not hardcoded: `audio/presentation/transport-zones.ts`
exports `TRANSPORT_ICON_SURFACE` / `transportIconSurface(surface)` next to the
slot geometry, so the container (`TransportSurface`) is the only input and a
caller cannot pair a container with the wrong surface. `AudioPopup` (`panel`)
and `TrayPopup` (`tray`) keep `dark-glass`; `bar/widgets/media.tsx` (`strip`)
gets `wallpaper` without any change at its call site.

`app-icons` (the strip's fallback artwork glyph) is unaffected: it is a
single-surface multicolor group with no ink mapping and no surface-suffixed
artifact name, so its `dark-glass` declaration neither blanks nor tints on the
strip.

## Gates

`make gates` in `.worktrees/BUG-001/` (platform `v1.4.0`, contracts `v0.12.0`),
exit 0:

| Gate | Evidence |
| --- | --- |
| `make test` (pure ts) | 230 tests, 230 pass |
| `make test` (validation) | 47 tests, 47 pass |
| `make test` (symbol check) | `SYMBOL CHECK OK` |
| `make test` (test tsc) | 0 type errors in the pure-module test program |
| `make conformance` | 14 tests, 14 pass |
| `make drift` | `all checks passed` |
| `make bundle` | `build/ags-bar.js` 3,617,444 bytes |
| `make typecheck` | 0 errors in the ags-bar tree (29 tolerated third-party, 0 platform) |

Bundle evidence (decoded payload): `TRANSPORT_ICON_SURFACE = Object.freeze({
panel: "dark-glass", tray: "dark-glass", strip: "wallpaper" })`,
`transportIconSurface` present, `glyphSurface` at 6 sites (declaration + five
glyph calls), and the slider reads
`resolveVariant("brightness", PANEL_ICON_SURFACE, "default")`.

Corpus evidence: `dotfiles-runtime`'s `IconCorpus` over `dotfiles-assets
v1.2.0` publishes 168 per-surface artifacts, including
`brightness@dark-glass.svg` and `media-{controls,transport,transport-panel}-*@wallpaper.svg`.
The committed `icons.json` is still the `ags-platform v1.4.0` artifact
(unchanged here, AD-37); the platform bundle needs a re-render from the v1.2.0
corpus before the pre-converge fallback serves the new surfaces. Reported, not
patched (composition/platform pin).

