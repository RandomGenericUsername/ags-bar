/**
 * Audio bar items (REQ-030).
 *
 * Output: a kit `IconSlot` (table-declared `volume` state key) plus the app
 * policy the kit cannot know — left click opens the sound panel, right click
 * launches pavucontrol, wheel nudges the preferred output level.
 *
 * Microphone: still app content *inside* a rich shell, because the green live
 * dot is a badge the descriptor vocabulary cannot express (the kit models a
 * plain icon slot). Its glyph is drawn with the kit's host adapter
 * (`applyDesktopIcon`), so icon drawing has one implementation.
 */

import { Gtk } from "ags/gtk4"
import { createComputed, createEffect } from "ags"
import { applyDesktopIcon } from "ags-platform/kit/desktop/render"
import { resolveIcon } from "../../lib/icons"
import { launchScopedApp } from "../../lib/scopedLauncher"
import { overlays } from "../../kit/overlay"
import type { RichWidgetSpec } from "../../kit/widget"
import { widgetIconByStateKey, widgetIconSize } from "../layout-table"
import {
  projectBarIndicators,
  volumeStateKey,
  microphoneStateKey,
  type BarIndicatorState,
} from "../../audio/presentation/bar-indicators"
import { clampVolume } from "../../audio/presentation/levels"
import type { AudioPanelBinding } from "../../audio/AudioPopup"
import type { BarItemBinding } from "../items"
import type { IconSource } from "ags-platform/ports/icon-source"

const outputIcon = widgetIconByStateKey("audio-output", (s: BarIndicatorState) =>
  volumeStateKey(s.output.muted, s.output.level),
)
const micIcon = widgetIconByStateKey("audio-mic", (s: BarIndicatorState) =>
  microphoneStateKey(s.mic.variant),
)

/** The output glyph + gestures, fed to the kit's `IconSlot`. */
export function createAudioOutputBinding(
  binding: AudioPanelBinding,
  pointerX: () => number | null,
): BarItemBinding {
  const indicators = createComputed(() => projectBarIndicators(binding.model()))
  const source = createComputed<IconSource | null>(() => resolveIcon(outputIcon, indicators()))

  return {
    className: "audio-widget",
    icon: source,
    tooltip: () => "Audio — click to open, right-click for pavucontrol, scroll to adjust",
    // Left click opens the popup under this icon; the coordinator closes the
    // other overlays first and stores the pointer x.
    activate: () => overlays.toggle("audio", pointerX()),
    secondary: () => {
      void launchScopedApp("pavucontrol")
    },
    scroll: (dy) => {
      // Dispatch the SAME selected-output action the panel and Settings use.
      const model = binding.model()
      const id = model.preferredOutputId
      if (id === null) return
      const current = clampVolume(model.preferredOutput?.volume.level ?? 0)
      const next = clampVolume(current + (dy < 0 ? 0.05 : -0.05))
      binding.actions.setOutputVolume(id, next * 100)
    },
  }
}

/**
 * The microphone glyph + live dot. `RichWidgetSpec` because the dot is content
 * the descriptor cannot express; the glyph itself is the kit's icon adapter.
 */
export function createAudioMicWidget(
  binding: AudioPanelBinding,
  showLiveDotRing = true,
): RichWidgetSpec<BarIndicatorState> {
  const indicators = createComputed(() => projectBarIndicators(binding.model()))

  return {
    id: "audio-mic",
    read: () => indicators(),
    class: "audio-widget mic-widget",
    visible: (s) => s.mic.live,
    tooltip: () => "Microphone — recording in progress",
    content: () => (
      <box class="audio-mic-wrap">
        <image
          pixel_size={widgetIconSize("audio-mic")}
          class="widget-icon"
          $={(self) => {
            createEffect(() => {
              applyDesktopIcon(self, resolveIcon(micIcon, indicators()))
            })
          }}
        />
        <box
          class={showLiveDotRing ? "audio-live-dot bar-live-dot-ring" : "audio-live-dot"}
          valign={Gtk.Align.START}
          halign={Gtk.Align.END}
        />
      </box>
    ),
    // The Input section lives in the main view, so the mic opens (never toggles)
    // the popup; the coordinator closes the other overlays and stores the anchor.
    primary: (_s, anchorX) => overlays.open("audio", anchorX),
  }
}
