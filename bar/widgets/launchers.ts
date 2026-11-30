/**
 * The four icon-only launcher items (REQ-030).
 *
 * They are descriptors with no live reading: a table-declared glyph address,
 * one tooltip and one activation. The kit's `IconSlot` owns the rendered
 * button/image.
 */

import { execAsync } from "ags/process"
import { launchScopedApp } from "../../lib/scopedLauncher"
import { resolveIcon } from "../../lib/icons"
import { widgetIconByVariant } from "../layout-table"
import { setIconCenterX, toggle } from "../../settings-panel/state"
import type { IconRef, IconSource } from "ags-platform/ports/icon-source"
import type { BarItemBinding } from "../items"

/** A launcher's glyph never changes; resolve the table-declared ref once. */
function staticIcon(ref: IconRef<undefined>): () => IconSource | null {
  const source = resolveIcon(ref, undefined)
  return () => source
}

const btopIcon = staticIcon(widgetIconByVariant("btop", () => "btop"))
const thunderbirdIcon = staticIcon(widgetIconByVariant("thunderbird", () => "thunderbird"))
const powerMenuIcon = staticIcon(widgetIconByVariant("power-menu", () => "default"))
const settingsIcon = staticIcon(widgetIconByVariant("settings", () => "default"))

export function createBtopBinding(): BarItemBinding {
  return {
    className: "btop-widget",
    icon: btopIcon,
    tooltip: () => "System monitor (btop)",
    activate: () => {
      void launchScopedApp("system-monitor")
    },
  }
}

export function createThunderbirdBinding(): BarItemBinding {
  return {
    className: "thunderbird-widget",
    icon: thunderbirdIcon,
    tooltip: () => "Mail (Thunderbird)",
    activate: () => {
      void launchScopedApp("thunderbird")
    },
  }
}

export function createPowerMenuBinding(): BarItemBinding {
  return {
    className: "power-menu-widget",
    icon: powerMenuIcon,
    // The old descriptor carried no tooltip; the kit's IconSlot tolerates one,
    // but adding one would change the live bar's hover text. Keep it absent.
    activate: () => {
      // Deliberately NOT routed through the scoped launcher: wlogout is a
      // transient logout overlay whose lifetime is the logout action itself.
      execAsync(["wlogout"]).catch(console.error)
    },
  }
}

export function createSettingsBinding(pointerX: () => number | null): BarItemBinding {
  return {
    className: "settings-widget",
    icon: settingsIcon,
    tooltip: () => "Settings",
    activate: () => {
      // The panel is anchored beneath the icon: record the pointer x, then
      // toggle through the one settings state module.
      const x = pointerX()
      if (x !== null) setIconCenterX(x)
      toggle()
    },
  }
}
