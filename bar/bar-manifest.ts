/**
 * The bar manifest (spine AD-14; ags-bar-validation; REQ-154).
 *
 * The bar's capabilities and icon groups as PURE DATA: no GJS, no GTK, no AGS,
 * no JSX. Both the bar (lenient, at startup) and the `ags-bar-validate` install
 * gate (strict, in provisioning) consume these same declarations through
 * `validateLayout` + `validateIcons` — one rule set, two enforcements (AD-15).
 *
 * PURITY CONTRACT: no `gi://` and no `ags` import may appear here (the file is
 * imported by the stock-runner test suite and by the plain-`node`
 * `validate-cli.ts`). The icon-group table is a GENERATED data module
 * (`bar/bar-manifest.generated.ts`) produced by
 * `node scripts/gen-bar-manifest.mjs`; the generator walks the layout/panel
 * tables and the bundled `icons.json`, and `--check` fails if the table drifts.
 * Do not hand-edit the generated table (REQ-154).
 */

import { CAPABILITIES, type CapabilityDecl } from "./capabilities.ts"
import { ICON_GROUPS } from "./bar-manifest.generated.ts"

/** Re-exported: the validator and tests import the capability type here. */
export type { CapabilityDecl }

/**
 * An `icons.json` group the bar draws glyphs from.
 *
 * `states` is the CLOSED set of `bar_mappings.states` keys the bar depends on
 * for this group. A group with a non-empty list declares states, so every
 * listed key must map to a variant that exists — otherwise `missing-icon-key`
 * (AD-15). Groups the bar addresses by variant directly (launchers, the tray
 * override, the transport glyphs) carry an empty list and are exempt from the
 * state-key check — but not from the group-existence check (REQ-154).
 */
export interface IconGroupDecl {
  readonly name: string
  readonly states: readonly string[]
}

/** The whole declaration surface the validators run over. */
export interface BarManifest {
  readonly capabilities: readonly CapabilityDecl[]
  readonly iconGroups: readonly IconGroupDecl[]
}

export { CAPABILITIES, ICON_GROUPS }

export const BAR_MANIFEST: BarManifest = {
  capabilities: CAPABILITIES,
  iconGroups: ICON_GROUPS,
}
