/**
 * Manifest action dispatch (REQ-158).
 *
 * The consumer manifest names an action, never a command: an element carries
 * `action: <name>` and the name resolves through the ONE registry
 * (`bar/consumer-registry.ts` → `consumer-registry.json` `actions`). The
 * generic panel host calls this module on activation, so a manifest-only panel
 * needs no per-panel click code.
 *
 * PURE: the live executor and warning sink are injected. The stock-runner
 * suite drives the same dispatch with a recording executor, which is how the
 * dev argv and the missing-handler no-op are pinned.
 */

import type { ConsumerPanel } from "ags-platform/ports/consumer-manifest"
import { findAction } from "./consumer-registry.ts"
import { flattenElements } from "./consumer-model.ts"

/** One element's declared action, keyed by its element id. */
export interface PanelActionTarget {
  readonly name: string
  readonly text?: string
}

/** The live dependencies an action activation needs. */
export interface PanelActionDeps {
  /** Run an argv without a shell. The host supplies the real executor. */
  readonly exec: (argv: readonly string[]) => void
  /** Report one bad activation. The host routes this to its log. */
  readonly warn: (message: string) => void
  /**
   * Action names already warned about. Share one Set for the process (or the
   * panel) so a missing handler warns once, not on every click.
   */
  readonly warned?: Set<string>
}

/** Every action an element declares, keyed by element id (document order). */
export function panelActionTargets(
  panel: ConsumerPanel,
): ReadonlyMap<string, PanelActionTarget> {
  const targets = new Map<string, PanelActionTarget>()
  for (const element of flattenElements(panel.elements)) {
    const action = (element as { readonly action?: string }).action
    if (action === undefined) continue
    const text = (element as { readonly text?: string }).text
    targets.set(element.id, {
      name: action,
      ...(text === undefined ? {} : { text }),
    })
  }
  return targets
}

/**
 * Build the activation handler for one panel.
 *
 * - An id with no declared action is ignored: bespoke component clicks keep
 *   their own id-based behaviour.
 * - A declared action with no registered handler is a no-op plus ONE warning.
 *   (The manifest lint already makes that a build/test failure for the bundled
 *   manifest; the warning covers a runtime projection that slipped through.)
 */
export function createPanelActionRunner(
  panel: ConsumerPanel,
  deps: PanelActionDeps,
): (elementId: string) => void {
  const targets = panelActionTargets(panel)
  const warned = deps.warned ?? new Set<string>()
  return (elementId: string): void => {
    const target = targets.get(elementId)
    if (target === undefined) return
    const handler = findAction(target.name)
    if (handler === undefined) {
      if (warned.has(target.name)) return
      warned.add(target.name)
      deps.warn(
        `manifest panel "${panel.id}": no registered action "${target.name}"; activation ignored`,
      )
      return
    }
    handler({
      panelId: panel.id,
      elementId,
      ...(target.text === undefined ? {} : { text: target.text }),
      exec: deps.exec,
    })
  }
}
