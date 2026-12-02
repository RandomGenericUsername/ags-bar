/**
 * The Wi-Fi signal-strength vocabulary for the v1.5.0 corpus (doc 118 §7).
 *
 * `wifi` is ONE family with `bare`/`badge` styles and the four states
 * `full`/`high`/`medium`/`low`; `surface_styles` picks the drawing
 * (`wallpaper → bare`, `dark-glass → badge`). The threshold table lives here so
 * the bar glyph, the settings tile and every popup row agree: the old bar
 * `>= 80` full and the panel `>= 75` full are ONE ladder now.
 *
 * PURE: no GTK, no AGS, no I/O.
 */
import type { IconSurface } from "ags-platform/ports/icon-source"

/** The four `wifi` group states, strongest first. */
export type WifiSignalLevel = "full" | "high" | "medium" | "low"

/** The signal-strength ladder (upper-exclusive, strongest first). */
export function wifiSignalLevel(strength: number): WifiSignalLevel {
  if (strength >= 75) return "full"
  if (strength >= 50) return "high"
  if (strength >= 25) return "medium"
  return "low"
}

/**
 * The `wifi` `bar_mappings` state key for a strength reading.
 *
 * The platform chain maps this key to the default-style row and then lets the
 * surface pick `surface_styles[surface]` — safe for a manifest `state` binding
 * (bar on wallpaper, badge in a panel).
 */
export function wifiSignalStateKey(strength: number): string {
  return wifiSignalLevel(strength)
}

/**
 * The DIRECT variant name for a strength reading on a surface, for call sites
 * that resolve a literal variant (`resolveVariant`) rather than a state key.
 *
 * The badge style owns `*-badge` rows; the bare style is the un-suffixed row.
 */
export function wifiSignalVariant(strength: number, surface: IconSurface): string {
  const level = wifiSignalLevel(strength)
  return surface === "dark-glass" ? `${level}-badge` : level
}

/**
 * The `wifi-radio` state key (the panel's on/off round glyph). The group is
 * badge-only and dark-glass-only, so it is a direct variant lookup in practice.
 */
export function wifiRadioStateKey(enabled: boolean): string {
  return enabled ? "wifi" : "wifi-off"
}
