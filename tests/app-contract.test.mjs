// ---------------------------------------------------------------------------
// Manifest + restart + template conformance for the ags-bar extraction
// (AD-26/AD-27/AD-30/AD-33/AD-36/AD-37).
//
// This is the repo-local gate the standalone contract requires:
//   1. `app.manifest.json` is schema-valid and carries the bar identity;
//   2. app.tsx / the window / style agree with that identity;
//   3. the request handler surface survives the move and no live
//      palette-refresh handler was introduced;
//   4. install-time artifacts (colors.css, icons.json) and writable
//      wifi-speedtest state are documented and stay outside app writes;
//   5. the shared dev-flow template is present and the platform's own
//      `checkAppRepo` template gate passes;
//   6. the contracts v0.12.0 manifest schema and the v1.2.0/v0.12.0 Makefile
//      pins agree.
//
// Run from the repo root:  make conformance
// ---------------------------------------------------------------------------

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, lstatSync, readFileSync, readlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAgsAppManifest } from "ags-platform/ports/app-manifest";
import {
  checkAppRepoAt,
  formatAppConformanceReport,
} from "ags-platform/conformance/app-conformance";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const IDENTITY = {
  schemaVersion: 1,
  app: "bar",
  instance: "ags",
  configDir: "ags",
  mode: "restart",
  holdsUnsavedState: false,
};

const REQUEST_COMMANDS = [
  "popup-close",
  "settings-close",
  "audio-panel-open",
  "tray-open",
  "audio-panel-debug",
];

function readText(...parts) {
  return readFileSync(join(ROOT, ...parts), "utf8");
}

function findContractsRoot() {
  const override = process.env.CONTRACTS_ROOT;
  if (override) return override;
  let dir = ROOT;
  for (let i = 0; i < 8; i += 1) {
    dir = dirname(dir);
    if (existsSync(join(dir, "contracts", "schemas", "ags-app-manifest.schema.json"))) {
      return join(dir, "contracts");
    }
  }
  return null;
}

// ── 1. Manifest identity ───────────────────────────────────────────────────

test("the manifest is schema-valid and carries the bar restart identity", () => {
  const parsed = parseAgsAppManifest(readText("app.manifest.json"));
  assert.equal(parsed.ok, true, JSON.stringify(parsed.issues ?? []));
  assert.deepEqual(parsed.manifest, IDENTITY);
  assert.equal(parsed.manifest.mode, "restart");
  assert.equal(parsed.manifest.holdsUnsavedState, false);
});

test("the manifest agrees with app.tsx, the window and the stylesheet", () => {
  const app = readText("app.tsx");
  assert.match(app, /instanceName:\s*"ags"/);
  assert.match(readText("bar", "Bar.tsx"), /name="bar"/);
  // The bar shell's declarations live in the shared desktop kit's stylesheet
  // (REQ-030); app.tsx imports it. The bar's own sheet keeps app-only surfaces.
  assert.match(app, /ags-platform\/kit\/desktop\/style\.css/);
  assert.match(readText("bar", "Bar.tsx"), /class="bar"/);
  assert.equal(JSON.parse(readText("package.json")).name, "ags-bar");
});

test("the repo root is the app package", () => {
  assert.ok(existsSync(join(ROOT, "app.tsx")));
  assert.ok(existsSync(join(ROOT, "app.manifest.json")));
  assert.ok(!existsSync(join(ROOT, "bar", "app.tsx")));
});

// ── 2. Restart mode and the preserved request surface ──────────────────────

test("the bar keeps its complete request handler surface", () => {
  const app = readText("app.tsx");
  assert.match(app, /requestHandler\(argv:\s*string\[\],\s*res:/);
  for (const command of REQUEST_COMMANDS) {
    assert.ok(app.includes(`"${command}"`), `missing request command: ${command}`);
  }
  assert.match(app, /res\(`unknown request: \$\{argv\.join\(" "\)\}`\)/);
  // Esc must dismiss every overlay, not only the settings panel.
  for (const close of [
    "closeSettings()",
    "closeBluetoothPopup()",
    "closeAudio()",
    "closeWifiPopup()",
    "closeBatteryPopup()",
  ]) {
    assert.ok(app.includes(close), `popup-close no longer calls ${close}`);
  }
  const overlays = readText("overlays.ts");
  for (const id of ["wifi", "bluetooth", "battery", "settings", "audio"]) {
    assert.match(overlays, new RegExp(`id:\\s*"${id}"`), `overlay ${id} is not registered`);
  }
});

test("the bar is restart with no live appearance-refresh handler", () => {
  const app = readText("app.tsx");
  assert.doesNotMatch(app, /PALETTE_REFRESH_COMMAND/);
  assert.doesNotMatch(app, /createPaletteRefreshHandler/);
  assert.doesNotMatch(app, /ags-platform\/ports\/palette-refresh/);
  assert.doesNotMatch(app, /palette-refresh/);
  // v3 live apps answer `appearance-refresh`; this bar is restart-only.
  assert.doesNotMatch(app, /APPEARANCE_REFRESH_COMMAND/);
  assert.doesNotMatch(app, /createAppearanceRefreshHandler/);
  assert.doesNotMatch(app, /ags-platform\/ports\/appearance-refresh/);
  assert.doesNotMatch(app, /appearance-refresh/);
  // Appearance is applied once at startup; no wallpaper-driven palette path.
  assert.match(app, /appearance\.apply\(\)/);
  assert.doesNotMatch(app, /wallpaper\.state/);
});

test("app startup keeps the bar windows and the debug surface", () => {
  const app = readText("app.tsx");
  assert.match(app, /for \(const monitor of app\.get_monitors\(\)\)/);
  assert.match(app, /addWindow\(Bar\(monitor, audio, stateSource\)\)/);
  assert.match(app, /addWindow\(SettingsCatcher\(primary\)\)/);
  assert.match(app, /addWindow\(AudioPopup\(primary, audio\)\)/);
  assert.match(app, /panel-debug\.json/);
});

// ── 3. Install-time concerns and writable state ────────────────────────────

test("colors.css is the committed runtime pointer symlink", () => {
  const colorsPath = join(ROOT, "colors.css");
  assert.equal(
    lstatSync(colorsPath).isSymbolicLink(),
    true,
    "colors.css must be committed as a symlink, never a palette copy",
  );
  const target = readlinkSync(colorsPath);
  // AD-37 + the engine's barPalettePointer contract: the tag points at the
  // runtime-owned current palette, outside the immutable install dir.
  assert.match(
    target,
    /dotfiles\/current\/colors\.gtk\.css$/,
    "colors.css must point at <state>/dotfiles/current/colors.gtk.css",
  );
  assert.ok(
    !target.startsWith(ROOT),
    "colors.css must not point inside the immutable tag",
  );
  const app = readText("app.tsx");
  assert.match(app, /appearance\.apply\(\)/);
  // Provisioning verifies the pointer outside the tag; the app only applies it
  // through the Appearance port and must never write it.
  assert.doesNotMatch(app, /file_set_contents\([^)]*colors\.css/);
  const readme = readText("README.md");
  assert.match(readme, /colors\.css/);
  assert.match(readme, /XDG_CONFIG_HOME\/ags\/colors\.css/);
  assert.match(readme, /install time/i);
  assert.match(readme, /stable runtime-owned pointer/);
});

test("icons.json is the bar artifact and stays valid JSON", () => {
  const icons = JSON.parse(readText("icons.json"));
  assert.ok(icons["app-icons"], "icons.json lost its app-icons group");
  assert.ok(icons.volume, "icons.json lost its volume group");
  // AD-37: one producer (the pinned dotfiles-assets tuple); provisioning
  // verifies byte equality and the app neither authors nor writes it.
  assert.doesNotMatch(readText("app.tsx"), /icons\.json/);
  const readme = readText("README.md");
  assert.match(readme, /icons\.json/);
  assert.match(readme, /dotfiles-assets/);
  assert.match(readme, /provisioning verifies/i);
  assert.match(readme, /byte equality/i);
});

test("wifi-speedtest writable state is XDG state with a one-time legacy migration", () => {
  const service = readText("services", "speedtest-service.ts");
  const state = readText("services", "speedtest-state.ts");

  // Writable targets come from the XDG STATE root. The config dir is where the
  // installed tag lives, so it is only ever a migration source.
  assert.match(
    service,
    /speedTestStatePaths\(\s*GLib\.get_user_state_dir\(\),\s*GLib\.get_user_config_dir\(\),\s*\)/,
  );
  assert.match(service, /const configPath = statePaths\.configPath/);
  assert.match(service, /const lastRunPath = statePaths\.lastRunPath/);
  assert.doesNotMatch(service, /get_user_config_dir\(\)\}\/ags\/wifi-speedtest\.json/);
  assert.doesNotMatch(service, /get_user_config_dir\(\)\}\/ags\/wifi-speedtest-last\.json/);

  // Migration runs before the first read, is idempotent, and never writes the
  // legacy location.
  assert.match(service, /migrateLegacyState\(\)\s*\n\s*const c = loadConfig\(\)/);
  assert.match(service, /migrateLegacySpeedTestState\(statePaths, stateFs\)/);
  assert.match(state, /stateDir = `\$\{stateHome\}\/ags`/);
  assert.match(state, /legacyConfigPath: `\$\{legacyDir\}\/wifi-speedtest\.json`/);
  assert.match(state, /legacyLastRunPath: `\$\{legacyDir\}\/wifi-speedtest-last\.json`/);

  // The tracked file is an explicit provisioning seed, never a read/write target.
  assert.equal(existsSync(join(ROOT, "wifi-speedtest-last.json")), false);
  assert.ok(existsSync(join(ROOT, "wifi-speedtest.json")), "seed default is missing");
  const seed = JSON.parse(readText("wifi-speedtest.json"));
  assert.equal(seed.interval_ms, 900000);
  assert.equal(seed.run_on_connect, true);
  assert.equal(seed.server_mode, "auto");

  // The tag-bump proof exists and is part of `make test`.
  assert.ok(
    existsSync(join(ROOT, "tests", "ts", "speedtest-state.test.ts")),
    "tag-bump/persistence test is missing",
  );

  const readme = readText("README.md");
  assert.match(readme, /Cutover state migration \(wifi-speedtest\)/);
  assert.match(readme, /XDG_STATE_HOME\/ags/);
  assert.match(readme, /tag bump/i);
  assert.match(readme, /one-time migration/i);
  assert.match(readme, /seed default/);
  assert.match(readme, /tests\/ts\/speedtest-state\.test\.ts/);

  const ticket = readText(
    "tickets",
    "OPS-001-cutover-state-migration",
    "ticket.md",
  );
  assert.match(ticket, /wifi-speedtest\.json/);
  assert.match(ticket, /XDG_STATE_HOME/);
  assert.match(ticket, /tag-bump test/i);
});

test("the audio stylesheet is applied from the deployed config dir", () => {
  const app = readText("app.tsx");
  assert.match(app, /get_user_config_dir\(\)\}\/ags\/audio\/audio-panel\.css/);
});

// ── 4. Repository template + platform conformance ──────────────────────────

test("the platform template gate passes for this repo", () => {
  const report = checkAppRepoAt(ROOT);
  assert.equal(report.ok, true, formatAppConformanceReport(report, ROOT));
});

test("the standalone dev-flow files are present", () => {
  for (const path of [
    "AGENTS.md",
    "README.md",
    "Makefile",
    "app.tsx",
    "app.manifest.json",
    "tsconfig.app.json",
    "scripts/worktree-guard.sh",
    "tickets/LIFECYCLE.md",
    "tickets/INDEX.md",
    "tickets/_template/requirement.md",
    "tests/app-contract.test.mjs",
    "tests/contract-drift.mjs",
    ".github/workflows/ci.yml",
  ]) {
    assert.ok(existsSync(join(ROOT, path)), `${path} is missing`);
  }
});

test("the contracts v0.12.0 manifest schema agrees with the platform", () => {
  const contractsRoot = findContractsRoot();
  assert.notEqual(contractsRoot, null, "cannot find contracts (set CONTRACTS_ROOT)");
  const schema = JSON.parse(
    readFileSync(join(contractsRoot, "schemas", "ags-app-manifest.schema.json"), "utf8"),
  );
  assert.equal(schema.properties.schemaVersion.const, 1);
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(
    [...schema.required].sort(),
    ["app", "configDir", "holdsUnsavedState", "instance", "mode", "schemaVersion"],
  );
  assert.equal(
    schema.allOf[0].then.properties.holdsUnsavedState.const,
    false,
    "restart stays invalid when holdsUnsavedState is true",
  );
});

test("the Makefile pins the v1.9.0 platform / v0.12.0 contracts tuple", () => {
  const makefile = readText("Makefile");
  assert.match(makefile, /^AGS_PLATFORM_VERSION := v1\.9\.0$/m);
  assert.match(makefile, /^CONTRACTS_VERSION := v0\.12\.0$/m);
  assert.match(makefile, /^BUNDLE_FILE := build\/ags-bar\.js$/m);
});
