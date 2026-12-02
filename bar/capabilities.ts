/**
 * The bar capabilities, as PURE DATA (REQ-154).
 *
 * Split out of `bar/bar-manifest.ts` so the manifest generator can read the
 * capability declarations without importing the generated icon table (which
 * does not exist yet on the first generation). No `gi://`, no `ags`.
 */

/**
 * One bar capability: a layout-entry id the registry can render (AD-8).
 *
 * `params` is the CLOSED set of layout-entry param names the capability
 * accepts. A `BarEntry` naming any other param is `unknown-param`. No widget
 * takes params today, so every entry is empty — the empty list IS the
 * declaration, not an omission, and the validator rejects any param outright.
 *
 * `multi` allows the id to appear more than once in a layout. Every
 * capability is single-instance today (the repo default names each widget
 * exactly once), so a repeated id is `duplicate-widget`.
 *
 * A capability does NOT carry its icon address (REQ-155): the manifest's slots
 * are the only place an icon is bound. `recording` deliberately has no slot at
 * all — the bar reserves the space and asks the capture process to draw the
 * cluster, so the bar itself paints no `capture-tool` glyph.
 */
export interface CapabilityDecl {
  readonly id: string
  readonly params: readonly string[]
  readonly multi: boolean
}

/**
 * The bar's declared capabilities, in registry order (`bar/bindings.ts`).
 * The ids here and the registry keys must agree — the validator enforces
 * layout ids against THIS list, so a widget added to the registry without a
 * declaration here fails install rather than rendering.
 */
export const CAPABILITIES: readonly CapabilityDecl[] = [
  { id: "workspaces", params: [], multi: false },
  { id: "clock", params: [], multi: false },
  { id: "tray", params: [], multi: false },
  { id: "media-strip", params: [], multi: false },
  { id: "recording", params: [], multi: false },
  { id: "audio-output", params: [], multi: false },
  { id: "audio-mic", params: [], multi: false },
  { id: "battery", params: [], multi: false },
  { id: "bluetooth", params: [], multi: false },
  { id: "network", params: [], multi: false },
  { id: "btop", params: [], multi: false },
  { id: "thunderbird", params: [], multi: false },
  { id: "settings", params: [], multi: false },
  { id: "power-menu", params: [], multi: false },
]
