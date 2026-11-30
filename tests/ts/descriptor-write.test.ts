import assert from "node:assert/strict"
import { test } from "node:test"
import {
  atomicTempPath,
  atomicWriteJson,
  atomicWriteText,
  barLayoutPath,
  type AtomicFileSystem,
} from "../../bar/descriptor-write.ts"

/**
 * REQ-029: the descriptor is written as one complete document.
 *
 * The sequence the workbench relies on is mkdir → temp write → rename over the
 * target. These tests pin that order, the sibling temp path, and the cleanup
 * path on failure (the previous document must survive a failed write).
 */

interface Recorder extends AtomicFileSystem {
  readonly calls: string[]
}

function recorder(failAt?: "write" | "rename"): {
  io: Recorder
  files: Map<string, string>
} {
  const files = new Map<string, string>()
  const calls: string[] = []
  const io: Recorder = {
    calls,
    mkdirp(dir) {
      calls.push(`mkdirp ${dir}`)
    },
    write(path, text) {
      calls.push(`write ${path}`)
      if (failAt === "write") throw new Error("synthetic write failure")
      files.set(path, text)
    },
    rename(from, to) {
      calls.push(`rename ${from} ${to}`)
      if (failAt === "rename") throw new Error("synthetic rename failure")
      const text = files.get(from)
      if (text === undefined) throw new Error("temp file missing")
      files.delete(from)
      files.set(to, text)
    },
    remove(path) {
      calls.push(`remove ${path}`)
      files.delete(path)
    },
  }
  return { io, files }
}

test("the descriptor path is $XDG_STATE_HOME/ags/bar-layout.json", () => {
  assert.equal(
    barLayoutPath("/home/me/.local/state"),
    "/home/me/.local/state/ags/bar-layout.json",
  )
  assert.equal(barLayoutPath("/home/me/.local/state/"), "/home/me/.local/state/ags/bar-layout.json")
})

test("a write creates the directory, writes a sibling temp, then renames", () => {
  const { io, files } = recorder()
  const path = "/state/ags/bar-layout.json"
  atomicWriteText(path, "{}", io)

  assert.deepEqual(io.calls, [
    "mkdirp /state/ags",
    `write ${atomicTempPath(path)}`,
    `rename ${atomicTempPath(path)} ${path}`,
  ])
  assert.equal(atomicTempPath(path), `${path}.tmp`)
  assert.equal(files.get(path), "{}")
  assert.equal(files.has(atomicTempPath(path)), false)
})

test("a failed write removes the temp file and leaves the target untouched", () => {
  const { io, files } = recorder("write")
  files.set("/state/ags/bar-layout.json", "previous")
  assert.throws(() => atomicWriteText("/state/ags/bar-layout.json", "next", io), /write failure/)
  assert.equal(files.get("/state/ags/bar-layout.json"), "previous")
  assert.equal(io.calls.at(-1), "remove /state/ags/bar-layout.json.tmp")
})

test("a failed rename removes the temp file and re-throws", () => {
  const { io, files } = recorder("rename")
  files.set("/state/ags/bar-layout.json", "previous")
  assert.throws(() => atomicWriteText("/state/ags/bar-layout.json", "next", io), /rename failure/)
  assert.equal(files.get("/state/ags/bar-layout.json"), "previous")
  assert.equal(files.has(atomicTempPath("/state/ags/bar-layout.json")), false)
})

test("JSON is written with a trailing newline and round-trips", () => {
  const { io, files } = recorder()
  const value = { version: 1, bar: [{ kind: "workspaces", inert: true }] }
  atomicWriteJson("/state/ags/bar-layout.json", value, io)
  const text = files.get("/state/ags/bar-layout.json")
  assert.ok(text !== undefined)
  assert.ok(text.endsWith("\n"))
  assert.deepEqual(JSON.parse(text), value)
})
