/**
 * The clock's live text (REQ-030).
 *
 * The clock is two labels placed by the kit's `Clock` component; this module is
 * only the data: one GLib second-tick shared by every bar instance, plus the
 * pure formatters the layout descriptor also reads. No JSX, no widget markup.
 */

import GLib from "gi://GLib?version=2.0"
import { createState, type Accessor } from "ags"

/** The current wall-clock time text (`%H:%M`). */
export function formatClockTime(): string {
  const now = GLib.DateTime.new_now_local()
  return now.format("%H:%M") ?? ""
}

/** The current date text (`%Y-%m-%d`). */
export function formatDate(): string {
  const now = GLib.DateTime.new_now_local()
  return now.format("%Y-%m-%d") ?? ""
}

const [time, setTime] = createState(formatClockTime())
const [date, setDate] = createState(formatDate())

GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
  setTime(formatClockTime())
  setDate(formatDate())
  return true
})

/** Live time text, read by the kit `Clock`. */
export const clockTime: Accessor<string> = time
/** Live date text, read by the kit `Clock`. */
export const clockDate: Accessor<string> = date
