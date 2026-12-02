/**
 * The panel glyph vocabulary (v1.5.0 families, doc 118 §7). PURE.
 *
 * The retired `settings-panel` group is split into real families (`settings`,
 * `wifi`, `wifi-radio`, `wifi-status`, `bluetooth`, `bluetooth-signal`, `info`,
 * `password`, `hyprmod`). The panel components still address a glyph by its
 * historical short name, so this module is the ONE translation from that name
 * to a `(group, variant)` pair on the panel surface.
 *
 * The `badge` variants are named explicitly because these call sites resolve a
 * LITERAL variant (`resolveVariant`) rather than a state key: the platform's
 * `surface_styles` only selects a style for state-key resolution.
 */
export interface PanelGlyph {
  readonly group: string
  readonly variant: string
}

const GLYPHS: Readonly<Record<string, PanelGlyph>> = Object.freeze({
  settings: { group: "settings", variant: "default" },
  "info-caution": { group: "info", variant: "info-caution" },
  wifi: { group: "wifi-radio", variant: "wifi" },
  "wifi-off": { group: "wifi-radio", variant: "wifi-off" },
  bluetooth: { group: "bluetooth", variant: "bluetooth-on-badge" },
  "bluetooth-off": { group: "bluetooth", variant: "bluetooth-off-badge" },
  hyprmod: { group: "hyprmod", variant: "hyprmod" },
  "password-show": { group: "password", variant: "password-show" },
  "password-hide": { group: "password", variant: "password-hide" },
})

/** The `(group, variant)` for a panel glyph's historical short name. */
export function panelGlyph(name: string): PanelGlyph {
  const glyph = GLYPHS[name]
  if (glyph === undefined) throw new Error(`no panel glyph "${name}"`)
  return glyph
}
