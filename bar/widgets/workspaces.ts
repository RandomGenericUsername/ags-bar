/**
 * The workspace indicator's data (REQ-030).
 *
 * The indicator itself is the platform kit's `WorkspaceIndicator`: it owns the
 * buttons, labels, active class and inert mode. This module owns only the app
 * policy the kit cannot know: which compositor to read, how many workspaces the
 * bar shows, and what activation dispatches.
 */

import Hyprland from "gi://AstalHyprland"
import { createBinding } from "ags"

const hyprland = Hyprland.get_default()
const focusedWorkspace = createBinding(hyprland, "focusedWorkspace")

/** The bar's fixed workspace count (the composition shows five). */
export const WORKSPACE_COUNT = 5

/** The focused workspace id; 1 until Hyprland answers. */
export function focusedWorkspaceId(): number {
  return focusedWorkspace()?.get_id() ?? 1
}

/** Focus a workspace through the Hyprland dispatcher. */
export function activateWorkspace(workspace: number): void {
  hyprland.dispatch(`hl.dsp.focus({workspace=${workspace}})`, "")
}
