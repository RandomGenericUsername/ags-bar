/**
 * The media glyph vocabulary (v1.5.0 corpus, doc 118 §7). PURE.
 *
 * `media-controls` + `media-transport` + `media-transport-panel` merged into
 * ONE `media` family with `bare`/`filled` styles. The bar strip uses `bare`
 * (its surface default); the panel's round play button uses `filled` and is
 * bespoke (a `component` element in the manifest), so the state keys here are
 * the plain variant names the strip draws.
 */

/** The `media` state key for the current playback state (`play` / `pause`). */
export function mediaPlayStateKey(playing: boolean): string {
  return playing ? "pause" : "play"
}

/** The `media` shuffle state key. */
export function mediaShuffleStateKey(shuffle: boolean): string {
  return shuffle ? "shuffle-active" : "shuffle"
}

/** The `media` repeat state key. */
export function mediaRepeatStateKey(loop: "none" | "track" | "playlist"): string {
  if (loop === "track") return "repeat-once"
  if (loop === "playlist") return "repeat"
  return "repeat-off"
}
