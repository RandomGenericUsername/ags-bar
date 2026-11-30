/**
 * The bar's pointer → item bridge (REQ-030).
 *
 * The kit's component API models ONE activation (`onActivate`). The bar also
 * has right-click and wheel gestures (pavucontrol on the audio glyph, the power
 * daemon's GTK frontend on battery, `wifi-tui` on network, volume scroll). Those
 * are app policy, so the bar tags every kit item's root widget with
 * `bar-item-<row id>` and dispatches the extra gestures by hit-testing that
 * class. The tag/detect half is PURE and unit-tested; the GTK `pick` walk lives
 * in `bar/Bar.tsx`.
 */

/** The CSS-class prefix that carries a bar row id on a kit-rendered widget. */
export const BAR_ITEM_CLASS_PREFIX = "bar-item-"

/** The widget class token for one row. */
export function barItemClass(id: string): string {
  return `${BAR_ITEM_CLASS_PREFIX}${id}`
}

/** The row id encoded in a widget's classes, or null for non-bar-item widgets. */
export function barItemIdFromClasses(classes: readonly string[]): string | null {
  for (const name of classes) {
    if (name.startsWith(BAR_ITEM_CLASS_PREFIX)) {
      const id = name.slice(BAR_ITEM_CLASS_PREFIX.length)
      if (id.length > 0) return id
    }
  }
  return null
}
