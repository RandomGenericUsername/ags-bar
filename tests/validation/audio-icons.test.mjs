#!/usr/bin/env node
// Icon-variant gate: every volume variant the code can request must exist in
// icons.json, on the surface the control sits on.
//
// Added 2026-10-07 after a real defect that no other gate could see. The app
// rows built their mute/level glyph as:
//
//     `system-${level < 0.34 ? "low" : level < 0.67 ? "medium" : "high"}`
//
// but the registry's variants are lowest/low/medium/MAX/muted -- there is no
// `system-high`. For any volume >= 67% (i.e. almost always) icon() returned
// undefined, setImageOnce skips falsy paths, and the image never updated. Every
// row therefore showed whatever it first drew: the muted glyph, permanently.
// It muted correctly, so it looked like a state bug, not a naming bug.
//
// A missing icon name fails silently by construction, so it needs a mechanical
// check rather than care. This asserts the vocabulary in levels.ts's
// levelVariant() -- the shared source used by the panel, the settings Sound card
// and the VolumeSlider -- resolve to real files.
//
// Static, no desktop stack needed.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const AGS = resolve(HERE, "../..");

const icons = JSON.parse(readFileSync(join(AGS, "icons.json"), "utf8"));
const stateSrc = readFileSync(join(AGS, "audio/presentation/levels.ts"), "utf8");

// The vocabulary the shared helper can produce. Read from the source rather
// than restated, so adding a case there without shipping art fails here.
const helper = stateSrc.slice(stateSrc.indexOf("export function levelVariant"));
const returned = [...helper.matchAll(/return "([a-z]+)"/g)].map((m) => m[1]);
assert.ok(returned.length >= 4, `could not read levelVariant's vocabulary (got ${returned.join(",")})`);

const volume = icons.volume;
assert.ok(volume?.variants, "icons.json has no volume group");

const available = new Set(volume.variants.map((v) => v.name));
// REQ-028 / REQ-149: the `system-*` rows are retired. The surface is the
// address dimension now: the panel draws the dark-glass drawing of the SAME
// row, so the vocabulary is the bare row name.
const expected = returned;

const missing = expected.filter((name) => !available.has(name));
assert.deepEqual(
  missing,
  [],
  `levelVariant() can request variants that do not exist in icons.json: ${missing.join(", ")}. ` +
    `Available: ${[...available].sort().join(", ")}. ` +
    "A missing icon resolves to nothing and the image silently keeps its previous glyph."
);

// The specific historical defect, pinned. The retired convention must not come
// back: every level row is addressed by its bare name plus a surface.
assert.ok(
  !available.has("system-high"),
  "system-high now exists -- the vocabulary and the art have converged; remove this note"
);
assert.deepEqual(
  [...available].filter((name) => name.startsWith("system-")),
  [],
  "the volume group still carries retired system-* rows"
);
assert.ok(
  volume.serves?.includes("dark-glass") && volume.serves?.includes("wallpaper"),
  "the volume group must serve both the bar and the panel surface"
);

// App icons, same failure mode. The row picks its app icon from the app's
// canonical name, so every name the process-binary vocabulary can produce must
// exist as an app-icons variant. Chrome's binary is "chrome" while the registry
// ships "google-chrome"; the row asked for a missing icon and rendered the
// initial letter "G" instead of the Chrome mark.
const canonicalModule = await import(join(AGS, "audio/domain/audio-model.ts"));
const appIcons = new Set((icons["app-icons"]?.variants ?? []).map((v) => v.name));
assert.ok(appIcons.size > 0, "icons.json has no app-icons group");

const BINARIES = ["chrome", "chromium", "google-chrome", "firefox", "tidal-hifi"];
const unresolved = BINARIES.filter((binary) => {
  const canonical = canonicalModule.canonicalAppKey(binary);
  return !appIcons.has(canonical);
});
assert.deepEqual(
  unresolved,
  [],
  `canonicalAppKey() maps these binaries to app-icons names that do not exist: ${unresolved.join(", ")}. ` +
    `The row would render an initial letter instead of the app mark.`
);

// The ONE media family (dotfiles-assets v1.5.0). The play/pause button reads
// the `filled` rows; every other transport glyph reads the bare rows. An icon
// name the code requests that has no art resolves to nothing and the widget
// silently keeps its previous glyph — the failure mode this file catches.
const media = icons.media;
assert.ok(media?.variants, "icons.json has no media group");
const mediaNames = new Set(media.variants.map((v) => v.name));
assert.deepEqual(
  ["play", "pause", "play-filled", "pause-filled", "previous", "next", "shuffle", "repeat"].filter(
    (name) => !mediaNames.has(name),
  ),
  [],
  `media must define the transport rows; available: ${[...mediaNames].sort().join(", ")}`
);

const transportSrc = readFileSync(join(AGS, "audio/ui/controls.tsx"), "utf8");
const playUses = [...transportSrc.matchAll(/icon\("media", playing\(\) \? "pause-filled" : "play-filled"/g)].length;
assert.equal(
  playUses,
  1,
  `the filled play/pause rows must be requested at exactly one call site; found ${playUses}`
);
const previousUses = [...transportSrc.matchAll(/icon\("media", "previous"/g)].length;
const nextUses = [...transportSrc.matchAll(/icon\("media", "next"/g)].length;
assert.equal(previousUses, 1, `media must serve exactly one previous glyph; found ${previousUses}`);
assert.equal(nextUses, 1, `media must serve exactly one next glyph; found ${nextUses}`);

// The microphone selector's resting glyph (add-system-icon-variants). The
// generic DeviceSelector's fallback is the volume group's `low` row; the input
// selector must override it with a real microphone variant or the glyph
// resolves to nothing and stays blank. (The old `system-low`/`system-mic-on`
// names are retired by REQ-028; the trap is the same, the names are not.)
const microphone = icons.microphone;
assert.ok(microphone?.variants, "icons.json has no microphone group");
const micNames = new Set(microphone.variants.map((v) => v.name));
assert.deepEqual(
  ["mic-on", "mic-off"].filter((name) => !micNames.has(name)),
  [],
  `microphone must define mic-on/mic-off; available: ${[...micNames].sort().join(", ")}`
);
const popupSrc = readFileSync(join(AGS, "audio/AudioPopup.tsx"), "utf8");
assert.ok(
  popupSrc.includes('fallbackVariant="mic-on"'),
  "the Input DeviceSelector must pass fallbackVariant=\"mic-on\" (not system-low)"
);

console.log(
  `audio-icons: PASS (${expected.length} level variant(s), ${BINARIES.length} app binary(ies) resolve, ` +
    `${playUses} filled play/pause call site(s), microphone fallback pinned)`
);
