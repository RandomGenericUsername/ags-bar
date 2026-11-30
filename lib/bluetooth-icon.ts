/**
 * Bluetooth state-key vocabulary. PURE (no GTK, no AGS, no I/O).
 *
 * The bar indicator and the layout descriptor must emit the SAME key, so the
 * ternary lives here once instead of in either caller.
 *
 * NOTE the keys: `bluetooth-on` / `bluetooth-off`, NOT bare `on` / `off`.
 * YAML 1.1 resolves a bare `on:`/`off:` key to a boolean, so the manifest comes
 * out of the parser with `True`/`False` keys and every lookup would miss
 * silently. Do not "simplify" these to match the variant names.
 */
export function bluetoothStateKey(powered: boolean): string {
  return powered ? "bluetooth-on" : "bluetooth-off"
}
