/**
 * Bluetooth bar item (REQ-030).
 *
 * The glyph is a two-state state-key address; the kit's `IconSlot` renders it
 * and owns the button/tooltip/anchor shell. This file owns the read model, the
 * `bluetooth-open` highlight and the overlay policy.
 */

import { createComputed } from "ags"
import { overlays } from "../../kit/overlay"
import { resolveIcon } from "../../lib/icons"
import { widgetIconByStateKey } from "../layout-table"
import { bluetoothStateKey } from "../../lib/bluetooth-icon"
import { createBluetoothReadModel } from "../../domains/bluetooth/astal"
import type { BluetoothReading } from "../../domains/bluetooth/read-model"
import { bluetoothPopupVisible } from "../../components/bluetooth/state"
import type { BarItemBinding } from "../items"

const bluetoothIcon = widgetIconByStateKey(
  "bluetooth",
  (s: BluetoothReading) => bluetoothStateKey(s.powered),
)

export function createBluetoothBinding(
  pointerX: () => number | null,
): BarItemBinding {
  const reading = createBluetoothReadModel()
  const source = createComputed(() => resolveIcon(bluetoothIcon, reading()))

  return {
    className: "bluetooth-widget",
    icon: source,
    tooltip: () => "Bluetooth",
    // Reading the popover's visibility inside the kit's computed class
    // subscribes it, so the highlight follows open/close.
    stateClass: () => (bluetoothPopupVisible() ? "bluetooth-open" : null),
    // Mutual exclusion is the coordinator's job.
    activate: () => overlays.toggle("bluetooth", pointerX()),
  }
}
