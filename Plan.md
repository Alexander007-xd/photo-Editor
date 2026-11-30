# Build Plan

Legend: [ ] todo, [x] done. Do tasks in order. One phase per session.
Test command everywhere: `npm run test:all`.

## Phase 0: Setup
- [ ] 0.1 Create the Tauri 2 + React + TypeScript (Vite) project with the folder structure from TRD.md
  - Done when: `npm run tauri dev` opens an empty window titled "LumaEdit"
  - Test: n/a
- [ ] 0.2 Add Vitest and `cargo test`, plus the `test:all` and `lint` scripts; pin exact versions
  - Done when: one dummy TS test and one dummy Rust test pass with `npm run test:all`
  - Test: tests/dummy
- [ ] 0.3 Add `src/styles/tokens.css` from UI_Spec.md and a dark empty app shell
  - Done when: window shows the `--bg` colour and the correct font
  - Test: n/a. Visual check.

## Phase 1: Data layer and state
- [ ] 1.1 `src/types/` with every type from Schema.md; `src/state/defaults.ts` with default EditState
  - Done when: defaults match Schema.md exactly
  - Test: defaults.test.ts
- [ ] 1.2 Rust `models.rs` serde structs mirroring Schema.md; sidecar `load_edit` / `save_edit`
  - Done when: JSON round-trip equals the original and a missing sidecar returns None
  - Test: Rust sidecar and serde tests
- [ ] 1.3 `editReducer.ts` with actions to set any field, reset section, reset all, and range clamping
  - Done when: out-of-range values are clamped to Schema ranges
  - Test: editReducer.test.ts
- [ ] 1.4 `history.ts` undo/redo (50 steps, slider drags merge into one step)
  - Done when: undo and redo restore exact states
  - Test: history.test.ts
- [ ] 1.5 `appState.ts` sessionReducer exactly as in AppFlow.md
  - Done when: all listed transitions work and invalid ones are ignored
  - Test: appState.test.ts

## Phase 2: Open image and GPU basics
- [ ] 2.1 Rust commands `open_image_info`, `read_image_bytes`, `list_folder_images`; unsupported file gives a clear error
  - Done when: JPEG/PNG/WebP info is returned; other types are rejected
  - Test: Rust files tests with fixtures
- [ ] 2.2 `renderer.ts`: WebGL2 setup, texture upload (preview downscale to 4096 px), draw with geometry only
  - Done when: a photo shows on the canvas with fit and zoom/pan
  - Test: n/a. Visual check.
- [ ] 2.3 `colorMath.ts` for stages 2 to 5 (white balance, exposure, contrast/tone regions, vibrance/saturation) as pure TS
  - Done when: known input/output pairs match
  - Test: colorMath.test.ts
- [ ] 2.4 `main.frag.glsl` stages 2 to 5 mirroring colorMath; connect Basic panel sliders
  - Done when: sliders change the picture live; at defaults the image is unchanged
  - Test: n/a. Visual check against the TS results on the 64x64 fixture.
- [ ] 2.5 Home view and Editor shell: open button, drag-drop, loading and error states, Ctrl+O
  - Done when: user opens a photo and sees it in Editor
  - Test: sessionReducer already covers states; Visual check.

## Phase 3: Full colour tools
- [x] 3.1 `curves.ts` monotone interpolation to a 256 lookup; CurveEditor component
  - Done when: points add/drag/remove, max 16, identity is exact
  - Test: curves.test.ts
- [x] 3.2 HSL maths in `colorMath.ts`, shader stage 6, HslPicker panel
  - Done when: moving the blue saturation only changes blues
  - Test: colorMath HSL tests; Visual check
- [x] 3.3 Curves shader stage 7 (lookup texture upload per change)
  - Done when: the curve edits change the picture live
  - Test: n/a. Visual check.
- [x] 3.4 3-way grading maths and shader stage 8, ColorWheel panel
  - Done when: tinting shadows only affects dark areas
  - Test: colorMath grading tests; Visual check
- [x] 3.5 `lut.ts` .cube parser (1D rejected, 3D size 2 to 65), 3D texture, stage 9, LUT panel, `list_luts`, `read_lut`, `import_lut`
  - Done when: `identity.cube` leaves the image unchanged; intensity mixes correctly
  - Test: lut.test.ts, Rust luts tests
- [x] 3.6 Vignette (stage 10), histogram (`histogram.ts`, drawn from preview pixels), before/after toggle
  - Done when: histogram updates on slider release; holding `\` shows the original
  - Test: histogram.test.ts

## Phase 4: Crop, presets, library
- [ ] 4.1 Crop maths and geometry stage (crop, straighten, rotate90, flip) and Crop panel with on-canvas overlay
  - Done when: aspect presets constrain the box; flips and rotations are correct
  - Test: crop math tests; Visual check
- [ ] 4.2 Presets: Rust `list_presets`, `save_preset`, `delete_preset`, 8 built-ins, Presets panel, SavePresetDialog
  - Done when: applying a preset never changes crop or ai; built-ins cannot be deleted
  - Test: Rust presets tests, preset apply reducer test
- [ ] 4.3 Filmstrip with thumbnails of folder images; switching photo saves the sidecar first
  - Done when: clicking a thumbnail opens that photo with its saved edits
  - Test: Visual check
- [ ] 4.4 Debounced sidecar autosave and loading saved edits on open
  - Done when: closing and reopening a photo restores the same look
  - Test: sidecar integration test

## Phase 5: Export
- [ ] 5.1 Offscreen full-resolution render (long edge limited to 8192 or MAX_TEXTURE_SIZE), pixel readback
  - Done when: exported pixel size equals the crop size at the chosen resize
  - Test: size calculation tests
- [ ] 5.2 Rust `save_export` encoding JPEG/PNG/WebP with quality; refuses to overwrite the source file path
  - Done when: files open correctly in other apps
  - Test: Rust export tests
- [ ] 5.3 ExportDialog and the exporting state, toasts, error handling
  - Done when: export works end to end and shows "Saved"
  - Test: sessionReducer tests; Visual check

## Phase 6: Custom AI models
- [ ] 6.1 Manifest parsing and validation (`manifest.rs`), `list_models`, Settings models-folder field, "No AI models found" state
  - Done when: a bad manifest produces a message naming the wrong field
  - Test: manifest tests with fixtures
- [ ] 6.2 Preprocess/postprocess (`preprocess.rs`, `postprocess.rs`): resize, normalise with mean/std/range, NCHW tensors, mask to 8-bit PNG
  - Done when: known small inputs give expected tensors
  - Test: Rust tensor tests
- [ ] 6.3 `runner.rs` with `ort`: load model, DirectML when `useGpu`, CPU fallback; `run_ai` for `segmentation`
  - Done when: a sample segmentation model produces a mask the same size as the photo
  - Test: Rust test using a tiny test ONNX model in fixtures. Real model: user's visual check.
- [ ] 6.4 AiDialog and mask flow: store mask next to the sidecar, `useMask`, checkerboard preview, shader stage 11, export as PNG/WebP with transparency
  - Done when: toggling "Use mask" shows or hides the background; JPEG is disabled while the mask is on
  - Test: reducer tests; Visual check
- [ ] 6.5 `tiling.rs` and `upscale` task: tiled inference with overlap and stitching, saves a new file, offers "Open result"
  - Done when: output is exactly `scale` times larger with no visible seams
  - Test: tiling stitch tests

## Phase 7: Polish and release
- [ ] 7.1 Keyboard shortcuts, tab order, focus rings, minimum window size, panel collapse below 1280 px
  - Done when: all UI_Spec shortcuts work
  - Test: Visual check
- [ ] 7.2 Performance pass: 24 MP photo, measure slider latency, idle RAM, startup; fix any miss
  - Done when: targets in TRD.md are met or the gap is reported to the user
  - Test: manual measurements recorded in HANDOFF.md
- [ ] 7.3 Logging, error messages review, Tauri allowlist and CSP check
  - Done when: no network calls and only the locked commands exist
  - Test: Rust test that lists registered commands
- [ ] 7.4 Build the Windows installer, test on a clean run, write a short README (how to add a model, how to import a LUT)
  - Done when: installer under 30 MB and the app runs from it
  - Test: manual
- [ ] 7.5 End-to-end verification and cleanup (remove unused code, full suite green)
  - Done when: user completes the PRD "Success criteria" run-through
  - Test: `npm run test:all`
