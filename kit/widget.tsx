import Gtk from "gi://Gtk?version=4.0"
import Gdk from "gi://Gdk?version=4.0"
import { For, createComputed } from "ags"
import type { Accessor } from "ags"
import type * as Shapes from "./shapes"

/**
 * The app's rich/foreign shell (REQ-030).
 *
 * Bar ITEMS are rendered by the shared platform kit
 * (`ags-platform/kit/desktop`) — `bar/desktop.tsx` owns that mapping. This
 * module is what remains here: the interactive shell for content the platform
 * kit cannot model (the now-playing strip, the SNI tray, the capture-process
 * recording slot, the microphone live dot). Those are app content, not
 * presentational bar items, and they still need the shared
 * gestures/anchor/tooltip semantics.
 *
 * There is deliberately no descriptor renderer and no collection renderer left:
 * both were the duplicated presentational implementations the kit replaced.
 */

export type { Shell } from "./shapes"

export type BarContext = Shapes.BarContext<JSX.Element>
export type RichWidgetSpec<S> = Shapes.RichWidgetSpec<S, JSX.Element>
export type ForeignCollectionSpec<I, S> = Shapes.ForeignCollectionSpec<I, S, JSX.Element>

/**
 * Any spec the shell can mount. The descriptor/collection shapes remain part of
 * the pure vocabulary, but the bar no longer renders them: they are the kit's.
 */
export type AnyWidgetSpec =
  | Shapes.RichWidgetSpec<any, JSX.Element>
  | Shapes.ForeignCollectionSpec<any, any, JSX.Element>

/**
 * The one implementation of the shared shell for app content. Every spec builds
 * its class/visible/tooltip and installs its gestures through this, so
 * anchoring, gestures, tooltip, visibility and class handling cannot diverge.
 *
 * The pointer x is recorded by a motion controller (which does NOT claim
 * clicks, so the content's own activation still fires). Re-recorded on every
 * hover, so moving the icon in the bar just works.
 */
function useShell<S>(spec: Shapes.Shell<S>): {
  state: () => S
  classes: Accessor<string>
  visible: Accessor<boolean>
  tooltip: Accessor<string>
  anchor: () => number | null
  setup: (self: Gtk.Widget, includePrimary: boolean) => void
} {
  const state = (): S => spec.read()
  let lastX: number | null = null

  // `class` may combine a STATIC class with a STATE-DERIVED one. gnim's `class`
  // prop accepts an accessor, so the whole string is built reactively — the
  // widget tree stays static and only the property re-evaluates.
  const classes = createComputed(() => {
    const parts = spec.class ? `widget ${spec.class}` : "widget"
    const extra = spec.stateClass ? spec.stateClass(state()) : null
    return extra ? `${parts} ${extra}` : parts
  })
  const visible = createComputed(() => (spec.visible ? spec.visible(state()) : true))
  const tooltip = createComputed(() => (spec.tooltip ? spec.tooltip(state()) : ""))

  const setup = (self: Gtk.Widget, includePrimary: boolean): void => {
    if (spec.primary) {
      const motion = new Gtk.EventControllerMotion()
      motion.connect("motion", () => {
        const event = motion.get_current_event()
        if (!event) return
        // Gdk.Event.get_position() -> [ok, x, y] in gjs.
        const pos = event.get_position() as unknown
        if (Array.isArray(pos) && pos.length >= 3) {
          const x = Number(pos[1])
          if (Number.isFinite(x) && x > 0) lastX = x
        }
      })
      self.add_controller(motion)

      // A box-rooted shape has no `onClicked`; the shell supplies the primary
      // gesture itself so `primary` behaves the same on a button and a box.
      if (includePrimary) {
        const primary = new Gtk.GestureClick({ button: Gdk.BUTTON_PRIMARY })
        primary.connect("released", () => spec.primary?.(state(), lastX))
        self.add_controller(primary)
      }
    }

    if (spec.secondary) {
      const secondary = new Gtk.GestureClick({ button: Gdk.BUTTON_SECONDARY })
      secondary.connect("pressed", () => spec.secondary?.(state()))
      self.add_controller(secondary)
    }

    if (spec.scroll) {
      const scroll = new Gtk.EventControllerScroll()
      scroll.set_flags(Gtk.EventControllerScrollFlags.VERTICAL)
      scroll.connect("scroll", (_c, _dx, dy) => {
        spec.scroll?.(state(), dy)
        return true
      })
      self.add_controller(scroll)
    }
  }

  return { state, classes, visible, tooltip, anchor: () => lastX, setup }
}

/**
 * The rich shape: arbitrary content inside the shared shell. Rendered as a
 * button when the spec has a primary action, else as a box.
 */
export function RichWidget<S>(
  { spec, ctx }: { spec: RichWidgetSpec<S>; ctx: BarContext },
) {
  const shell = useShell(spec)
  const body = spec.content(shell.state(), ctx)

  if (spec.primary) {
    return (
      <button
        class={shell.classes}
        visible={shell.visible}
        tooltipText={shell.tooltip}
        onClicked={() => spec.primary?.(shell.state(), shell.anchor())}
        $={(self) => shell.setup(self, false)}
      >
        {body}
      </button>
    )
  }

  return (
    <box
      class={shell.classes}
      visible={shell.visible}
      tooltipText={shell.tooltip}
      $={(self) => shell.setup(self, true)}
    >
      {body}
    </box>
  )
}

/**
 * The foreign-collection shape: items and item renderer come from an adapter
 * (the tray's SNI items). Identity is the item reference by default (`For`),
 * which is stable for adapter-owned objects.
 */
export function ForeignCollection<I, S>(
  { spec, ctx }: { spec: ForeignCollectionSpec<I, S>; ctx: BarContext },
) {
  const shell = useShell(spec)
  const each = createComputed(() => spec.items(shell.state()))

  return (
    <box
      class={shell.classes}
      visible={shell.visible}
      tooltipText={shell.tooltip}
      spacing={spec.spacing ?? 0}
      $={(self) => shell.setup(self, true)}
    >
      <For each={each}>
        {(item) => spec.render(item, shell.state(), ctx)}
      </For>
    </box>
  )
}

/**
 * The dispatcher for app content. Only the two shapes this repo still mounts
 * are accepted; a descriptor/collection spec would be a table/bindings bug, so
 * it renders nothing rather than inventing a second widget path.
 */
export function BarWidget(
  { spec, ctx }: { spec: AnyWidgetSpec; ctx: BarContext },
) {
  if ("content" in spec) return <RichWidget spec={spec} ctx={ctx} />
  if ("render" in spec) return <ForeignCollection spec={spec} ctx={ctx} />
  return <box visible={false} />
}
