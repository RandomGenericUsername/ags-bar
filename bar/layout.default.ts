import type { BarLayout, BarEntry, LayoutProvider } from "../kit/layout.ts"
import { BAR_LAYOUT_TABLE, type BarSection } from "./layout-table.ts"

/**
 * The repo-default bar layout (spine AD-9; doc 101 §4.3).
 *
 * This is the always-non-null floor of the layout chain: with no user override
 * and no runtime `bar.json`, the bar still places every widget (AD-18, "works
 * with nothing").
 *
 * REQ-029: the placement is DERIVED from the single table in
 * `bar/layout-table.ts`. That table is also what the workbench descriptor is
 * emitted from, so the rendered bar and the descriptor cannot become two lists
 * that drift. The order is the composition `Bar.tsx` hardcoded before the
 * migration, preserved exactly:
 *
 *   start  : workspaces
 *   center : clock
 *   end    : media-strip, tray, recording, audio-output, audio-mic, battery,
 *            bluetooth, network, btop, thunderbird, settings, power-menu
 *
 * The now-playing strip (REQ-005) is first in the end cluster so it sits
 * before the tray/microphone/network/volume/battery icons; the SNI tray keeps
 * its own slot and renders real tray icons instead of the mock's two
 * placeholder dots.
 *
 * The recording indicator is placed here rather than inside the tray (its old
 * home), so placement is data (AD-9). The four launchers (btop, thunderbird,
 * settings, power-menu) were already descriptors; they are entries now too.
 *
 * PURE: this module imports only the pure layout vocabulary and the pure
 * table, so the default layout is unit-testable on a stock runner.
 */
function entriesFor(section: BarSection): readonly BarEntry[] {
  return BAR_LAYOUT_TABLE.filter((row) => row.section === section).map((row) => ({ id: row.id }))
}

export const DEFAULT_LAYOUT: BarLayout = {
  sections: {
    start: entriesFor("start"),
    center: entriesFor("center"),
    end: entriesFor("end"),
  },
}

/**
 * The repo-default `LayoutProvider`. `load()` always returns a layout — the
 * AD-9 invariant that makes the bar renderable with no external provider.
 */
export const repoDefaultLayout: LayoutProvider = {
  load: () => DEFAULT_LAYOUT,
}
