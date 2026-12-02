/**
 * The repo's BUILT consumer artifacts, loaded for the pure tests.
 *
 * The app imports `icon-consumer.json` directly; the tests read the same file
 * from disk and validate it with the platform readers, so the JSON the app
 * ships is exactly what the suite pins (`make consumer-check` is the drift
 * gate). Nothing here imports the app's SIGL/GLib loader (`bar/consumer.ts`),
 * which keeps the suite runnable on a stock runner.
 */

import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  readConsumerManifest,
  readConsumerRegistry,
  type ConsumerManifest,
  type ConsumerRegistry,
} from "ags-platform/ports/consumer-manifest"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..")

function readJson(name: string): unknown {
  return JSON.parse(readFileSync(join(ROOT, name), "utf8")) as unknown
}

/** The built manifest (`icon-consumer.json`), shape-validated. */
export const CONSUMER_MANIFEST: ConsumerManifest = readConsumerManifest(
  readJson("icon-consumer.json"),
)

/** The built code registry (`consumer-registry.json`), shape-validated. */
export const CONSUMER_REGISTRY: ConsumerRegistry = readConsumerRegistry(
  readJson("consumer-registry.json"),
)

/** The pinned corpus projection (`icons.json`). */
export function iconsArtifact(): Readonly<Record<string, unknown>> {
  return readJson("icons.json") as Readonly<Record<string, unknown>>
}
