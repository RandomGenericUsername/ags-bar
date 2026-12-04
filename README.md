# ags-bar

Standalone AGS bar. The repo root **is** the app package; the inner `bar/`
directory is the widget/registry package. Extracted from `ags-apps` `v0.5.0`
as the last app of the standalone-app program.

| Field | Value |
| --- | --- |
| Repo | `ags-bar` |
| App id | `bar` |
| AGS instance | `ags` |
| Config dir | `ags` |
| Window | `bar` |
| Manifest mode | `restart` (`holdsUnsavedState: false`) |
| Source snapshot | `ags-apps` tag `v0.5.0`, directory `bar/` |

`app.manifest.json` is the single identity source. The runtime discovers the
deployed config link, requires `manifest.instance == app.tsx instanceName ==
ags list`, and requires `manifest.configDir == the deployed link basename`.
For this app the deployed link is the historical `config/ags` -> the bar
checkout, and the AGS instance is the default `ags`.

## Runtime contract

### Restart, not live refresh

The bar is the explicit **restart** app (AD-26/AD-30). Generations v3 binds a
live refresh (`appearance-refresh`) to a `genHash`; restart apps do not
implement it. The bar has no `appearance-refresh`/`palette-refresh` handler and
must not grow one by accident. After a generation commit the runtime's
serialized restart lane restarts the bar; a failed live refresh never becomes a
restart because there is no live refresh here.

Appearance is composed once in `main()`:

1. `appearance.apply()` resolves `$XDG_STATE_HOME/dotfiles/current` and installs
   the committed generation's composed `current/appearance/ags.css` (palette
   roles + runtime-expanded skin) and `current/appearance/tokens.json`;
2. the composed provider is installed **last**, at USER priority, so it
   overrides the bundled `style.css` glass fallback.

The bar owns ONE `createAppearance({ configDir: "ags" })` instance in
`lib/appearance.ts`, shared by startup and the token consumers so there is one
watcher and one provider. The appearance is palette/ink + paint + rhythm; it
has no structure or variant. Absent appearance artifacts are a no-op: the
bundled `style.css` keeps today's rendering. Layout tokens stay TSX-owned and
app-namespaced: the settings surface reads
`appearance.value("layout.ags.panel-width", 312)` and the Bluetooth lists read
`appearance.value("layout.ags.bt-list-spacing", 4)` with their fallbacks. No
`wallpaper.state` subscription and no `appearance-refresh`/`palette-refresh`
request are added.

### Long-lived GUI launches

The bar runs as `dotfiles-ags-bar.service` with `KillMode=mixed`. A GUI app
started with plain `execAsync(["hyprmod"])` is a child in that service's cgroup,
so restarting the bar (or an AGS crash) sends SIGTERM to AGS and SIGKILL to
everything left in the cgroup — including the app the user just opened.

Every long-lived GUI launch therefore goes through `lib/scopedApp.ts`, which
builds an argv array for:

```text
systemd-run --user --scope --collect --quiet [--setenv=NAME=VALUE …] -- <argv…>
```

`--scope` gives the app its own transient systemd user scope, outside the bar's
cgroup, so it survives an AGS restart. `--collect` unloads the scope after the
app exits. `WAYLAND_DISPLAY`, `XDG_RUNTIME_DIR` and
`DBUS_SESSION_BUS_ADDRESS` are forwarded with `--setenv` when present, because
the systemd user manager may not have the compositor/session environment the
AGS process inherited. The command is never concatenated into a shell string:
arguments stay separate array entries.

`lib/scopedLauncher.ts` supplies `execAsync`, `GLib.getenv` and the platform
`Notifier`; a launch failure is logged and posted as a session notification, so
a missing app is visible rather than a silent no-op. The fixed registry covers
`hyprmod`, `power-options-gtk`, `pavucontrol`, `thunderbird`,
`kitty -- btop`, `kitty -- wifitui tui`, `blueman-manager` and
`nm-connection-editor`. Short-lived commands owned by AGS (`brightnessctl`,
`wpctl`, `pw-dump`, MPRIS/speedtest helpers, capture-cluster requests) and the
transient `wlogout` logout overlay deliberately stay on their direct path.

### Request surface

`app.tsx` keeps the bar's complete `requestHandler` surface:

```sh
ags request popup-close       -i ags   # close every bar overlay (Esc keybind)
ags request settings-close    -i ags   # legacy settings dismissal
ags request audio-panel-open  -i ags   # open the audio popup (debug entry)
ags request tray-open         -i ags   # open the tray dropdown (debug entry)
ags request audio-panel-debug -i ags   # dump the audio projection to state
```

Every overlay registered in `overlays.ts` is closed by `popup-close` through
`overlays.closeAll()`/the existing close list. Unknown requests answer
`unknown request: <argv>` exactly as before.

### Rendering (shared desktop kit, REQ-030/REQ-031)

Bar items are presentational kit components from `ags-platform` v1.9.2, not app
widgets. `bar/desktop.tsx` maps each `BAR_LAYOUT_TABLE` row to
`WorkspaceIndicator` / `Clock` / `IconSlot` / `PanelOpener` and mounts it through
the kit's one host adapter (`DesktopNodeView`); `bar/bindings.ts` + `bar/widgets/
*.ts` are the data/IPC half only. The kit stylesheet
(`ags-platform/kit/desktop/style.css`) is applied before `style.css`, which
keeps only app-owned surfaces. App content the descriptor cannot model — the
media strip, SNI tray, recording slot and the mic live dot — keeps its rich/
foreign renderer. Right-click/wheel dispatch through one pointer bridge keyed on
the `bar-item-<id>` class the adapter tags on each kit item. Do not re-add a
per-item button/image/label implementation: extend the kit, or add an app-only
content renderer.

The bar's PANELS are the same rule (REQ-031; REQ-156). `icon-consumer.yaml`
owns the ONE panel inventory: every settings page and popup the bar can open,
with its trigger, parent, visibility and standard elements. The settings main
view derives its rows from that manifest (`bar/settings-rows.ts`);
`bar/manifest-descriptor.ts` emits `panels` + `state` for the workbench. The
generic host (`bar/manifest-panel-host.tsx`) renders a manifest-only panel
through the kit's `renderDesktopPanel`, draws a bar item for its trigger slot,
and owns its derived open flag (`<panelId>Open`); a panel built only from
standard elements + static (`variant`) slots therefore needs no code. The bar
renders its existing settings stack, subview header, battery popup and in-panel
popovers through the kit's `PanelFrame`/`PanelHeader`/`PanelSection`/
`CapabilityTile`/row/control components with live handlers and accessors. The
bar keeps only data/IPC plus the domain content the kit deliberately does not
model (signal ladders, network/device rows with connect/pair actions, the
password prompt, the speed-test grid, the battery mode rail and the sound
panel's transport/mixer widgets); those stay app-owned `component` elements.

Manifest actions are the same seam (REQ-158): an element's `action` names a
handler in `consumer-registry.json` (`actions`), and the generic host invokes it
on activation with the element's id and literal `text`. The manifest never
carries a command, path or argv; the registry owns the handler and the host
supplies the executor. `devLaunch` is the dev/test probe: it opens kitty at
`/usr/bin/kitty` and echoes the element's text (fallback: its id) through a
fixed `printf "%s\n" "$1"; sleep 5` script, with the label as one
non-interpolated argument. A missing handler is a build/test failure and a
runtime no-op with one warning.

### Install-time concerns (not repo state)

AD-37: installed tags are immutable; writable state lives under XDG.

- **`colors.css`** — committed as a symlink to the stable runtime-owned pointer
  `$XDG_STATE_HOME/dotfiles/current/colors.gtk.css`, surfaced at
  `$XDG_CONFIG_HOME/ags/colors.css`. The engine's `barPalettePointer` contract
  verifies the link target at install time; the app never writes it.
- **Icons** — the bar READS the consumer manifest the runtime emits at
  `$XDG_STATE_HOME/dotfiles/current/icons/icons.json` (`schemaVersion: 2`)
  through `ags-platform/adapters/icon-runtime` (`lib/icons.ts` is a thin
  binding), so a newly rendered variant is visible to the app without
  rebuilding it. The repo `icons.json` is the pinned platform's artifact
  **byte for byte** (provisioning verifies it) and is the startup fallback
  while no manifest has been emitted yet. Treat it as generated, not
  hand-authored.
- **Icon inventory** — `icon-consumer.yaml` is the authored consumer manifest;
  `make consumer` builds `icon-consumer.json` and `consumer-registry.json` from
  it (plus the pure code maps in `bar/consumer-registry.ts`), and
  `make consumer-check` fails on drift. Never hand-edit the JSON or registry.
  The retired `bar/bar-manifest.generated.ts` / `icon-consumers.yaml` pair is
  gone (REQ-155).
- **`audio/audio-panel.css`** — deployed into the config dir and applied from
  `$XDG_CONFIG_HOME/ags/audio/audio-panel.css` at runtime.
- **`current/appearance/ags.css` / `tokens.json`** — runtime-owned
  Generations v3 artifacts behind the single
  `$XDG_STATE_HOME/dotfiles/current` pointer: the composed sheet
  `current/appearance/ags.css` (palette + runtime-expanded skin) and the
  resolved `current/appearance/tokens.json`. The runtime's `converge(intent)`
  writes the generation; the app only reads it through the Appearance port and
  never writes it. The v2 `$XDG_CONFIG_HOME/ags/appearance.css` link is not a
  v3 read path.
- **`wifi-speedtest.json`** — a legacy **seed default** tracked at the repo root
  for provisioning. It is **not** user state and never a read/write target; the
  service state lives under `$XDG_STATE_HOME/ags/`. See the cutover section.
- **`$XDG_STATE_HOME/ags/bar-layout.json`** — the bar's emitted layout
  descriptor for the Icon Workbench (REQ-029/REQ-031). It is app-emitted state
  (atomic write) from the single `bar/layout-table.ts` the bar renders from, not
  a layout override; the workbench consumes it because apps do not import apps.
  Since REQ-031 it also carries `panels` (the whole panel inventory, in the
  platform's `DesktopPanelDefinition` shape) and `state` (the open/visibility
  snapshot its conditions resolve against).

## Design contract

The sound popover's redesign is recorded as a design-only ticket:
[`tickets/REQ-005-sound-panel-design/ticket.md`](tickets/REQ-005-sound-panel-design/ticket.md).
The normative, self-contained mock is
[`tickets/REQ-005-sound-panel-design/mock.html`](tickets/REQ-005-sound-panel-design/mock.html);
open it directly, there is no build step. It is a design artifact, not deployed
code, and changes no bar source.

The contract inherits batch docs 106 (wallpaper selector) and 107 (clipboard):
one glass chrome layer, no accent frame, accent only for state/action, the
9.5/10.5/11.5/13/15/28 type ramp, sentence case, 8 px rhythm and 40–44 px targets.
The popover is 352 px wide, anchored 8 px under the bar's volume indicator:

- **Tray playback strip** — in the reserved tray slot at the start of the bar's
  end cluster, before the microphone/network/volume/battery icons, with two
  quiet placeholder tray dots. It is an always-visible full strip while a player
  exists and the setting is enabled: 24 px artwork, title/artist, previous/play-pause/next and supported
  shuffle/repeat; max 340 px, with title/artist truncating on narrow widths.
  Clicking the art/title/background opens the existing 300 px tray dropdown;
  transport buttons act on the player and never open it. Scrolling the strip
  cycles players (wrap, one switch per ~250 ms gesture) and flashes a brief
  `n/N · App` cue; the strip, dropdown and sound-panel carousel stay in sync.
  The dropdown has `Now playing` + source app, 36 px art/title/artist, transport,
  supported shuffle/repeat, a 2 px seek line, a `Players` list when there is more
  than one current player (app tile, track, playing dot, active check), and an
  `Open sound panel` footer. Tray and panel are mutually exclusive: the strip
  closes the panel before toggling the dropdown; the volume icon and footer close
  the tray and open the panel. Hidden with no player; the bar stays 40 px high.
  `?tray=1` opens the dropdown with the panel closed,
  `?tray=1&player=2` opens it on the second player, and `?panel=closed` is a
  review helper.
- **Settings** — a gear in the Output header opens a compact 280 px popover
  anchored below it. The `Bar media widget` row has a switch and the helper
  `Show the now-playing strip in the top bar.`; the footer says
  `Changes save immediately.` Default is on. Turning it off hides the bar strip
  immediately and closes any open tray dropdown; the volume icon still opens the
  panel. Turning it on restores the strip only when a player exists. The setting
  is independent of player state. The mock persists it in `localStorage`;
  `?widget=0`, `?widget=1` and `?settings=1` are review links. When `widget=0`,
  `?tray=1` does not open the dropdown.
- **Output** — a persistent header above the scroll area: preferred output device
  and the global volume (numeric value, slider, mute). It is the master fader and
  never scrolls away. Per-device state and the unavailable device remain.
- **App deck** — one surface with a two-tab `Playing | Mixer` switch in its
  header (text tabs with an accent underline, no box, no chevrons):
  - **Playing** is a snap-scrolling carousel of pages, one per app with a
    current player. Each page carries the app icon/name, `n/N`, 40 px artwork,
    title/artist, inline previous/play-pause/next, shuffle/repeat only when
    supported, and a 2 px seek line with 9.5 px times. It has **no volume
    slider**: a small volume glyph + current level is read-only and clicking it
    opens Mixer focused on that app. Arrows flank the carousel when there is
    more than one player; swipe/scroll snap also works. Audio-only apps are not
    Playing pages.
  - **Mixer** is a vertical list of every app with audio: icon/name, current
    media or `Audio only`, route chip, volume, mute, percentage, `Mixed`, plus a
    playing dot and a single play/pause for players. There is no seek/prev/next,
    no expand chevron and no nested box. Row and play/pause clicks keep the user
    in Mixer.
  - Default mode is Playing when a player exists, otherwise Mixer. The last mode
    is kept for the session; track changes never switch modes. While in Mixer,
    a small accent dot on the Playing tab appears when something is playing.
- **Input** — collapsed by default; device, level, mute and microphone consumers,
  with unavailable-input and no-consumer states.

Deep links exercise the states without a backend: `?mode=playing` / `?mode=mixer`,
`?muted=1`, `?apps=1` (default/no-op), `?apps=0` (empty), `?playing=1`,
`?playing=0` (every app audio-only; default Mixer), `?player=2` (1-based Playing
page), `?app=vlc` (Playing page), `?app=firefox` (Mixer row), `?input=1`,
`?input=0`, `?mic=0`, `?device=headphones`, `?tray=1` (open the tray dropdown),
`?tray=1&player=2` (open it on the second player), `?widget=0` / `?widget=1`
(bar widget off/on), `?settings=1` (open settings) and `?panel=closed` (review
helper).

The real widget-visibility contract is an app-owned settings file:
`$XDG_CONFIG_HOME/ags-bar/config.json` with
`{ "media_widget": { "enabled": true } }`. It is **not** the AGS config link
(`$XDG_CONFIG_HOME/ags`, a read-only install link) and **not** the layout
`bar.json`. The bar is restart-mode for appearance, but this UI setting applies
live and does not require a restart. Implementation follows the capture-tool
settings pattern: pure domain, a store port, a GLib adapter and save-on-change.
The mock stores the same shape in `localStorage`.

The chrome colour roles and radii are `:root` custom properties. Radii map to
`surface.panel/card/control/pill.radius`; `--panel-w` is an app literal until a
`layout.ags.audio-panel-width` token exists. Some translucent hover/fill overlays
and all content art (wallpaper, album covers, app tiles) stay literal, so this
is not a claim that every colour is tokenised. The current popup has no settings
entry, so the mock adds no gear and no config file; right-click → `pavucontrol`
remains a bar-widget gesture outside this surface. Implementation maps to the
existing audio actions plus the new MPRIS shuffle/loop capability, and is not
part of this design ticket.

### Wi-Fi panel design (REQ-007)

The Wi-Fi panel follows the same control-centre language:
[`tickets/REQ-007-wifi-panel-design/ticket.md`](tickets/REQ-007-wifi-panel-design/ticket.md),
with the normative mock at
[`tickets/REQ-007-wifi-panel-design/mock.html`](tickets/REQ-007-wifi-panel-design/mock.html).

It is a 352 px glass popover anchored 8 px under the bar's Wi-Fi icon. One
surface carries a persistent header (glyph, `Wi-Fi`, live status, on/off switch,
settings gear), a current-connection hero (SSID, signal, security, `Connected`,
weak-security warning, `IP / iface`, `MAC`, and the latest
`Download / Upload / Ping / Ran` speed-test result with `Run test`), and the
`Known` list with a collapsible `Nearby (n)` disclosure. Nearby is collapsed by
default, keeps its count and `Scan` action visible, and expands on click; the
old `Other Networks` chevron is gone. Secured unsaved rows open a password
prompt; saved and open networks connect directly. The gear opens a sibling
speed-test settings popover over the existing `wifi-speedtest.json` shape
(interval chips plus custom milliseconds, auto-run, notify, `Run now`), and the
`Network settings` footer row still opens `nm-connection-editor`. Design only:
bar source is unchanged.

Deep links exercise the review states: `?off=1`, `?scanning=1`, `?empty=1`,
`?password=<ssid>` (plus `&fail=1`), `?weak=0|1`, `?error=1`, `?settings=1`,
`?test=running|done|error|none`, `?connected=<ssid>|none`, `?nearby=1|0`
(expand / force-collapse), `?known=0`, `?connecting=<ssid>` and
`?panel=closed`.

### Battery panel design (REQ-008)

The battery panel follows the same control-centre language:
[`tickets/REQ-008-battery-panel-design/ticket.md`](tickets/REQ-008-battery-panel-design/ticket.md),
with the normative mock at
[`tickets/REQ-008-battery-panel-design/mock.html`](tickets/REQ-008-battery-panel-design/mock.html).

It is a 352 px glass popover anchored 8 px under the bar's battery icon. A
compact header (glyph, `Battery`, percentage right; no switch or gear) sits over
an **always-full hero**: a fill bar with a charging bolt, a primary time or
state word, a sub line and a detail line. The power mode is a compact
three-option segmented control (a fourth `Unlisted` segment appears only when
the daemon reports an undeclared tier), variants render only when the selected
mode has more than one, and the quiet `Power Options` footer keeps the
`power-options-gtk` handoff. The key fix is the no-estimate branch: it reads
`Charging` / `Estimating full time…` / `72% · 18.4 W` and keeps the same hero
height instead of reserving a blank 30 px line for a time that never arrives.
The rate detail is a design proposal; until the panel binds `energyRate` it
falls back to `% · estimating`, never blank. Design only: bar source is
unchanged.

Deep links exercise the review states: `?charge=eta|noeta`,
`?discharge=eta|noeta`, `?full=1`, `?unknown=1`,
`?mode=powersave|balanced|performance`,
`?variant=superpowersave|powersave`, `?unlisted=1`, `?loading=1`,
`?rate=0` (no-rate fallback) and `?panel=closed`.

### Bluetooth panel design (REQ-009)

The Bluetooth panel follows the same control-centre language:
[`tickets/REQ-009-bluetooth-panel-design/ticket.md`](tickets/REQ-009-bluetooth-panel-design/ticket.md),
with the normative mock at
[`tickets/REQ-009-bluetooth-panel-design/mock.html`](tickets/REQ-009-bluetooth-panel-design/mock.html).

It is a 352 px glass popover anchored 8 px under the bar's Bluetooth icon. A
persistent header (glyph, `Bluetooth`, live subtitle, power switch) sits over a
scrolling device body, a pinned `Adapter …` line and the `Bluetooth Settings`
footer. Connected devices render as stacked accent-washed cards (signal, name,
`Connected` badge, connected-only battery, `Disconnect` / quiet `Unpair`), and
paired-but-idle devices are flat rows with `Paired` / `Not in range`, Connect
and Unpair. `Nearby (n)` is the only disclosure; it keeps the current auto-open
tri-state, live count and scanning cue, with a centred `Scanning…` placeholder
and `No devices found` when idle. Out-of-range Connect is refused, the inline
unpair confirm (`Keep` / `Unpair device`) does not reflow, and BlueZ's
single-flight rule disables every other action while one is in flight. Failures
stay notification cards; audio routing on connect is silent; the footer opens
`blueman-manager`. Keyboard mode stays `NONE` (no PIN/passkey field), because
Blueman is the only way to complete a passkey pairing. Design only: bar source
is unchanged.

Deep links exercise the review states: `?state=connected`,
`?state=multi&multi=1`, `?nearby=0|1`, `?state=scanning`, `?state=empty`,
`?state=off`, `?state=noadapter`,
`?state=busy&action=pair|connect|disconnect|unpair&device=…`,
`?state=confirm&device=…`, `?outofrange=1`, `?long=1`, `?unknown=1`,
`?adapter=<mac>` and `?panel=closed`.

## Cutover state migration (wifi-speedtest)

AD-37: installed tags are immutable; writable state lives under XDG.

Before this change the speed-test service read/wrote
`$XDG_CONFIG_HOME/ags/wifi-speedtest.json` and `wifi-speedtest-last.json`.
Because the deployed `config/ags` link points at the installed tag, those paths
resolved **inside the tag**, so every tag bump reset the user's interval,
server mode and last measurement.

The service now owns these paths:

| Purpose | Path | Writer |
| --- | --- | --- |
| Settings | `$XDG_STATE_HOME/ags/wifi-speedtest.json` | bar service |
| Last measurement | `$XDG_STATE_HOME/ags/wifi-speedtest-last.json` | bar service |
| Legacy source | `$XDG_CONFIG_HOME/ags/wifi-speedtest*.json` | read once by migration |

Migration behavior (`services/speedtest-state.ts`,
`migrateLegacySpeedTestState`), run before the first read on every start. It is
a one-time migration per file because the target's existence is the gate:

1. If the XDG state target already exists, the legacy file is ignored. This is
   what makes the migration one-time and ensures a later user edit wins.
2. If the target is absent and the legacy file exists, the bytes are copied and
   the state directory is created on demand. The legacy file is **never**
   deleted or modified — the old tag may be read-only and a rollback to it must
   work.
3. A legacy file that is not a JSON object is not copied; the target stays
   absent so the migration retries after the source is fixed.
4. Failures are logged and never block startup; defaults remain usable.

The tracked `wifi-speedtest.json` at the repo root is an explicit provisioning
**seed default**, not user state. It is never the read/write target after
cutover; deleting it cannot lose a user setting.

`tests/ts/speedtest-state.test.ts` is the tag-bump/persistence proof: it seeds
the old config dir, migrates, deletes that directory (a tag bump or rollback),
creates a fresh empty one, and asserts the interval, server mode and last
measurement survive.

The committed `colors.css` symlink is verified to point at the stable runtime
pointer outside the tag — the app only applies it through `appearance.apply()`
and never writes it. `icons.json` keeps its single `dotfiles-assets` producer,
with provisioning verifying byte equality. Both are install-time checks, not
app code.

Full acceptance lives in `tickets/OPS-001-cutover-state-migration/ticket.md`.

## Local development

The program tuple is `ags-platform` `v1.9.2` / `contracts` `v0.12.0` /
`dotfiles-assets` `v0.12.0` / `dotfiles-runtime` `v1.0.0`. Those tags are
local-only in this run; the local gates use a gitignored symlink under `.dev/`.

```sh
ln -s ../../../ags-platform .dev/ags-platform/v1.9.2   # or use AGS_PLATFORM_DEV
ln -s ../../../contracts .dev/contracts/v0.12.0        # or use CONTRACTS_ROOT
make test          # pure unit + validation suites + symbol check (Node only)
make conformance   # manifest + restart/no-handler + install-time docs + template gate
make drift         # generated contract + shared client <-> contracts drift gate
make typecheck     # LOCAL desktop stack: ags + GIR declarations
make bundle        # LOCAL: `ags bundle app.tsx build/ags-bar.js`
make gates         # all of the above
```

`make test`, `make conformance` and `make drift` are the stock-runner gates.
Typecheck is local and authoritative; CI deliberately has no self-hosted job
(AD-19/AD-23).

Run the app (desktop session; not part of this repo-creation task):

```sh
ags run -d .
ags request popup-close -i ags
```

## Repo layout

```text
app.tsx                  AGS entry point (instance ags, restart mode)
app.manifest.json        identity tuple
bar/                     bar manifest, layout table, desktop-kit bindings, validators
audio/                   audio panel hexagon + validation suites
components/              wifi/bluetooth/battery popups and primitives
settings-panel/          settings overlay
services/                network, bluetooth, power, MPRIS, speedtest services
domains/ kit/ lib/       read models, reactive primitives, generated contract
icons.json               bar icon artifact (generated; install-time verified)
icon-consumer.yaml       authored consumer manifest (slots + panels)
icon-consumer.json       built manifest (generated by scripts/gen-icon-consumer.mjs)
consumer-registry.json   built code registry (generated from bar/consumer-registry.ts)
overlays.ts              overlay registration
style.css                app-only stylesheet (the kit sheet is applied first)
tests/                   pure unit, validation, symbol, conformance, drift
tickets/                 LIFECYCLE, INDEX, _template, this repo's tickets
scripts/worktree-guard.sh
.github/workflows/ci.yml stock-runner CI (make ci)
```

## Consumer surfaces / cutover

`ags-apps` REQ-015, `dotfiles-v3`, `dotfiles-provision` and
`dotfiles-runtime` own the host-side cutover: the app-list entry, the
`config/ags` link, the restart lane, autostart and the launch lock. This repo
does not provision or edit those repos; it proves only the app-side contract.
No GUI or host changes are part of this extraction.
