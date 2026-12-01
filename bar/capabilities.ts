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
 * `iconGroup` is the `icons.json` group the widget resolves glyphs from, if
 * any. Glyph-less widgets (workspaces, clock) carry none.
 *
 * `recording` deliberately carries NO `iconGroup` (REQ-154): the bar reserves
 * a slot and asks the capture process to draw the cluster, so the bar itself
 * paints no `capture-tool` glyph. That group is dark-glass-only and belongs to
 * the capture instance, not this consumer.
 */
export interface CapabilityDecl {
  readonly id: string
  readonly params: readonly string[]
  readonly multi: boolean
  readonly iconGroup?: string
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
  { id: "tray", params: [], multi: false, iconGroup: "tray" },
  { id: "media-strip", params: [], multi: false },
  { id: "recording", params: [], multi: false },
  { id: "audio-output", params: [], multi: false, iconGroup: "volume" },
  { id: "audio-mic", params: [], multi: false, iconGroup: "microphone" },
  { id: "battery", params: [], multi: false, iconGroup: "battery" },
  { id: "bluetooth", params: [], multi: false, iconGroup: "bluetooth" },
  { id: "network", params: [], multi: false, iconGroup: "network" },
  { id: "btop", params: [], multi: false, iconGroup: "btop" },
  { id: "thunderbird", params: [], multi: false, iconGroup: "thunderbird" },
  { id: "settings", params: [], multi: false, iconGroup: "settings" },
  { id: "power-menu", params: [], multi: false, iconGroup: "power-menu" },
]
