# AGENTS.md — ags-bar operating contract

Canonical agent instructions for this repo. Claude (`CLAUDE.md` symlinks here),
OpenCode and every BMAD/OpenSpec skill must follow this.

## 1. Evidence rule (hard requirement)

No suggestion "in the air". Every technical claim, recommendation or design
decision carries testable evidence: a file path + line range, a commit SHA, a
URL + quoted section, or an executed command with its result.

Format: non-trivial claims get `Evidence:` and `Verify:` lines. If evidence
does not exist yet, write `Evidence: MISSING — run <X>` and do not present the
claim as fact. Prefer executed output over recalled text.

## 2. What this repo is

`ags-bar` is the standalone AGS bar, extracted last from `ags-apps` v0.5.0.
The repo root is the app package: `app.tsx` lives at the root, never in a
subdirectory. The inner `bar/` directory is the widget/registry package, not an
app root.

Identity is single-valued and enforced by `app.manifest.json`:

```text
app=bar  instance=ags  configDir=ags
mode=restart  holdsUnsavedState=false
```

- Window: `bar`; AGS instance: `ags`; deployed config link basename: `ags`.
- The request surface is part of the app contract: `popup-close`,
  `settings-close`, `audio-panel-open`, `tray-open`, `audio-panel-debug`, plus the
  unknown-request response. Do not drop or rename these while extracting.
- No app imports another app. Depend on `ags-platform` (and `contracts` at test
  time only), never on a sibling app repo.
- **No `appearance-refresh`/`palette-refresh` handler.** The bar is the
  explicit `restart` app. Generations v3 binds a live refresh to a `genHash`;
  restart apps do not implement it and are restarted after the commit. The
  runtime's serialized restart lane restarts the bar; the app does not subscribe
  to `wallpaper.state`, invent a palette event, or answer a live-refresh
  command. `appearance.apply()` runs once at startup.
- **One Appearance plane.** `lib/appearance.ts` owns the bar's single
  `createAppearance({ configDir: "ags" })` instance; `main()` calls
  `appearance.apply()`. The platform resolves
  `$XDG_STATE_HOME/dotfiles/current` and installs the composed provider (palette
  role block plus the runtime-expanded skin) last at USER priority, so it
  overrides the bundled `style.css` glass fallback. Missing appearance artifacts
  keep today's rendering **except the REQ-005 sound surface**: its stylesheet is
  structural only and the selected skin paints it through the app-owned
  `dotfiles-assets` target (`ags.gtk.css.j2`, REQ-028); with no composed
  appearance it has no chrome.
- **Presentation is the platform desktop kit.** Every bar ITEM renders from
  `ags-platform/kit/desktop` (`WorkspaceIndicator`/`Clock`/`IconSlot`/
  `PanelOpener`, mounted by `DesktopNodeView`); `bar/desktop.tsx` is the only
  table→kit mapping and `bar/bindings.ts` + `bar/widgets/*` hold data/IPC only.
  Do not re-add a per-item button/image/label implementation, a descriptor
  renderer or a widget registry. The three app-content rows (media strip, SNI
  tray, recording slot) and the mic live dot stay in the rich/foreign shell;
  `APP_CONTENT_IDS` declares that partition and the kit-usage test pins it.
- **Panels are the same kit, declared in ONE manifest.** The authored
  `icon-consumer.yaml` owns every panel/popup the bar can open: id, label,
  trigger `{slot, open}`, parent, `visibleWhen`, elements. `bar/layout-table.ts`
  keeps PLACEMENT only (`BAR_LAYOUT_TABLE`, slot ids); the settings rows derive
  from the manifest through `bar/settings-rows.ts` (REQ-156). A bar-level
  trigger names the manifest slot id (`bar-settings`/`bar-network`/
  `bar-bluetooth`/`bar-battery`/`bar-audio`/`bar-media`); in-panel popovers
  trigger from an element id inside their owner (`panel-audio-gear`,
  `panel-wifi-popup-gear`). Do not reintroduce a consumer-side trigger→slot
  alias or a second panel list.
  `bar/manifest-descriptor.ts` emits the descriptor's `bar`, `panel`, `panels`
  and `state` from the manifest + live values; the live settings stack, subview
  header, battery popup and in-panel popovers render through
  `ags-platform/kit/desktop/panels` with app handlers. `bar/manifest-panel-host.tsx`
  is the generic host: a panel whose open flag the app does not already
  register is rendered from the manifest by `renderDesktopPanel`, gets a bar
  item from its trigger slot, and its open flag is derived from the panel id
  (`<panelId>Open`) and owned by the host (`bar/manifest-panels.ts`). A new
  panel built only from standard elements + static (`variant`) slots needs no
  code; a dynamic (`state`) slot still needs a registered state function, and
  the build fails on an unregistered name. Do not re-add a per-panel
  frame/header/row/slider implementation. Domain content the kit does not model
  (signal ladders, connect/pair rows, password entry, speed-test grid, battery
  mode rail, transport/mixer) stays app-owned and is declared as a `component`
  element.
- **Layout tokens are TSX-owned and app-namespaced.** A skin is palette/ink +
  paint + rhythm and carries no structure or variant. Widgets read
  `layout.ags.*` tokens through `appearance.value(path, fallback)`; the settings
  surface owns `panel-width` and the Bluetooth lists own `bt-list-spacing`. Do
  not move layout metrics into CSS and do not drop the app namespace.
- **Long-lived GUI launches are scoped.** Anything the user opens and expects to
  outlive the bar (`hyprmod`, `power-options-gtk`, `pavucontrol`, Thunderbird,
  Kitty/btop, Blueman, `nm-connection-editor`) goes through
  `lib/scopedLauncher.ts` → `lib/scopedApp.ts`, which runs
  `systemd-run --user --scope`. A plain `execAsync` child sits in
  `dotfiles-ags-bar.service`'s cgroup and is SIGKILLed by `KillMode=mixed` on
  the next AGS restart. Short-lived commands and the transient `wlogout`
  overlay stay direct. Do not add shell string commands; args stay an array.

## 3. Install-time vs repo state

AD-37: installed tags are immutable and writable state lives under XDG.

- `colors.css` is committed as a **symlink** to the stable runtime-owned
  pointer (`$XDG_STATE_HOME/dotfiles/current/colors.gtk.css`), surfaced at
  `$XDG_CONFIG_HOME/ags/colors.css`. The engine's `barPalettePointer` contract
  verifies the link target at install time; the app only reapplies it through
  the Appearance plane. Never replace it with a palette copy, and never write
  it from the app.
- **Icons.** The icon SOURCE is the runtime-emitted consumer manifest
  `$XDG_STATE_HOME/dotfiles/current/icons/icons.json` (`schemaVersion: 2`),
  read through `ags-platform/adapters/icon-runtime` (`runtimeResolveIcon`/
  `runtimeResolveVariant`, REQ-153) by the thin binding in `lib/icons.ts`, with
  the platform's bundled `registryProvider` as the startup fallback (fresh
  install / pre-converge: degrade, never crash). Do NOT re-add a local manifest
  reader. Every call site names `(group, surface)` — `wallpaper` on the bar,
  `dark-glass` in the panels — and a state key resolves through
  `bar_mappings.states` unchanged. No `system-*` rows and no variant-name
  string surgery.
- **ONE authored consumer manifest.** The root `icon-consumer.yaml`
  (`version: 1`, `id: bar`; doc 118 §4) declares the bar strip slots and every
  panel/element. `make consumer` builds `icon-consumer.json` from it (python3 +
  PyYAML at build; the app imports JSON and validates with
  `readConsumerManifest`/`lintConsumerManifest`) and derives
  `consumer-registry.json` from `bar/consumer-registry.ts`. `make
  consumer-check` fails on drift. Never hand-edit the JSON or the registry;
  edit the YAML or the code maps and regenerate. `bar/capabilities.ts` is the
  capability (placement) source only — it carries no icon address. The
  `icon-consumers.yaml` declaration and `bar/bar-manifest.generated.ts` are
  retired (REQ-155).
- The repo `icons.json` stays a build/install artifact: it is the pinned
  platform's `icons.json` **byte for byte** (AD-37). Provisioning verifies it;
  no second producer, and the app never writes it.
- `audio/audio-panel.css` is deployed into the config dir; `app.tsx` applies it
  from `$XDG_CONFIG_HOME/ags/audio/audio-panel.css`, not from the tag.
- `wifi-speedtest.json` at the repo root is a legacy **seed default** owned by
  provisioning, not user state. The service reads/writes
  `$XDG_STATE_HOME/ags/wifi-speedtest.json` and
  `$XDG_STATE_HOME/ags/wifi-speedtest-last.json` (via
  `services/speedtest-state.ts`), with a one-time migration from the old
  `$XDG_CONFIG_HOME/ags/` files, which under the old deployment resolved inside
  the tag. The migration never writes the tag, never overwrites existing state,
  and never deletes the legacy source. Do not add writable state files to this
  repo, and do not reintroduce a config-dir read/write target.
- `$XDG_CONFIG_HOME/ags-bar/config.json` is the bar's **app-owned UI settings**
  file (REQ-005): `{ "media_widget": { "enabled": true } }`. It is NOT the AGS
  install link `$XDG_CONFIG_HOME/ags` (read-only) and NOT the layout
  `bar.json`. Writes go through the capture-tool pattern in `settings/`
  (pure `domain.ts`, `port.ts`, GLib `glib-store.ts`, save-on-change
  `state.ts`); the setting applies live even though appearance is
  restart-mode. Never write `clipboard/config.json` from the bar.
- `$XDG_STATE_HOME/ags/bar-layout.json` is the bar's **layout descriptor** for
  the Icon Workbench (REQ-029/REQ-155), not user config and not a layout
  override. It is emitted at startup FROM `icon-consumer.yaml` plus the live
  readings (`bar/manifest-descriptor.ts`) and refreshed as readings move; the
  write is atomic (`bar/descriptor-write.ts`: mkdir → sibling temp → rename).
  The workbench reads it because apps may not import apps.

## 4. Ticket flow

All work starts as a ticket in `tickets/` (`_template/`, vocab + rollup in
`INDEX.md`, flow in `LIFECYCLE.md`). App-local work is ticketed here; the
host-side cutover stays in `ags-apps` REQ-015 until archive.

Never work on main: `scripts/worktree-guard.sh check-clean` before starting and
`scripts/worktree-guard.sh create <id> <slug>` to branch + worktree. Record
`worktree=` and `branch=` in the ticket. Keep changes small, verifiable and
committable; never mix planning edits with implementation in one turn.

## 5. Local gates vs stock CI

**Local is authoritative for typecheck.** CI runs only stock-runner jobs
(`ubuntu-latest`): `make test`, `make conformance` and `make drift`. There is
no self-hosted runner and no CI secret dependency.

- `make test` — pure `tests/ts` unit suites, `tests/validation` suites, the
  symbol check and the test-program typecheck. Node only.
- `make conformance` — manifest identity, restart/no-handler, request surface,
  install-time/state documentation and the platform `checkAppRepo` gate.
- `make drift` — vendored generated contract + shared event client against the
  canonical `contracts` tuple.
- `make consumer-check` — regenerates `icon-consumer.json` +
  `consumer-registry.json` from the authored YAML/code maps and fails if either
  committed artifact differs (REQ-155). `make icons-check` is its alias.
- `make typecheck` — LOCAL: needs `ags` on PATH plus GIR/Astal; generates
  machine-specific `@girs/` and `env.d.ts` (gitignored).
- `make bundle` — LOCAL: `ags bundle app.tsx build/ags-bar.js`.
- `make gates` — all of the above.

The program tuple is `ags-platform` v1.9.2 (runtime icons + consumer
manifest + slot spot) / `contracts` v0.12.0, local-only in this run. `.dev/` is
gitignored; never commit a fetched platform, `node_modules/`, `@girs/`,
generated `tsconfig.json` or bundle output.

## 6. Release

Releases are immutable annotated tags (`v0.1.1`, …). A published tag is never
moved. Installed tags are read-only; writable state lives under XDG paths, never
inside the tag. Tag only after `make gates` passes, and record the evidence in
the release ticket.
