/**
 * The bar's layout as the platform's `DesktopBarDescriptor` (REQ-030).
 *
 * ONE table, THREE consumers: `bar/layout-table.ts` is the placement source,
 * `bar/layout.default.ts` renders it, `bar/descriptor.ts` emits the workbench
 * JSON and this module projects the same rows into the shared desktop kit's
 * descriptor. The kit renders it (`renderDesktopBar`) for the duplication proof
 * and for the icon workbench's future consumption; the live bar composes the
 * same kit view functions with accessor props (see `bar/desktop.tsx`).
 *
 * PURE: imports the table and the platform descriptor only (both stock-runner
 * safe), so the mapping is unit-tested without GTK/AGS.
 *
 * Rows the kit does not model (`APP_CONTENT_IDS`: media strip, tray, recording)
 * are deliberately absent. `audio-mic` is present as an ordinary icon slot; the
 * live bar adds its recording dot on top, which is app content, not a second
 * widget implementation.
 */

import type {
  DesktopBarDescriptor,
  DesktopBarItem,
  DesktopPanelRow,
} from "ags-platform/kit/desktop/descriptor"
import {
  APP_CONTENT_IDS,
  BAR_LAYOUT_TABLE,
  PANEL_ICON_SIZE,
  PANEL_LAYOUT_TABLE,
  SETTINGS_PANEL_ID,
  buildPanelInventory,
  panelState,
  type BarLayoutRow,
  type LayoutState,
} from "./layout-table"

/** A 0..1 gain level as the kit slider's 0..100 unit. */
function audioValue(level: number): number {
  return Math.round(Math.max(0, Math.min(1, level)) * 100)
}

function kitItem(row: BarLayoutRow, state: LayoutState): DesktopBarItem | null {
  if (APP_CONTENT_IDS.has(row.id)) return null

  switch (row.kind) {
    case "workspaces":
      return {
        kind: "workspaces",
        id: row.id,
        count: state.workspaces.count,
        active: state.workspaces.active,
      }
    case "clock":
      return {
        kind: "clock",
        id: row.id,
        date: state.date,
        time: row.text?.(state) ?? state.clock,
      }
    case "media":
    case "tray":
    case "recording":
      return null
    case "audio":
      return {
        kind: "audio",
        id: row.id,
        group: row.iconGroup ?? "",
        surface: row.surface ?? "wallpaper",
        stateKey: row.stateKey?.(state) ?? "",
        value: audioValue(state.audio.indicators.output.level),
        muted: state.audio.indicators.output.muted,
      }
    case "panel-opener":
      return {
        kind: "panel-opener",
        id: row.id,
        group: row.iconGroup ?? "",
        surface: row.surface ?? "wallpaper",
        stateKey: row.stateKey?.(state) ?? "",
      }
    case "icon":
      return {
        kind: "icon",
        id: row.id,
        group: row.iconGroup ?? "",
        surface: row.surface ?? "wallpaper",
        stateKey: row.stateKey?.(state) ?? "",
        iconSize: row.iconSize,
      }
  }
}

/** The kit descriptor for the current readings (present rows only). */
export function buildKitDescriptor(state: LayoutState): DesktopBarDescriptor {
  const sections: Record<"start" | "center" | "end", DesktopBarItem[]> = {
    start: [],
    center: [],
    end: [],
  }
  for (const row of BAR_LAYOUT_TABLE) {
    if (row.present !== undefined && !row.present(state)) continue
    const item = kitItem(row, state)
    if (item !== null) sections[row.section].push(item)
  }

  return {
    schemaVersion: 1,
    sections,
    panel: {
      id: SETTINGS_PANEL_ID,
      title: "Connectivity",
      rows: buildPanelRows(state),
    },
    // The full inventory (REQ-031), from the same panel table the bar renders
    // from. The workbench renders each entry inert; the bar renders the same
    // definitions live where the kit models the panel.
    panels: buildPanelInventory(state),
    state: panelState(state),
  }
}

/** The settings-panel rows as the kit's connectivity rows. */
export function buildPanelRows(state: LayoutState): DesktopPanelRow[] {
  return PANEL_LAYOUT_TABLE.map((row) => {
    const subtitle = row.sub(state)
    return {
      kind: "row" as const,
      id: `connectivity-${row.slot}`,
      group: row.group,
      surface: row.surface,
      stateKey: row.stateKey(state),
      title: row.label,
      ...(subtitle === "" ? {} : { subtitle }),
      iconSize: PANEL_ICON_SIZE,
      chevron: true,
    }
  })
}
