/**
 * The live executor for manifest actions (REQ-158).
 *
 * The action registry is pure: `devLaunch` builds its fixed argv and asks its
 * injected executor to run it. This module supplies that executor for the app
 * — it checks the executable once and runs the argv without a shell.
 *
 * A missing executable is a quiet no-op with ONE warning, not a crash: this is
 * a dev/test probe, and a machine without kitty should still render the bar.
 * The argv always comes from the registry, never from manifest text.
 */

import { execAsync } from "ags/process"
import GLib from "gi://GLib?version=2.0"

const LOG_PREFIX = "ags-bar: action"

/** Executables already warned about (one warning per program per process). */
const warnedPrograms = new Set<string>()

function executableAvailable(program: string): boolean {
  if (program.includes("/")) {
    return GLib.file_test(program, GLib.FileTest.IS_EXECUTABLE)
  }
  return GLib.find_program_in_path(program) !== null
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message.trim() || error.name
  return String(error)
}

/**
 * Run one registry-built argv.
 *
 * The argv is already fixed by the action handler (constant script, one label
 * argument); this adapter adds no shell and no manifest-controlled executable.
 */
export function runActionArgv(argv: readonly string[]): void {
  const program = argv[0]
  if (program === undefined) return
  if (!executableAvailable(program)) {
    if (warnedPrograms.has(program)) return
    warnedPrograms.add(program)
    console.warn(`${LOG_PREFIX}: ${program} is not executable; skipped`)
    return
  }
  execAsync([...argv]).catch((error: unknown) => {
    console.warn(`${LOG_PREFIX}: launch failed: ${errorMessage(error)}`)
  })
}
