/**
 * Atomic descriptor write (REQ-029).
 *
 * The workbench reads one complete JSON document. A write must never expose a
 * half-written file, so the sequence is: create the directory, write a sibling
 * temp file, rename it over the target. `rename(2)` within a directory is
 * atomic, so a reader sees either the old document or the new one.
 *
 * The filesystem is injected: the runtime binds `GLib`, and the unit suite
 * binds a recorder that pins the order and the cleanup path. PURE — no `gi://`,
 * no `ags`.
 */

export interface AtomicFileSystem {
  /** Create `dir` and its parents (an existing directory is not an error). */
  mkdirp(dir: string): void
  /** Write `text` to `path` (truncate/replace). */
  write(path: string, text: string): void
  /** Rename `from` over `to` atomically. */
  rename(from: string, to: string): void
  /** Remove `path`; used only to clean a failed temp write. */
  remove(path: string): void
}

/** The temp path beside `path`; same directory, therefore same filesystem. */
export function atomicTempPath(path: string): string {
  return `${path}.tmp`
}

/** `dirname` without Node's `path` module (GJS has no Node builtins). */
function directoryOf(path: string): string {
  const slash = path.lastIndexOf("/")
  if (slash < 0) return "."
  if (slash === 0) return "/"
  return path.slice(0, slash)
}

/**
 * Write `text` atomically. On any failure the temp file is removed (best
 * effort) and the error is re-thrown: the caller logs it and the previous
 * document, if any, is left untouched.
 */
export function atomicWriteText(
  path: string,
  text: string,
  io: AtomicFileSystem,
): void {
  const temp = atomicTempPath(path)
  io.mkdirp(directoryOf(path))
  try {
    io.write(temp, text)
    io.rename(temp, path)
  } catch (error) {
    try {
      io.remove(temp)
    } catch {
      // Best effort: the original failure is the one worth reporting.
    }
    throw error
  }
}

/** Write a JSON document atomically (two-space indent, trailing newline). */
export function atomicWriteJson(
  path: string,
  value: unknown,
  io: AtomicFileSystem,
): void {
  atomicWriteText(path, `${JSON.stringify(value, null, 2)}\n`, io)
}

/** The descriptor's path: `$XDG_STATE_HOME/ags/bar-layout.json`. */
export function barLayoutPath(stateHome: string): string {
  return `${stateHome.replace(/\/+$/, "")}/ags/bar-layout.json`
}
