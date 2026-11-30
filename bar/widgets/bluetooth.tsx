import { overlays } from "../../kit/overlay"
import type { DescriptorSpec } from "../../kit/widget"
import { widgetIconByStateKey } from "../layout-table"
import { bluetoothStateKey } from "../../lib/bluetooth-icon"
import { createBluetoothReadModel } from "../../domains/bluetooth/astal"
import type { BluetoothReading } from "../../domains/bluetooth/read-model"
import { bluetoothPopupVisible } from "../../components/bluetooth/state"

/**
 * The status-bar Bluetooth indicator (design §3, the `bluetooth` bar group), as
 * a `DescriptorSpec` (spine AD-8; doc 101 §5): one glyph + a tooltip.
 *
 * The read model is the `domains/bluetooth` adapter (AD-2/AD-3), the glyph is a
 * state-key ref resolved through the one chain (AD-7), and the shared shell owns
 * the button, the tooltip, the anchor record and the click. There is deliberately
 * NO right-click gesture and NO scroll gesture: Bluetooth is discrete, so there
 * is no continuous value to nudge and no secondary action to invent.
 *
 * Two states only, per the owner's artwork: `off` is distinguished from `on` by
 * the slash in the glyph's SHAPE, never by opacity or tint.
 */

interface BluetoothWidgetState extends BluetoothReading {
  /** True while the REQ-009 popover is open — keeps the bar glyph highlighted. */
  open: boolean
}

export function createBluetoothWidget(): DescriptorSpec<BluetoothWidgetState> {
  const reading = createBluetoothReadModel()

  return {
    id: "bluetooth",
    class: "bluetooth-widget",
    // Reading the popover's visibility registers a reactive dependency inside
    // the shell's `createComputed`, so the class updates on open/close.
    read: () => ({ ...reading(), open: bluetoothPopupVisible() }),
    tooltip: () => "Bluetooth",
    icon: widgetIconByStateKey("bluetooth", (s: BluetoothWidgetState) =>
      bluetoothStateKey(s.powered),
    ),
    stateClass: (s) => (s.open ? "bluetooth-open" : null),
    // Mutual exclusion is the coordinator's job: it closes the settings panel
    // and every other surface before opening Bluetooth, so one connectivity
    // surface is up at a time.
    primary: (_s, anchorX) => overlays.toggle("bluetooth", anchorX),
  }
}
