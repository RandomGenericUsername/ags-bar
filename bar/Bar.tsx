import { Astal, Gtk, Gdk } from "ags/gtk4"
import { resolveLayout } from "../kit/layout"
import { repoDefaultLayout } from "./layout.default"
import { BAR_MANIFEST } from "./bar-manifest"
import { sanitizeLayout } from "./validate"
import { createBarBindings } from "./bindings"
import { renderBarSection } from "./desktop"
import { barItemIdFromClasses } from "./pointer"
import { readBarBackdrop } from "../lib/bar-backdrop"
import type { AudioPanelBinding } from "../audio/AudioPopup"
import type { BarStateSource } from "./descriptor"
import { CONSUMER_MANIFEST } from "./consumer"
import { manifestOnlyTriggerSlots } from "./manifest-panels"

/**
 * The bar.
 *
 * Composition is DATA (spine AD-9): the layout is resolved through the
 * user › runtime › repo-default chain (only the repo default exists today, and
 * it is always non-null), and each section's ids are rendered by
 * `bar/desktop.tsx` from the one table (`bar/layout-table.ts`).
 *
 * PRESENTATION IS THE PLATFORM KIT (REQ-030): every kit-modeled item is a
 * `ags-platform/kit/desktop` view component mounted through `DesktopNodeView`;
 * only the three app-content rows (media/tray/recording) and the mic dot keep
 * app renderers. This file owns the window/centerbox chrome, the layout chain
 * and the pointer bridge for the gestures the kit's activation API does not
 * carry (right-click / wheel).
 */
export default function Bar(
  gdkmonitor: Gdk.Monitor,
  audio: AudioPanelBinding,
  state: BarStateSource,
) {
  const { TOP, LEFT, RIGHT } = Astal.WindowAnchor
  const backdrop = readBarBackdrop(gdkmonitor.get_connector())

  const { layout, warnings } = sanitizeLayout(
    resolveLayout([], repoDefaultLayout),
    BAR_MANIFEST.capabilities,
  )
  for (const warning of warnings) console.warn(`[bar] layout: ${warning}`)

  // Surface coordinates == monitor coordinates (the bar spans the monitor), the
  // same anchor the old per-widget motion controllers recorded.
  let pointerX: number | null = null
  let pointerY: number | null = null
  const bindings = createBarBindings({
    audio,
    backdrop,
    monitor: gdkmonitor,
    pointerX: () => pointerX,
    state: () => state.read(),
  })

  // Manifest-only trigger slots are appended to the end cluster. They have no
  // placement row, so a new standard panel's trigger slot appears here without
  // touching the table (REQ-156).
  const manifestEntries = manifestOnlyTriggerSlots(CONSUMER_MANIFEST).map(
    (slot) => ({ id: slot.id }),
  )
  const section = (name: "start" | "center" | "end") =>
    renderBarSection(
      [
        ...(layout.sections[name] ?? []),
        ...(name === "end" ? manifestEntries : []),
      ],
      bindings,
    )

  /**
   * The gestures the kit's typed handler API does not model. The kit renders
   * one activation per item; right-click and wheel are app policy, dispatched
   * by hit-testing the `bar-item-<id>` class the adapter tags on each item.
   */
  const attachPointerBridge = (self: Gtk.Widget): void => {
    const motion = new Gtk.EventControllerMotion()
    motion.connect("motion", (_controller, x, y) => {
      pointerX = x
      pointerY = y
    })
    self.add_controller(motion)

    const secondary = new Gtk.GestureClick({ button: Gdk.BUTTON_SECONDARY })
    secondary.connect("pressed", (_gesture, _n, x, y) => {
      const id = itemIdAt(self, x, y)
      if (id !== null) bindings.items.get(id)?.secondary?.()
    })
    self.add_controller(secondary)

    const scroll = new Gtk.EventControllerScroll()
    scroll.set_flags(Gtk.EventControllerScrollFlags.VERTICAL)
    scroll.connect("scroll", (controller, _dx, dy) => {
      // Prefer the event's own position; the motion fallback covers a wheel
      // delivered without a preceding motion event.
      let x = pointerX
      let y = pointerY
      const event = controller.get_current_event()
      if (event !== null) {
        const [ok, eventX, eventY] = event.get_position()
        if (ok) {
          x = eventX
          y = eventY
        }
      }
      if (x === null || y === null) return false
      const id = itemIdAt(self, x, y)
      const handler = id === null ? undefined : bindings.items.get(id)?.scroll
      if (handler === undefined) return false
      handler(dy)
      return true
    })
    self.add_controller(scroll)
  }

  return (
    <window
      visible
      name="bar"
      class="bar"
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.EXCLUSIVE}
      anchor={TOP | LEFT | RIGHT}
      $={(self) => attachPointerBridge(self)}
    >
      <centerbox cssName="centerbox">
        <box $type="start">{section("start")}</box>
        <box $type="center">{section("center")}</box>
        <box $type="end" spacing={8}>{section("end")}</box>
      </centerbox>
    </window>
  )
}

/** Walk up from the widget under `(x, y)` to the nearest tagged bar item. */
function itemIdAt(root: Gtk.Widget, x: number, y: number): string | null {
  let widget = root.pick(x, y, Gtk.PickFlags.DEFAULT)
  while (widget !== null && widget !== root) {
    const id = barItemIdFromClasses(widget.get_css_classes())
    if (id !== null) return id
    widget = widget.get_parent()
  }
  return null
}
