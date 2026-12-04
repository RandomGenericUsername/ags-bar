/**
 * The generic manifest panel host (REQ-156; doc 118 §4.5).
 *
 * A panel that exists only in `icon-consumer.yaml` is rendered here: the
 * standard elements are projected into the platform kit's panel definition and
 * drawn by `renderDesktopPanel` (the workbench's own renderer), while the host
 * owns the window, the click-outside catcher and the derived open flag. There
 * is no per-panel file.
 *
 * Bespoke panels keep their app components; the manifest still declares their
 * `component` elements. This host is only for manifest-only panels (a panel
 * whose open flag the app does not already register).
 *
 * An element's `action` name resolves through the consumer registry on
 * activation (`bar/manifest-actions.ts`). The manifest only names the action;
 * the registry owns the handler and the host supplies the live executor.
 *
 * The body is rebuilt from a live `LayoutState` snapshot; panels are mounted
 * only while open, so the snapshot is fresh on every open and on every reading
 * change that the enclosing `With` observes.
 */

import { Gdk } from "ags/gtk4"
import { With, createComputed } from "ags"
import { DesktopNodeView } from "ags-platform/kit/desktop/render"
import {
  renderDesktopPanel,
  type DesktopPanelHandlers,
} from "ags-platform/kit/desktop/panels"
import { isDesktopVisible } from "ags-platform/kit/desktop/descriptor"
import {
  iconByStateKey,
  type IconSurface,
} from "ags-platform/ports/icon-source"
import type { ConsumerManifest, ConsumerPanel } from "ags-platform/ports/consumer-manifest"
import { resolveIcon } from "../lib/icons"
import { runActionArgv } from "../lib/actionExec"
import { CONSUMER_MANIFEST } from "./consumer"
import { createPanelActionRunner } from "./manifest-actions"
import {
  DEFAULT_PANEL_CHROME,
  descriptorState,
  panelDefinition,
} from "./manifest-descriptor"
import {
  closeHostPanel,
  hostOpenSnapshot,
  hostPanelOpen,
} from "./manifest-panel-state"
import type { LayoutState } from "./layout-table"
import { PopupCatcher, PopupHost, type PopupSurfaceSpec } from "../kit/popup-host"

/** The live reading source the descriptor emitter also owns. */
export interface PanelStateSource {
  read(): LayoutState
}

/**
 * A kit icon resolver: the descriptor carries `(group, surface, stateKey)`, and
 * the bar's one runtime icon source turns it into art. A literal variant is
 * accepted by the same path (`bar_mappings.states[key] ?? key`).
 */
function panelIcons(group: string, surface: string, stateKey: string) {
  return resolveIcon(
    iconByStateKey(group, surface as IconSurface, () => stateKey),
    undefined,
  )
}

/**
 * One process-wide warning per missing action name. A manifest-only panel's
 * action resolves through the consumer registry; a name the build does not
 * register is a no-op at runtime, not a thrown error that kills the bar.
 */
const WARNED_ACTIONS = new Set<string>()

function handlersFor(panel: ConsumerPanel): DesktopPanelHandlers {
  const activate = createPanelActionRunner(panel, {
    exec: runActionArgv,
    warn: (message) => console.warn(`ags-bar: ${message}`),
    warned: WARNED_ACTIONS,
  })
  return { activate }
}

/** Render one manifest-only panel's body through the kit renderer. */
export function ManifestPanelBody(props: {
  readonly panel: ConsumerPanel
  readonly state: PanelStateSource
  readonly manifest?: ConsumerManifest
}) {
  const manifest = props.manifest ?? CONSUMER_MANIFEST
  const snapshot = createComputed(() => props.state.read())
  return (
    <With value={snapshot}>
      {(state: LayoutState) => {
        const hostOpen = hostOpenSnapshot()
        const definition = panelDefinition(props.panel, manifest, state)
        const view = renderDesktopPanel(definition, {
          icons: panelIcons,
          handlers: handlersFor(props.panel),
          state: descriptorState(state, hostOpen),
        })
        return <DesktopNodeView node={view.node} />
      }}
    </With>
  )
}

/** Whether a panel's declarative `visibleWhen` holds in the live snapshot. */
function panelVisible(panel: ConsumerPanel, state: LayoutState): boolean {
  if (panel.visibleWhen === undefined) return true
  return isDesktopVisible(
    { kind: "equals", key: panel.visibleWhen, value: true },
    descriptorState(state, hostOpenSnapshot()),
  )
}

/** A manifest-only panel's surface declaration. */
export function manifestPanelSurface(
  panel: ConsumerPanel,
  state: PanelStateSource,
  manifest: ConsumerManifest = CONSUMER_MANIFEST,
): PopupSurfaceSpec {
  return {
    id: panel.id,
    width: DEFAULT_PANEL_CHROME.width,
    body: () => <ManifestPanelBody panel={panel} state={state} manifest={manifest} />,
  }
}

/** The click-outside catcher for one manifest-only panel. */
export function ManifestPanelCatcher(
  gdkmonitor: Gdk.Monitor,
  panel: ConsumerPanel,
  state: PanelStateSource,
) {
  const visible = createComputed(() => hostPanelOpen(panel.id))
  return (
    <PopupCatcher
      name={`${panel.id}-catcher`}
      gdkmonitor={gdkmonitor}
      visible={visible}
      onClose={() => closeHostPanel(panel.id)}
    />
  )
}

/** The anchored window for one manifest-only panel. */
export function ManifestPanelWindow(
  gdkmonitor: Gdk.Monitor,
  panel: ConsumerPanel,
  state: PanelStateSource,
) {
  const visible = createComputed(
    () => hostPanelOpen(panel.id) && panelVisible(panel, state.read()),
  )
  return (
    <PopupHost
      spec={manifestPanelSurface(panel, state)}
      name={panel.id}
      gdkmonitor={gdkmonitor}
      visible={visible}
      anchorX={createComputed(() => null)}
      onClose={() => closeHostPanel(panel.id)}
    />
  )
}
