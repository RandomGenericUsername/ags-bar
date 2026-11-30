// ---------------------------------------------------------------------------
// The bar's ONE icon source.
//
// The producer is `dotfiles-runtime` (v1.7.1): it renders the per-surface
// artifacts and emits the consumer manifest BESIDE them at
//
//   $XDG_STATE_HOME/dotfiles/current/icons/icons.json      (schemaVersion 2)
//
// so the bar reads that manifest. The generator already gates it
// (`readIconManifest` rejects a retired `schema_major 1` artifact), the groups
// are validated eagerly by `createManifestIconProvider`, and the resolution
// chain is the platform's `explainIconSource` — this file only binds it to the
// host (GLib reads + file checks).
//
// DEGRADE, NEVER CRASH. A fresh install converges before the bar starts, but a
// state dir with no emitted manifest yet (or an unreadable one) falls back to
// the platform's bundled `registryProvider`, which is the pillar's same
// generated artifact (`ags-platform v1.5.0`). That keeps today's rendering
// instead of blanking every glyph; the fallback is announced once.
//
// The bar is restart-mode (AGENTS.md §2), so the manifest is read once at
// module init: a runtime icon re-render restarts AGS through the serialized
// restart lane and re-bundles/re-evaluates this module.
// ---------------------------------------------------------------------------

import GLib from "gi://GLib?version=2.0"
import { registryProvider } from "ags-platform/adapters/icon"
import {
  explainIconSource,
  type IconProvider,
  type IconRef,
  type IconSource,
  type IconSurface,
} from "ags-platform/ports/icon-source"
import { createManifestIconProvider } from "../bar/icon-provider"

const stateHome =
  GLib.getenv("XDG_STATE_HOME") || `${GLib.get_home_dir()}/.local/state`

/** The runtime's committed icons entry (the ONE pointer, `current`). */
export const RUNTIME_ICONS_DIR = `${stateHome}/dotfiles/current/icons`

/** The consumer manifest the runtime emits beside the rendered SVGs. */
export const RUNTIME_ICON_MANIFEST = `${RUNTIME_ICONS_DIR}/icons.json`

function readRuntimeProvider(): IconProvider | null {
  try {
    const [ok, bytes] = GLib.file_get_contents(RUNTIME_ICON_MANIFEST)
    if (!ok) return null
    const text = new TextDecoder("utf-8").decode(bytes)
    const data: unknown = JSON.parse(text)
    return createManifestIconProvider(data, {
      dir: RUNTIME_ICONS_DIR,
      exists: (path) => GLib.file_test(path, GLib.FileTest.EXISTS),
    })
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    console.warn(
      `ags-bar icons: cannot use ${RUNTIME_ICON_MANIFEST} (${reason}); ` +
        "falling back to the platform manifest",
    )
    return null
  }
}

/**
 * The provider every bar icon resolves through: the runtime-emitted manifest
 * when it is readable, else the platform's bundled copy.
 */
export const iconProvider: IconProvider = readRuntimeProvider() ?? registryProvider

/**
 * Resolve one `IconRef` through the platform chain (AD-7, REQ-149).
 *
 * A wrong-surface blank is LOUD: the ref declared a surface the group does not
 * serve, so the warning names the group, the surface and the state key. Every
 * other blank (no state key, no artifact) is a normal state and stays silent.
 */
export function resolveIcon<S>(ref: IconRef<S>, state: S): IconSource | null {
  const resolution = explainIconSource(iconProvider, ref, state)
  if (!resolution.ok && resolution.reason === "wrong-surface") {
    console.warn(
      `ags-bar icons: group "${ref.group}" does not serve the "${ref.surface}" surface` +
        (resolution.key === null ? "" : ` (state key "${resolution.key}")`) +
        "; nothing drawn - fix the IconRef surface, not the manifest",
    )
  }
  return resolution.source
}

/**
 * A DIRECT variant lookup on a surface — the imperative sites whose variant
 * name comes from a live reading (a signal ladder step, an eye toggle, a
 * StatusNotifier identity) rather than from a widget's `IconRef`.
 *
 * `null` when the group/row is unknown, the row does not serve the surface, or
 * the artifact is not rendered; callers blank the image rather than guess.
 */
export function resolveVariant(
  group: string,
  surface: IconSurface,
  variant: string,
): string | null {
  const source = iconProvider.resolve(group, surface, variant)
  return source !== null && source.kind === "file" ? source.path : null
}
