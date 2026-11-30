/**
 * The bar's live bindings (REQ-030).
 *
 * One factory per bar instance assembles the DATA/IPC half of every table row:
 * live icons, tooltips, visibility and handlers for the kit-rendered rows, plus
 * the three app-content renderers the platform kit does not model. The
 * presentation is the platform kit's (`bar/desktop.tsx`); nothing here draws a
 * bar item.
 *
 * Built per bar because the audio/recording specs close over the composition
 * binding and the monitor, exactly as the retired widget registry did.
 */

import type Gdk from "gi://Gdk?version=4.0"
import type { Accessor } from "ags"
import type { AudioPanelBinding } from "../audio/AudioPopup"
import type { BarBackdrop } from "../lib/bar-backdrop"
import { domainEvents } from "ags-platform/adapters/event-bus"
import type { AnyWidgetSpec, BarContext } from "../kit/widget"
import { clockDate, clockTime } from "./clock"
import {
  WORKSPACE_COUNT,
  activateWorkspace,
  focusedWorkspaceId,
} from "./widgets/workspaces"
import { createTrayWidget } from "./widgets/tray"
import { createRecordingWidget } from "./widgets/recording"
import {
  createAudioMicWidget,
  createAudioOutputBinding,
} from "./widgets/audio"
import { createMediaStripWidget } from "./widgets/media"
import { createBatteryBinding } from "./widgets/battery"
import { createBluetoothBinding } from "./widgets/bluetooth"
import { createNetworkBinding } from "./widgets/network"
import {
  createBtopBinding,
  createPowerMenuBinding,
  createSettingsBinding,
  createThunderbirdBinding,
} from "./widgets/launchers"
import type { BarItemBinding, ClockBinding, WorkspaceBinding } from "./items"

export interface BarBindingDeps {
  readonly audio: AudioPanelBinding
  readonly backdrop: BarBackdrop
  /** The monitor this bar instance is on; the recording slot reports it. */
  readonly monitor: Gdk.Monitor
  /** The pointer x in bar/surface coordinates, recorded by `Bar.tsx`. */
  readonly pointerX: () => number | null
}

export interface BarBindings {
  readonly workspaces: WorkspaceBinding
  readonly clock: ClockBinding
  /** Kit-rendered items, by layout-row id. */
  readonly items: ReadonlyMap<string, BarItemBinding>
  /** App-content renderers (media strip, tray, recording, mic dot), by id. */
  readonly custom: ReadonlyMap<string, AnyWidgetSpec>
  readonly ctx: BarContext
}

/** The injected `BarContext` the rich shapes call. */
export function createBarContext(): BarContext {
  return {
    popup: () => {
      // Surfaces are opened by id via `overlays` today; this seam is unused by
      // the migrated widgets.
    },
    hub: {
      control: (jobId, action) => domainEvents.control(jobId, action),
    },
  }
}

export function createBarBindings(deps: BarBindingDeps): BarBindings {
  const { audio, backdrop, monitor, pointerX } = deps

  const items = new Map<string, BarItemBinding>()
  items.set("audio-output", createAudioOutputBinding(audio, pointerX))
  items.set("battery", createBatteryBinding(pointerX))
  items.set("bluetooth", createBluetoothBinding(pointerX))
  items.set("network", createNetworkBinding(pointerX))
  items.set("btop", createBtopBinding())
  items.set("thunderbird", createThunderbirdBinding())
  items.set("settings", createSettingsBinding(pointerX))
  items.set("power-menu", createPowerMenuBinding())

  const custom = new Map<string, AnyWidgetSpec>()
  custom.set("media-strip", createMediaStripWidget(audio))
  custom.set("tray", createTrayWidget())
  custom.set("recording", createRecordingWidget(monitor))
  custom.set("audio-mic", createAudioMicWidget(audio, backdrop !== "dark"))

  return {
    workspaces: {
      count: WORKSPACE_COUNT,
      active: focusedWorkspaceId,
      activate: activateWorkspace,
    },
    clock: {
      date: clockDate as Accessor<string>,
      time: clockTime as Accessor<string>,
    },
    items,
    custom,
    ctx: createBarContext(),
  }
}
