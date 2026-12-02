/**
 * The bar's live item bindings (REQ-030).
 *
 * A binding is the DATA/IPC half of a bar item: the live icon source, the
 * tooltip/label/visibility rules and the handlers. The PRESENTATION half lives
 * in the shared platform kit (`ags-platform/kit/desktop`); `bar/desktop.tsx`
 * feeds these bindings into the kit's view components. Keeping the type here
 * (and the implementations in `bar/widgets/*`) is what stops a widget file from
 * growing its own button/image markup again.
 *
 * PURE TYPES: the only import is the platform's `IconSource` type, so
 * `bar/kit-descriptor.ts` and the desktop-kit proof can be read on a stock
 * runner.
 */

import type { IconSource } from "ags-platform/ports/icon-source"

/** One kit-rendered bar item's live values + app policy. */
export interface BarItemBinding {
  /** Static widget class (e.g. `battery-widget`) the bar CSS addresses. */
  readonly className: string
  /** The live glyph for the manifest slot the row names. */
  readonly icon: () => IconSource | null
  /** The manifest slot's glyph size, when it differs from the kit default. */
  readonly pixelSize?: number
  readonly label?: () => string | null
  readonly tooltip?: () => string
  /** State-derived extra class, evaluated reactively by the kit renderer. */
  readonly stateClass?: () => string | null
  readonly visible?: () => boolean
  /** Primary activation; anchors overlays at the current pointer x. */
  readonly activate?: () => void
  /** Secondary click (right-click), dispatched by the bar's pointer bridge. */
  readonly secondary?: () => void
  /** Wheel over the item (dy < 0 is up), dispatched by the pointer bridge. */
  readonly scroll?: (dy: number) => void
}

/** The workspace indicator's live count/active/activation. */
export interface WorkspaceBinding {
  readonly count: number
  readonly active: () => number
  readonly activate: (workspace: number) => void
}

/** The clock's live two-line text. */
export interface ClockBinding {
  readonly date: () => string
  readonly time: () => string
}
