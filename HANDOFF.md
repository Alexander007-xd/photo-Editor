# Handoff

## Current phase
Phase 3 completed — ready for Phase 4 (Crop, presets, library)

## Done
- Phase 0: Setup
- Phase 1: Data layer and state
- Phase 2: Open image and GPU basics
- Phase 3: Full colour tools
  - 3.1 `curves.ts` monotone interpolation to 256 lookup; CurveEditor component
  - 3.2 HSL maths in `colorMath.ts`, shader stage 6, HslPicker panel
  - 3.3 Curves shader stage 7 (lookup texture upload per change)
  - 3.4 3-way grading maths and shader stage 8, ColorWheel panel
  - 3.5 `lut.ts` .cube parser (1D rejected, 3D size 2 to 65), 3D texture, stage 9, LUT panel, `list_luts`, `read_lut`, `import_lut`
  - 3.6 Vignette (stage 10), histogram (`histogram.ts`, drawn from preview pixels), before/after toggle

## Next task
- Phase 4, task 4.1: Crop maths and geometry stage (crop, straighten, rotate90, flip) and Crop panel with on-canvas overlay

## Open problems / decisions needed
- (none)

## Notes for next session
- All 95 TS tests and 15 Rust tests passing.
- Phase 3 is fully complete.
- Next: Phase 4 task 4.1 (Crop, straighten, rotate/flip geometry and UI overlay).
