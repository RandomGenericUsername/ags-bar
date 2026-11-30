import type { BarWidgetSpec } from "../../kit/widget"
import { widgetIconByVariant } from "../layout-table"
import { launchScopedApp } from "../../lib/scopedLauncher"

/** Status-bar Thunderbird launcher, expressed as a widget descriptor. */
export const thunderbirdWidget: BarWidgetSpec<undefined> = {
  id: "thunderbird",
  read: () => undefined,
  class: "thunderbird-widget",
  icon: widgetIconByVariant("thunderbird", () => "thunderbird"),
  tooltip: () => "Mail (Thunderbird)",
  primary: () => {
    void launchScopedApp("thunderbird")
  },
}
