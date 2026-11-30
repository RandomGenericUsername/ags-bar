import { execAsync } from "ags/process"
import type { BarWidgetSpec } from "../../kit/widget"
import { iconByStateKey } from "ags-platform/adapters/icon"
import { BAR_ICON_SURFACE } from "../icon-provider"

/**
 * Status-bar power menu launcher, expressed as a widget descriptor.
 *
 * Uses `iconByStateKey` (the `power-menu` group's `bar_mappings.states` table)
 * rather than `iconByVariant`, exercising the state-key resolution path in the
 * kit — the path the battery/network/bluetooth widgets will use.
 */
export const powerMenuWidget: BarWidgetSpec<undefined> = {
  id: "power-menu",
  read: () => undefined,
  class: "power-menu-widget",
  icon: iconByStateKey("power-menu", BAR_ICON_SURFACE, () => "default"),
  primary: () => {
    // Deliberately NOT routed through the scoped launcher: wlogout is a
    // transient logout overlay whose lifetime is the logout action itself, not
    // a long-lived GUI app that should survive an AGS restart.
    execAsync(["wlogout"]).catch(console.error)
  },
}
