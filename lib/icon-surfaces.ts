/**
 * The bar's two icon surfaces, as PURE constants.
 *
 * A bare bar glyph floats on the wallpaper (`style.css` gives every bar widget
 * a transparent plate); a glyph inside a panel/popover rides the one glass
 * surface. The constants live in their own module so stock-runner tests can
 * import them without pulling the GLib-binding `lib/icons.ts` (AGENTS §2:
 * no `gi://` in the pure suite).
 *
 * `lib/icons.ts` re-exports both, so app code keeps importing them from there.
 */

import type { IconSurface } from "ags-platform/ports/icon-source"

/** Where a bare bar glyph sits: the wallpaper band. */
export const BAR_ICON_SURFACE: IconSurface = "wallpaper"

/** Where a popover/panel glyph sits: the skin's one glass surface. */
export const PANEL_ICON_SURFACE: IconSurface = "dark-glass"
