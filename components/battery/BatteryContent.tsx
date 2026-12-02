import Gtk from "gi://Gtk?version=4.0"
import Pango from "gi://Pango?version=1.0"
import Battery from "gi://AstalBattery"
import { createBinding, createComputed, createEffect, For, With } from "ags"
import { iconByStateKey } from "ags-platform/adapters/icon"
import { DesktopNodeView } from "ags-platform/kit/desktop/render"
import { CONSUMER_MANIFEST } from "../../bar/consumer"
import { flattenElements, manifestPanel } from "../../bar/consumer-model"
import {
  Divider,
  FooterRow,
  Hero,
  PanelHeader,
  SectionHeader,
  SegmentedControl,
} from "ags-platform/kit/desktop/panels"
import type { IconSource } from "ags-platform/ports/icon-source"
import { PANEL_ICON_SURFACE } from "../../lib/icon-surfaces"
import { resolveIcon, resolveVariant } from "../../lib/icons"
import { launchScopedApp } from "../../lib/scopedLauncher"
import { applyDesktopIcon } from "ags-platform/kit/desktop/render"
import {
  POWER_MODES,
  UNLISTED_MODE,
  activeProfileOf,
  formatBatteryTime,
  formatPercentage,
  isDeclaredTier,
  modeTooltip,
  powerModeStateKey,
  profilesForMode,
  railMeta,
  resolveMode,
  variantTooltip,
  variantToSelect,
  type IndexedProfile,
  type PowerMode,
} from "./presentation"
import { batteryStateKey } from "./battery-icon"
import {
  activeProfileIndex,
  powerProfiles,
  powerReady,
  setPowerProfile,
} from "../../services/power-service"

/**
 * The battery panel body (REQ-031).
 *
 * The shell is the platform kit's: `PanelHeader` (nav header + reading),
 * `Hero`, `Divider`, `SectionHeader`, `SegmentedControl` (the variant rail) and
 * `FooterRow` are mounted through the kit's one host adapter. The bar keeps
 * only what the kit deliberately does not model (REQ-151 deviation 2): the
 * MODE rail, whose cells are a glyph per declared tier, and the two-line
 * selected-profile meta. Every decision about what to write still comes from
 * `presentation.ts`; everything else is an effect (bindings, icon lookups,
 * click handlers).
 *
 * THE SELECTOR IS TWO-LEVEL. A MODE owns a glyph; a VARIANT is a selectable
 * profile on a tier that mode declares. The selected mode's variants render as
 * the kit's segmented control only when there is more than one.
 */

const device = Battery.get_default()
const percentage = createBinding(device, "percentage")
const charging = createBinding(device, "charging")
const timeToFull = createBinding(device, "timeToFull")
const timeToEmpty = createBinding(device, "timeToEmpty")

/** Fallback word when the daemon reports no capacity at all. */
const NO_PERCENTAGE = "—"

/**
 * The battery panel's manifest labels (REQ-156). The panel id, hero, section
 * header, variant rail and footer titles are authored in `icon-consumer.yaml`;
 * this body reads them rather than repeating a second copy. The live readings
 * and the mode-rail component stay app code.
 */
const batteryPanel = manifestPanel(CONSUMER_MANIFEST, "panel-battery-popup")

function batteryText(elementId: string, fallback: string): string {
  for (const element of flattenElements(batteryPanel.elements)) {
    if (element.id === elementId) {
      const text = (element as { readonly text?: string }).text
      if (text !== undefined) return text
    }
  }
  return fallback
}

const batteryIcon = iconByStateKey(
  "battery",
  PANEL_ICON_SURFACE,
  (s: { percentage: number; charging: boolean }) =>
    batteryStateKey(s.percentage, s.charging),
)
const modeIcon = iconByStateKey("power-mode", PANEL_ICON_SURFACE, (s: PowerMode) =>
  powerModeStateKey(s),
)

function modeIconPath(mode: PowerMode): IconSource | null {
  return resolveIcon(modeIcon, mode)
}

function settingsGlyph(): IconSource | null {
  const path = resolveVariant("settings", PANEL_ICON_SURFACE, "default")
  return path === null ? null : { kind: "file", path }
}

const relevantSeconds = createComputed(() =>
  charging() ? timeToFull() : timeToEmpty(),
)

const timePresentation = createComputed(() =>
  formatBatteryTime(relevantSeconds(), charging()),
)

const headerPercentage = createComputed(
  () => formatPercentage(percentage() * 100) ?? NO_PERCENTAGE,
)

const batteryHeaderIcon = createComputed<IconSource | null>(() =>
  resolveIcon(batteryIcon, {
    percentage: percentage(),
    charging: charging(),
  }),
)

const declaredModes = createComputed(() => POWER_MODES)

const selectedProfile = createComputed(
  () => activeProfileOf(powerProfiles(), activeProfileIndex())?.profile ?? null,
)

const selectedModeName = createComputed(() => {
  const profile = selectedProfile()
  return profile === null ? null : resolveMode(profile.tier).mode
})

const activeVariants = createComputed<IndexedProfile[]>(() => {
  const profile = selectedProfile()
  if (profile === null) return []
  return profilesForMode(resolveMode(profile.tier), powerProfiles())
})

const showVariantControl = createComputed(() => activeVariants().length > 1)

const hasUnlistedTier = createComputed(() =>
  powerProfiles().some((profile) => !isDeclaredTier(profile.tier)),
)

const railMetaName = createComputed(() => railMeta(selectedProfile()).name)
const railMetaLine = createComputed(() => railMeta(selectedProfile()).line)

function openPowerOptionsGtk(): void {
  void launchScopedApp("power-options-gtk")
}

/** One mode cell: the mode's glyph over its label. The whole cell is the target. */
function ModeCell(props: { mode: PowerMode }) {
  const { mode } = props
  const selected = createComputed(() => selectedModeName() === mode.mode)
  return (
    <button
      class={createComputed(() =>
        selected() ? "battery-mode-cell sel" : "battery-mode-cell",
      )}
      sensitive={powerReady}
      tooltipText={createComputed(() => modeTooltip(mode, powerProfiles()))}
      onClicked={() => {
        const name = variantToSelect(mode, powerProfiles(), activeProfileIndex())
        if (name !== null) setPowerProfile(name)
      }}
    >
      <box
        orientation={1}
        spacing={3}
        halign={Gtk.Align.CENTER}
        valign={Gtk.Align.CENTER}
      >
        <image
          class="battery-profile-icon"
          pixel_size={24}
          $={(self) => {
            createEffect(() => {
              applyDesktopIcon(self, modeIconPath(mode))
            })
          }}
        />
        <label class="battery-mode-label" xalign={0.5} label={mode.mode} />
      </box>
    </button>
  )
}

/** The mode rail: the declared modes, plus the Unlisted cell only when needed. */
function ModeRail() {
  return (
    <box
      class="battery-mode-rail"
      orientation={1}
      spacing={8}
      halign={Gtk.Align.CENTER}
    >
      <box orientation={0} spacing={8} halign={Gtk.Align.CENTER}>
        <For each={declaredModes} id={(mode: PowerMode) => mode.mode}>
          {(mode: PowerMode) => <ModeCell mode={mode} />}
        </For>
      </box>
      <box orientation={0} halign={Gtk.Align.CENTER} visible={hasUnlistedTier}>
        <ModeCell mode={UNLISTED_MODE} />
      </box>
    </box>
  )
}

export function BatteryContent(_props: { visible: unknown }) {
  return (
    <box orientation={1}>
      <With value={headerPercentage}>
        {(reading: string) => (
          <DesktopNodeView
            node={PanelHeader({
              id: "panel-battery-popup:header",
              family: "battery",
              title: batteryText("panel-battery-popup-remaining", "Battery"),
              reading,
              icon: batteryHeaderIcon,
            })}
          />
        )}
      </With>

      <With value={timePresentation}>
        {(time: { primary: string; sub: string }) => (
          <DesktopNodeView
            node={Hero({
              id: "panel-battery-popup-remaining",
              variant: "battery",
              primary: time.primary,
              secondary: time.sub,
            })}
          />
        )}
      </With>

      <DesktopNodeView node={Divider({ id: "panel-battery-popup-divider" })} />
      <DesktopNodeView
        node={SectionHeader({
          id: "panel-battery-popup-mode-header",
          title: batteryText("panel-battery-popup-mode-header", "POWER MODE"),
        })}
      />

      <ModeRail />

      <With value={activeVariants}>
        {(entries: IndexedProfile[]) => (
          <DesktopNodeView
            node={SegmentedControl({
              id: "panel-battery-popup-variant",
              variant: "variant",
              label: batteryText("panel-battery-popup-variant", "VARIANT"),
              visible: showVariantControl,
              options: entries.map((entry) => ({
                id: entry.profile.name,
                label: entry.profile.name,
                active: entry.index === activeProfileIndex(),
              })),
              onSelect: (name: string) => setPowerProfile(name),
            })}
          />
        )}
      </With>

      <box class="battery-rail-meta" orientation={1} spacing={1}>
        <label
          class="settings-net-name"
          xalign={0}
          maxWidthChars={26}
          ellipsize={Pango.EllipsizeMode.END}
          label={railMetaName}
        />
        <label
          class="settings-net-sub"
          xalign={0}
          maxWidthChars={30}
          ellipsize={Pango.EllipsizeMode.END}
          label={railMetaLine}
        />
      </box>

      <DesktopNodeView
        node={FooterRow({
          id: "panel-battery-popup-footer",
          title: batteryText("panel-battery-popup-footer", "Power Options"),
          note: "opens power-options-gtk",
          icon: settingsGlyph(),
          onActivate: openPowerOptionsGtk,
        })}
      />
    </box>
  )
}
