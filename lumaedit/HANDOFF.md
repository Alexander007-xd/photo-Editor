# Handoff

## Current phase
Phase 4 in progress — 4.1, 4.2, and 4.4 are complete. Task 4.3 is implemented; its visual check is pending.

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
- Phase 4:
  - 4.1 Crop maths and overlay
  - 4.2 Presets and preset dialog
  - 4.4 Debounced sidecar autosave, flush-before-switch/close, and loading saved edits on open

## Next task
- Complete the 4.3 visual check: verify folder thumbnails, selected-photo border, photo switching, and sidecar restoration in the app.
- Then proceed to Phase 5, task 5.1.

## Open problems / decisions needed
- Phase 4 task 4.3 still needs the user's visual check before it can be marked complete.

## Notes for next session
- `npm run test:all`: 124 TypeScript tests and 18 Rust tests pass.
- `npm run lint` and `npm run build` pass.
- Filmstrip thumbnails use the existing folder-list and image-byte commands; photo switching flushes pending edits before loading the selected image and its sidecar.
- The Home button and Ctrl+O now use the native image picker, filtered to JPEG, PNG, and WebP.
- Image opening invokes `createImageBitmap` with the Window receiver; its regression test covers the prior `Illegal invocation` error.
- Fixed the black preview: R32F curve textures are sampled with `texelFetch` plus explicit interpolation instead of unsupported float `LINEAR` filtering. The TS curve reference mirrors the interpolation.
- Verified the production renderer against a known-color image and a complete 256-level grayscale ramp; the source and output pixels matched exactly. Launched the rebuilt desktop executable and confirmed a real photo renders in the editor.
- Rebuilt Windows installers with the image picker and renderer fix: `src-tauri/target/release/bundle/nsis/LumaEdit_0.1.0_x64-setup.exe` (1.49 MiB) and `src-tauri/target/release/bundle/msi/LumaEdit_0.1.0_x64_en-US.msi` (2.18 MiB). The installer itself has not been installed; Phase 7.4 remains incomplete.
- Phase 4.3 visual check is the next action; do not mark it done until verified.
