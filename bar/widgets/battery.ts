/**
 * Battery bar item (REQ-030).
 *
 * The glyph, tooltip and visibility are DATA; the kit's `IconSlot` renders the
 * button/image/label. This file owns the read model, the state-key address and
 * the two gestures the kit's activation API does not carry (right-click opens
 * the power daemon's GTK frontend).
 */

import { createComputed } from "ags"
import { launchScopedApp } from "../../lib/scopedLauncher"
import { overlays } from "../../kit/overlay"
import { resolveIcon } from "../../lib/icons"
import { manifestSlotIcon, manifestSlotSize } from "../consumer"
import { batteryStateKey } from "../../components/battery/battery-icon"
import {
  formatBatteryStatusLine,
  formatPercentage,
} from "../../components/battery/presentation"
import { activeProfile } from "../../services/power-service"
import { createBatteryReadModel } from "../../domains/battery/astal"
import type { BatteryReading } from "../../domains/battery/read-model"
import type { BarItemBinding } from "../items"

/** Tooltip fallback when the daemon reports no capacity at all. */
const NO_PERCENTAGE = "—"

const batteryIcon = manifestSlotIcon(
  "bar-battery",
  (s: BatteryReading) => batteryStateKey(s.percentage, s.charging),
)

export function createBatteryBinding(pointerX: () => number | null): BarItemBinding {
  const reading = createBatteryReadModel()
  const source = createComputed(() => resolveIcon(batteryIcon, reading()))

  return {
    className: "battery-widget",
    icon: source,
    // The battery glyph is larger than the rest of the bar by design; the
    // manifest slot is where that exception now lives.
    pixelSize: manifestSlotSize("bar-battery"),
    visible: () => reading().isPresent,
    tooltip: () => {
      // Both halves of this line are presentation decisions, made in
      // presentation.ts and only composed here: the percentage through
      // `formatPercentage` (one rounding for the tooltip AND the panel header)
      // and the status line through `formatBatteryStatusLine`. The reading is a
      // 0..1 FRACTION; the helpers take 0..100.
      const s = reading()
      const pct = formatPercentage(s.percentage * 100) ?? NO_PERCENTAGE
      const prof = activeProfile()
      // A null profile means the daemon has not answered yet. Drop the segment
      // rather than print a boot default that looks like a real reading.
      const head = prof === null ? pct : `${pct} — ${prof}`
      const seconds = s.charging ? s.timeToFull : s.timeToEmpty
      return `${head}\n${formatBatteryStatusLine(seconds, s.charging)}`
    },
    // Left click opens the panel through the coordinator (which closes the
    // other overlays first and stores the pointer x for follower anchoring).
    activate: () => overlays.toggle("battery", pointerX()),
    // Right click keeps the daemon's own GTK frontend.
    secondary: () => {
      void launchScopedApp("power-options-gtk")
    },
  }
}
