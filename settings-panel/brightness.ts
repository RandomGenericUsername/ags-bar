import { createEffect, createState, onCleanup } from "ags"
import { execAsync } from "ags/process"
import { interval } from "ags/time"

/**
 * Display brightness (REQ-031).
 *
 * DATA ONLY: the settings surface renders it through the platform kit's
 * `SliderControl`; this module owns the reading, the optimistic write and the
 * visibility-gated poll. It used to live in a bespoke slider widget
 * (`components/sliders/BrightnessSlider.tsx`), which duplicated the kit's
 * level control.
 *
 * No Astal brightness binding is assumed: reads/writes go through the
 * provisioned `brightnessctl`. The value is optimistic on change and refreshed
 * by an interval that only runs while the settings surface is visible.
 */

const [brightness, setBrightness] = createState(0)

export { brightness }

let timer: { cancel: () => void } | null = null

function parseBrightness(out: string): number {
  const parts = out.trim().split(",")
  const percent = parts.find((part) => part.endsWith("%"))
  if (percent) {
    const value = parseInt(percent, 10)
    if (!Number.isNaN(value)) return value
  }
  const current = Number(parts[2])
  const max = Number(parts[4])
  if (current > 0 && max > 0) return Math.round((current / max) * 100)
  return 0
}

export function refreshBrightness(): void {
  execAsync(["brightnessctl", "-m"])
    .then((out) => setBrightness(parseBrightness(out)))
    .catch(() => {
      /* no backlight / permission — leave the last value */
    })
}

export function writeBrightness(value: number): void {
  const next = Math.max(1, Math.min(100, Math.round(value)))
  if (next === Math.round(brightness())) return
  setBrightness(next)
  execAsync(["brightnessctl", "set", `${next}%`]).catch(() => {
    /* swallow; the next refresh reconciles */
  })
}

/** Poll only while the settings surface is on screen. */
export function attachBrightnessPoll(visible: () => boolean): void {
  createEffect(() => {
    const shown = visible()
    if (timer) {
      timer.cancel()
      timer = null
    }
    if (!shown) return
    refreshBrightness()
    timer = interval(2000, refreshBrightness)
  })

  onCleanup(() => {
    if (timer) {
      timer.cancel()
      timer = null
    }
  })
}
