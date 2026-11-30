import Wp from "gi://AstalWp?version=0.1"
import { createBinding, createComputed } from "ags"

/**
 * Settings Sound-card volume (REQ-031).
 *
 * DATA ONLY: the card renders through the platform kit's `SliderControl`; this
 * module owns the AstalWp reading, the level-aware glyph variant and the
 * writes. It replaces `components/sliders/VolumeSlider.tsx`, whose markup was
 * a copy of the kit's level control.
 *
 * It deliberately keeps the pre-existing source: the settings card has always
 * written the AstalWp default speaker, while the bar indicators read the audio
 * composition's preferred output. Unifying those sources is an audio-domain
 * change, not a presentational one.
 */

const wp = Wp.get_default()
const rawVolume = wp
  ? createBinding(wp, "defaultSpeaker", "volume")
  : createComputed(() => 0)
const rawMute = wp
  ? createBinding(wp, "defaultSpeaker", "mute")
  : createComputed(() => true)

/** The default speaker level as the kit slider's 0..100 unit. */
export const panelVolume = createComputed(() =>
  Math.round(Math.max(0, Math.min(1, Number(rawVolume() ?? 0))) * 100),
)

/** Whether the default speaker is muted. */
export const panelMuted = createComputed(() => rawMute() === true)

/** The `volume` group's level variant for the glyph. */
export const panelVolumeVariant = createComputed(() => {
  const level = panelVolume()
  if (panelMuted() || level <= 0) return "muted"
  if (level <= 25) return "lowest"
  if (level <= 50) return "low"
  if (level <= 75) return "medium"
  return "max"
})

export function togglePanelMute(): void {
  const speaker = wp?.default_speaker
  if (speaker) speaker.mute = !speaker.mute
}

export function setPanelVolume(percent: number): void {
  const speaker = wp?.default_speaker
  if (speaker) speaker.volume = Math.max(0, Math.min(100, Math.round(percent))) / 100
}
