# TRD: LumaEdit

## Stack
| Part | Choice | Why |
|---|---|---|
| Shell | Tauri 2 (Rust) | Small installer (about 10 MB), low RAM, uses the system WebView2 already on Windows 10/11 |
| UI | React 18 + TypeScript (strict) + Vite | Fast to build and well known by Claude Code |
| State | `useReducer` + a small store (no Redux) | Keep dependencies minimal |
| Image pipeline | WebGL2 fragment shaders | GPU colour grading, instant sliders, works on Intel Arc |
| AI inference | Rust crate `ort` (ONNX Runtime) with DirectML feature, CPU fallback | Runs the user's own `.onnx` models locally on Intel/AMD/NVIDIA GPUs |
| Image IO (Rust) | `image` crate | Decode/encode JPEG, PNG, WebP, mask PNGs |
| Tensors (Rust) | `ndarray` | Pre/post-processing for models |
| Tests | Vitest (TS), `cargo test` (Rust) | One command runs both |
| Styling | Plain CSS modules, no UI kit | Lightweight |

Version policy: pin exact versions in `package.json` and `Cargo.toml` during Phase 0 and do not upgrade later without approval. For `ort`, check its current docs for the DirectML feature name and pin the exact release that works. [ASSUMPTION]

## Architecture
```mermaid
flowchart LR
  UI[React UI] -->|dispatch| RED[editReducer]
  RED --> ST[(EditState in memory)]
  ST --> ENG[GPU renderer WebGL2]
  UI -->|invoke| CMD[Tauri commands]
  CMD --> FS[(Sidecar, presets, LUTs, settings)]
  CMD --> AI[ort inference]
```
Data flow: user moves a slider, reducer updates EditState, renderer uploads uniforms and redraws (no CPU pixel work). Sidecar save is debounced. Heavy work (decode for AI, inference, file write) happens in Rust.

## Shader pipeline order (LOCKED, one fragment shader pass plus helper textures)
Input linearisation: sRGB to linear first, back to sRGB at the end.
1. Crop/rotate/flip (geometry, via texture coordinates)
2. Temperature and tint (white balance gains)
3. Exposure (multiply by 2^EV)
4. Contrast, then highlights, shadows, whites, blacks (tone regions by luminance)
5. Vibrance and saturation
6. HSL 8-band adjustment (hue/sat/lum per band, smooth falloff)
7. Tone curves (master then per-channel, via 256x1 lookup texture)
8. 3-way colour grading (shadows/midtones/highlights tinted by luminance masks, blending and balance)
9. 3D LUT (trilinear, 33-point cube from `.cube` uploaded as a 3D texture, mixed by intensity)
10. Vignette
11. Background mask alpha (if `useMask`)
Each stage has a pure-TS twin in `src/engine/colorMath.ts` for tests.

Export renders the same shader to an offscreen canvas at output size (limit: long edge 8192, or the GPU's `MAX_TEXTURE_SIZE` if smaller), reads pixels, encodes in Rust.

## Folder structure
```
lumaedit/
├── CLAUDE.md, HANDOFF.md, prompts.md
├── docs/                      blueprint (locked)
├── package.json, vite.config.ts, tsconfig.json
├── src/
│   ├── main.tsx, App.tsx
│   ├── types/                 shared TS types from Schema.md (edit.ts, models.ts, settings.ts)
│   ├── state/                 appState.ts, editReducer.ts, history.ts, defaults.ts
│   ├── engine/                renderer.ts, colorMath.ts, curves.ts, lut.ts, histogram.ts
│   │   └── shaders/           main.vert.glsl, main.frag.glsl
│   ├── ipc/                   typed wrappers around Tauri invoke
│   ├── views/                 Home.tsx, Editor.tsx, Settings.tsx
│   ├── panels/                Basic, Curves, Hsl, Grading, Lut, Crop, Presets, Histogram, Ai
│   ├── components/            Slider, Filmstrip, Canvas, Dialogs, Toast
│   └── styles/                tokens.css, app.css
├── src-tauri/
│   ├── Cargo.toml, tauri.conf.json
│   └── src/
│       ├── main.rs, lib.rs
│       ├── commands/          files.rs, presets.rs, luts.rs, export.rs, ai.rs, settings.rs
│       ├── models.rs          serde structs mirroring Schema.md
│       └── ai/                manifest.rs, preprocess.rs, postprocess.rs, runner.rs, tiling.rs
└── tests/                     fixtures (small test images, sample .cube, sample manifest)
```

## Tauri commands (LOCKED list)
`open_image_info(path)`, `read_image_bytes(path)`, `list_folder_images(dir)`, `load_edit(path)`, `save_edit(path, state)`, `list_luts()`, `read_lut(lutId)`, `import_lut(srcPath)`, `list_presets()`, `save_preset(preset)`, `delete_preset(id)`, `save_export(destPath, bytes, format, quality)`, `list_models()`, `run_ai(modelId, imagePath)`, `get_settings()`, `save_settings(settings)`.

## Error handling and logging
Rust commands return `Result<T, String>` with plain-language messages. Frontend shows them as toasts. Log to `%APPDATA%/LumaEdit/logs/app.log` (rotate at 1 MB). Never log full file contents.

## Security basics
- Tauri allowlist: only the commands above, file dialog, and drag-drop. No shell, no HTTP.
- App makes no network requests. CSP: `default-src 'self'; img-src 'self' blob: data:`.
- Never write to the source image path.

## Test strategy
- Vitest: `colorMath`, `curves` (monotone interpolation), `lut` (.cube parser), `histogram`, `editReducer` + undo/redo, `sessionReducer`, defaults/migration.
- cargo test: serde round-trip of every Schema struct, sidecar IO, manifest validation, preprocess/postprocess tensor maths, tiling stitch, export encoding.
- Shaders and UI layout: manual "Visual check" lines in Plan.md, done by the user.
- Test fixtures in `tests/fixtures/` (tiny 64x64 images, `identity.cube`, a sample manifest). No big binary files.
- Commands: `npm test`, `cargo test --manifest-path src-tauri/Cargo.toml`, `npm run test:all`.

## Performance targets
Slider to screen under 50 ms on a 24 MP image (preview texture downscaled to at most 4096 px long edge; full resolution used for export only). Idle RAM under 300 MB. Startup under 2 s.

## Build and run
Clean checkout: `npm install`, then `npm run tauri dev` (dev) or `npm run tauri build` (installer in `src-tauri/target/release/bundle/`). Requires Rust (stable), Node 20+, and WebView2 (already on Windows 11).
