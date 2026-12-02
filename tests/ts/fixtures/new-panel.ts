/**
 * A NEW manifest-only panel (REQ-156).
 *
 * This is the bench contract in test form: one static (`variant`) slot, one
 * standard panel, no component element, no code map entry. The generic host
 * must render it, its trigger slot must open it, and the descriptor must carry
 * it. It is a fixture, not a shipped panel, so the bar's real inventory is
 * unchanged.
 */

import {
  readConsumerManifest,
  type ConsumerManifest,
} from "ags-platform/ports/consumer-manifest"

/** The new panel id (also the `<panelId>Open` open-flag stem). */
export const NEW_PANEL_ID = "panel-quick"

/** The new bar slot id. */
export const NEW_SLOT_ID = "bar-quick"

/** The derived open flag the generic host owns. */
export const NEW_PANEL_OPEN = "panel-quickOpen"

/**
 * Clone a manifest and add the new static slot + standard panel. Re-reading it
 * through the platform reader proves the fixture is a legal manifest, not a
 * hand-shaped object that only these tests accept.
 */
export function withNewPanel(base: ConsumerManifest): ConsumerManifest {
  const draft = JSON.parse(JSON.stringify(base)) as {
    slots: unknown[]
    panels: unknown[]
  }
  draft.slots.push({
    id: NEW_SLOT_ID,
    group: "btop",
    surface: "wallpaper",
    variant: "btop",
    size: 28,
  })
  draft.panels.push({
    id: NEW_PANEL_ID,
    label: "Quick actions",
    trigger: { slot: NEW_SLOT_ID, open: NEW_PANEL_OPEN },
    elements: [
      { kind: "section-header", id: "panel-quick-header", text: "Quick actions" },
      {
        kind: "row",
        id: "panel-quick-settings",
        group: "settings",
        surface: "dark-glass",
        variant: "default",
        text: "Settings",
      },
      {
        kind: "footer-row",
        id: "panel-quick-footer",
        group: "settings",
        surface: "dark-glass",
        variant: "default",
        text: "Open settings",
      },
    ],
  })
  return readConsumerManifest(draft)
}
