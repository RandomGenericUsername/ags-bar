import assert from "node:assert/strict"
import { test } from "node:test"
import {
  lintConsumerNames,
  readConsumerManifest,
  type ConsumerManifest,
} from "ags-platform/ports/consumer-manifest"
import {
  ACTION_FNS,
  DEV_LAUNCH_KITTY,
  DEV_LAUNCH_SCRIPT,
  devLaunchArgv,
  devLaunchLabel,
  findAction,
} from "../../bar/consumer-registry.ts"
import {
  createPanelActionRunner,
  panelActionTargets,
} from "../../bar/manifest-actions.ts"
import { CONSUMER_MANIFEST, CONSUMER_REGISTRY } from "./fixtures/consumer.ts"

/**
 * REQ-158: manifest-declared actions.
 *
 * The manifest only NAMES a handler; the registry owns it and the live host
 * supplies the executor. These tests pin the generic host path — a
 * manifest-only panel with a standard button — the missing-handler no-op, and
 * the exact devLaunch argv (no interpolation).
 */

const ACTION_PANEL_ID = "panel-manifest-action"
const ACTION_BUTTON_ID = "panel-manifest-action-dev"
const ACTION_TEXT = "Run the manifest action"

interface ActionPanelOptions {
  readonly action?: string
  readonly text?: string
}

/** A legal manifest-only panel whose button declares an action. */
function withActionPanel(
  base: ConsumerManifest,
  options: ActionPanelOptions = {},
): ConsumerManifest {
  const action = options.action ?? "devLaunch"
  const draft = JSON.parse(JSON.stringify(base)) as {
    slots: unknown[]
    panels: unknown[]
  }
  draft.slots.push({
    id: "bar-manifest-action",
    group: "settings",
    surface: "wallpaper",
    variant: "default",
    size: 28,
  })
  draft.panels.push({
    id: ACTION_PANEL_ID,
    label: "Manifest action",
    trigger: {
      slot: "bar-manifest-action",
      open: `${ACTION_PANEL_ID}Open`,
    },
    elements: [
      {
        kind: "section-header",
        id: "panel-manifest-action-header",
        text: "Manifest action",
      },
      {
        kind: "button",
        id: ACTION_BUTTON_ID,
        group: "settings",
        surface: "dark-glass",
        variant: "default",
        ...(options.text === undefined ? {} : { text: options.text }),
        action,
      },
    ],
  })
  return readConsumerManifest(draft)
}

function panel(manifest: ConsumerManifest, id: string) {
  const found = manifest.panels.find((entry) => entry.id === id)
  assert.ok(found !== undefined, `${id} missing from the manifest`)
  return found
}

test("a manifest-only button's action invokes the registered handler", () => {
  const manifest = withActionPanel(CONSUMER_MANIFEST, { text: ACTION_TEXT })
  const target = panel(manifest, ACTION_PANEL_ID)

  const calls: string[][] = []
  const run = createPanelActionRunner(target, {
    exec: (argv) => calls.push([...argv]),
    warn: () => assert.fail("a registered action must not warn"),
  })

  run(ACTION_BUTTON_ID)

  assert.deepEqual(calls, [
    [
      DEV_LAUNCH_KITTY,
      "--hold",
      "-e",
      "sh",
      "-c",
      DEV_LAUNCH_SCRIPT,
      "sh",
      ACTION_TEXT,
    ],
  ])
})

test("the panel action targets carry the element id, name and text", () => {
  const target = panel(
    withActionPanel(CONSUMER_MANIFEST, { text: ACTION_TEXT }),
    ACTION_PANEL_ID,
  )
  assert.deepEqual([...panelActionTargets(target)], [
    [ACTION_BUTTON_ID, { name: "devLaunch", text: ACTION_TEXT }],
  ])
})

test("a missing handler is a no-op with one warning", () => {
  const manifest = withActionPanel(CONSUMER_MANIFEST, {
    action: "notRegisteredAction",
    text: ACTION_TEXT,
  })
  const target = panel(manifest, ACTION_PANEL_ID)

  const warned = new Set<string>()
  const warnings: string[] = []
  let execs = 0
  const run = createPanelActionRunner(target, {
    exec: () => {
      execs += 1
    },
    warn: (message) => warnings.push(message),
    warned,
  })

  run(ACTION_BUTTON_ID)
  run(ACTION_BUTTON_ID)

  assert.equal(execs, 0, "an unknown action must not execute anything")
  assert.equal(warnings.length, 1, "the missing handler warns exactly once")
  assert.match(warnings[0]!, /no registered action "notRegisteredAction"/)

  // The bundled-manifest path is already protected: the name is a lint issue.
  const issues = lintConsumerNames(manifest, CONSUMER_REGISTRY)
  assert.ok(
    issues.some((issue) =>
      issue.message.includes('action "notRegisteredAction"'),
    ),
    "an unregistered action name must be a build/test failure",
  )
})

test("the consumer registry carries devLaunch", () => {
  assert.ok(CONSUMER_REGISTRY.actions.includes("devLaunch"))
  assert.equal(typeof ACTION_FNS.devLaunch, "function")
  assert.equal(typeof findAction("devLaunch"), "function")
  assert.equal(findAction("notRegisteredAction"), undefined)
})

test("the devLaunch argv is the exact fixed, non-interpolated form", () => {
  const text = 'hello; $(touch /tmp/pwned) "quoted" && echo'
  const argv = devLaunchArgv(text)

  assert.deepEqual(argv, [
    "/usr/bin/kitty",
    "--hold",
    "-e",
    "sh",
    "-c",
    'printf "%s\n" "$1"; sleep 5',
    "sh",
    text,
  ])
  assert.equal(DEV_LAUNCH_KITTY, "/usr/bin/kitty")
  assert.equal(DEV_LAUNCH_SCRIPT, 'printf "%s\n" "$1"; sleep 5')
  assert.equal(argv.length, 8, "the label is ONE argv element")
  assert.equal(argv[7], text)
  assert.equal(
    DEV_LAUNCH_SCRIPT.includes(text),
    false,
    "manifest text must never enter the shell script",
  )
})

test("devLaunch falls back to the element id when no text is declared", () => {
  assert.equal(devLaunchLabel({ elementId: ACTION_BUTTON_ID }), ACTION_BUTTON_ID)
  assert.equal(
    devLaunchLabel({ elementId: ACTION_BUTTON_ID, text: "" }),
    ACTION_BUTTON_ID,
  )
  assert.equal(devLaunchLabel({ elementId: ACTION_BUTTON_ID, text: "Open" }), "Open")

  const target = panel(withActionPanel(CONSUMER_MANIFEST), ACTION_PANEL_ID)
  const calls: string[][] = []
  createPanelActionRunner(target, {
    exec: (argv) => calls.push([...argv]),
    warn: () => assert.fail("devLaunch is registered"),
  })(ACTION_BUTTON_ID)

  assert.equal(calls.length, 1)
  assert.equal(calls[0]![7], ACTION_BUTTON_ID)
})
