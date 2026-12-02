/**
 * The bar's renderer, fed by the shared desktop kit (REQ-030).
 *
 * There is NO presentational bar-item implementation in this repo any more.
 * Every kit-modeled row is built with a platform view component
 * (`WorkspaceIndicator`, `Clock`, `IconSlot`, `PanelOpener`) and mounted through
 * the kit's ONE host adapter (`DesktopNodeView`); the live values arrive as
 * accessor props, which the host reads inside its own tracking scope.
 *
 * Why the views, not `renderDesktopBar`: that function takes a JSON descriptor
 * (static values) by design, because the icon workbench must round-trip it
 * through a file. The live bar needs the same components with accessor props
 * and app gestures, so it composes the views directly — the components, markup,
 * classes and metrics are still the kit's. `tests/ts/desktop-kit-usage.test.ts`
 * renders the same table through `renderDesktopBar` and asserts the bar's
 * layout == the table == the descriptor.
 *
 * App content the kit cannot model (media strip, SNI tray, recording slot, the
 * mic's live dot) is mounted through the app's rich/foreign shapes; those
 * renderers own only their content, never the bar-item chrome.
 */

import { With, createComputed } from "ags"
import { DesktopNodeView } from "ags-platform/kit/desktop/render"
import {
  Clock,
  IconSlot,
  PanelOpener,
  WorkspaceIndicator,
} from "ags-platform/kit/desktop/views"
import { BarWidget } from "../kit/widget"
import type { BarEntry } from "../kit/layout"
import type { BarBindings } from "./bindings"
import type { BarItemBinding } from "./items"
import { barItemClass } from "./pointer"
import { barLayoutRow, type BarLayoutRow } from "./layout-table"

/** Render one resolved layout section (ids from `bar/layout.default.ts`). */
export function renderBarSection(
  entries: readonly BarEntry[],
  bindings: BarBindings,
): JSX.Element[] {
  return entries.flatMap((entry) => {
    // A manifest-only trigger slot has no placement row; its binding comes from
    // the manifest itself (REQ-156).
    const manifest = bindings.manifest.get(entry.id)
    if (manifest !== undefined) {
      return [renderManifestItem(entry.id, manifest)]
    }
    const row = barLayoutRow(entry.id)
    const rendered = renderRow(row, bindings)
    return rendered === null ? [] : [rendered]
  })
}

/** One bar item for a manifest-only trigger slot. */
function renderManifestItem(id: string, binding: BarItemBinding): JSX.Element {
  return (
    <DesktopNodeView
      node={IconSlot({
        id,
        source: binding.icon,
        pixelSize: binding.pixelSize,
        label: binding.label,
        tooltip: binding.tooltip,
        stateClass: binding.stateClass,
        visible: binding.visible,
        class: `${binding.className} ${barItemClass(id)}`,
        onActivate: binding.activate,
      })}
    />
  )
}

function renderRow(row: BarLayoutRow, bindings: BarBindings): JSX.Element | null {
  if (row.kind === "workspaces") {
    const active = createComputed(() => bindings.workspaces.active())
    return (
      <With value={active}>
        {(workspace: number) => (
          <DesktopNodeView
            node={WorkspaceIndicator({
              id: row.id,
              count: bindings.workspaces.count,
              active: workspace,
              onActivate: bindings.workspaces.activate,
            })}
          />
        )}
      </With>
    )
  }

  if (row.kind === "clock") {
    const now = createComputed(() => ({
      date: bindings.clock.date(),
      time: bindings.clock.time(),
    }))
    return (
      <With value={now}>
        {(value: { date: string; time: string }) => (
          <DesktopNodeView
            node={Clock({ id: row.id, date: value.date, time: value.time })}
          />
        )}
      </With>
    )
  }

  const content = bindings.custom.get(row.id)
  if (content !== undefined) {
    return <BarWidget spec={content} ctx={bindings.ctx} />
  }

  const binding = bindings.items.get(row.id)
  if (binding === undefined) return null

  if (row.kind === "icon" || row.kind === "audio") {
    return (
      <DesktopNodeView
        node={IconSlot({
          id: row.id,
          source: binding.icon,
          pixelSize: binding.pixelSize,
          label: binding.label,
          tooltip: binding.tooltip,
          stateClass: binding.stateClass,
          visible: binding.visible,
          class: itemClass(binding, row),
          onActivate: binding.activate,
        })}
      />
    )
  }

  if (row.kind === "panel-opener") {
    return (
      <DesktopNodeView
        node={PanelOpener({
          id: row.id,
          source: binding.icon,
          tooltip: binding.tooltip?.(),
          visible: binding.visible,
          onActivate: binding.activate,
        })}
      />
    )
  }

  // media / tray / recording resolve through `bindings.custom` above; a missing
  // renderer means a table/binding drift, never a crash.
  return null
}

function itemClass(binding: BarItemBinding, row: BarLayoutRow): string {
  return `${binding.className} ${barItemClass(row.id)}`
}
