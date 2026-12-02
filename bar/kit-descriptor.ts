/**
 * The kit descriptor proof (REQ-030; REQ-155).
 *
 * The mapping now lives with the manifest emission (`bar/manifest-descriptor`),
 * because the kit view and the workbench descriptor read the SAME manifest
 * slots. This module stays as the stable import the kit-usage tests use; it
 * re-exports the emitter and adds nothing.
 */

export {
  buildKitDescriptor,
  buildPanelRows,
} from "./manifest-descriptor.ts"
