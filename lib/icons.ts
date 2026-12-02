// ---------------------------------------------------------------------------
// The bar's ONE icon source, bound to the platform runtime adapter.
//
// `ags-platform v1.8.0` owns the live-manifest reader (REQ-153): it reads the
// runtime-emitted `$XDG_STATE_HOME/dotfiles/current/icons/icons.json` once per
// process, validates it, caches it, and falls back to the bundled
// `registryProvider` with ONE warning when the artifact is missing/unreadable.
// `ags-platform v1.9.0` carries the consumer-manifest contract this repo
// authors (`icon-consumer.yaml`) and validates at build/startup. The bar no
// longer keeps a second copy of that reader.
//
// DEGRADE, NEVER CRASH. A missing artifact is the platform's fallback path, so
// today's rendering survives instead of blanking every glyph.
//
// The bar is restart-mode (AGENTS.md §2), so the provider is read once at
// module init: a runtime icon re-render restarts AGS and re-evaluates this
// module through the serialized restart lane.
// ---------------------------------------------------------------------------

export {
  runtimeResolveIcon as resolveIcon,
  runtimeResolveVariant as resolveVariant,
} from "ags-platform/adapters/icon-runtime"

export { BAR_ICON_SURFACE, PANEL_ICON_SURFACE } from "./icon-surfaces"
