---
id: VFX-001
title: "Display slider min 0 (brightness can be zero) - v0.6.44"
kind: bug
status: in-progress
lane: direct
links: { openspec: none, bmad: none }
worktree: .worktrees/VFX-001/
branch: ticket/VFX-001-display-slider-min
---

# Display slider min 0

The settings-panel Display slider declared `min: 1` while the brightness
reading starts at 0 (the lazy poll only runs while the settings surface is
visible). The emitted descriptor therefore carried value 0 outside its own
declared [1,100] range, and the workbench rejected the whole descriptor
("panels[0].sections[3].elements[0].value must be a number in [1, 100]").

Brightness can legitimately be 0; the slider's declared min is now 0.
