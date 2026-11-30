# Production Ready Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task‑by‑task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring LumaEdit to a production‑ready state by completing Phase 4 (Crop, presets, library), Phase 5 (Export), Phase 6 (Custom AI models), and Phase 7 (Polish & release).

**Architecture:** All new features live in the existing `src/engine/` and `src/state/` layers, using pure TypeScript functions for logic and the existing Redux‑style reducers for state updates. UI panels are added under `src/views/` and communicate via the central `appState` reducer. Rust side‑cars expose file‑system and model‑execution capabilities via Tauri commands, mirroring the TypeScript contracts.

**Tech Stack:** Tauri 2, React 18, TypeScript 5, Vitest, Rust 1.70, WebGL2, ONNX Runtime (via `ort` crate), Cargo, npm.

**Spec:** `lumaedit/docs/PRD.md` (export, performance, AI model handling) and `lumaedit/docs/TRD.md` (performance targets, security).

## Global Constraints
- All TypeScript must compile with `strict` mode; no `any`.
- Rust commands return `Result<T, String>`; avoid `unwrap()`.
- No new npm dependencies unless listed in `PRD.md`.
- Image files must never be overwritten; side‑car files are written adjacent to the source image.
- Build size must stay under 30 MB for the Windows installer.

## Review Focus
- Crop geometry edge cases (aspect ratios, out‑of‑bounds coordinates).
- Preset immutability (built‑in presets cannot be deleted).
- Export fidelity (pixel‑perfect matching of on‑screen preview).
- AI model manifest validation (missing fields should produce clear UI messages).
- Installer signing and CSP compliance.

---

### Task 1: Crop Maths & Geometry

**Files:**
- Create: `src/engine/cropMath.ts`
- Modify: `src/views/CropPanel.tsx`
- Modify: `src/state/editReducer.ts` (add crop actions)
- Test: `src/engine/__tests__/cropMath.test.ts`

**Interfaces:**
- Consumes: `EditState` (current image size, rotation, flip flags)
- Produces: `CropBox` (x, y, width, height, rotation, flip)

- [ ] **Step 1: Write the failing test**
```ts
import { computeCropBox } from '../../cropMath';

test('crop with aspect preset 16:9 limits width correctly', () => {
  const img = { width: 4000, height: 3000 };
  const preset = { aspect: 16 / 9 };
  const box = computeCropBox(img, preset, { x: 0, y: 0, w: 4000, h: 3000 });
  expect(box.width / box.height).toBeCloseTo(16 / 9);
});
```
- [ ] **Step 2: Run test to verify it fails** (run `npm test src/engine/__tests__/cropMath.test.ts`)
- [ ] **Step 3: Write minimal implementation**
```ts
export interface ImageInfo { width: number; height: number; }
export interface Preset { aspect?: number; rotate90?: boolean; flipH?: boolean; flipV?: boolean; }
export interface CropBox { x: number; y: number; width: number; height: number; rotation: number; flipH: boolean; flipV: boolean; }

export function computeCropBox(img: ImageInfo, preset: Preset, box: {x:number;y:number;w:number;h:number}): CropBox {
  let { w, h } = box;
  if (preset.aspect) {
    const target = preset.aspect;
    if (w / h > target) w = h * target; else h = w / target;
  }
  return { x: box.x, y: box.y, width: w, height: h, rotation: preset.rotate90 ? 90 : 0, flipH: !!preset.flipH, flipV: !!preset.flipV };
}
```
- [ ] **Step 4: Run test to verify it passes**
- [ ] **Step 5: Commit**
```bash
git add src/engine/cropMath.ts src/engine/__tests__/cropMath.test.ts src/views/CropPanel.tsx src/state/editReducer.ts
git commit -m "feat: crop maths with aspect presets"
```

### Task 2: Crop UI Panel & Overlay

**Files:**
- Modify: `src/views/CropPanel.tsx`
- Create: `src/views/CropOverlay.tsx`
- Test: `src/views/__tests__/CropPanel.test.tsx`

**Interfaces:**
- Consumes: `CropBox` from `cropMath`
- Produces: UI events (`onCropConfirm`, `onCropCancel`)

- [ ] **Step 1: Write the failing test**
```tsx
import { render, fireEvent } from '@testing-library/react';
import CropPanel from '../../CropPanel';

test('clicking confirm emits onCropConfirm with computed box', () => {
  const onConfirm = jest.fn();
  const { getByText } = render(<CropPanel onConfirm={onConfirm} />);
  fireEvent.click(getByText('Confirm'));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  const arg = onConfirm.mock.calls[0][0];
  expect(arg.width).toBeGreaterThan(0);
});
```
- [ ] **Step 2: Run test (fails: component missing)**
- [ ] **Step 3: Implement minimal panel** (use existing `Dialog` component, render overlay, call `computeCropBox` on confirm)
- [ ] **Step 4: Run test (pass)**
- [ ] **Step 5: Commit**
```bash
git add src/views/CropPanel.tsx src/views/CropOverlay.tsx src/views/__tests__/CropPanel.test.tsx
git commit -m "ui: crop panel with confirm/cancel"
```

### Task 3: Presets Backend (Rust) & Frontend

**Files:**
- Create: `src-tauri/src/models.rs` (preset struct, serde)
- Modify: `src-tauri/src/commands.rs` (list_presets, save_preset, delete_preset)
- Create: `src/state/presetReducer.ts`
- Create: `src/views/PresetsPanel.tsx`
- Test: `src-tauri/tests/presets_test.rs`
- Test: `src/state/__tests__/presetReducer.test.ts`

**Interfaces:**
- Consumes: `EditState`
- Produces: `Preset` objects persisted in `$APP_DATA/presets.json`

- [ ] **Step 1: Write Rust test**
```rust
#[test]
fn test_builtin_presets_immutable() {
    let presets = list_presets().unwrap();
    assert!(presets.iter().any(|p| p.name == "Standard"));
    // attempt delete built‑in should return Err
    assert!(delete_preset("Standard").is_err());
}
```
- [ ] **Step 2: Run test (fails: functions not defined)**
- [ ] **Step 3: Implement `Preset` struct, `list_presets`, `save_preset`, `delete_preset` with built‑in guard**
- [ ] **Step 4: Run Rust test (pass)**
- [ ] **Step 5: Write TS reducer tests** (similar pattern)
- [ ] **Step 6: Implement minimal frontend panel that shows list, allows save/delete (delete disabled for built‑ins)**
- [ ] **Step 7: Commit all files**
```bash
git add src-tauri/src/models.rs src-tauri/src/commands.rs src-tauri/tests/presets_test.rs src/state/presetReducer.ts src/views/PresetsPanel.tsx src/state/__tests__/presetReducer.test.ts
git commit -m "feat: preset management backend & UI"
```

### Task 4: Filmstrip Thumbnail Gallery

**Files:**
- Create: `src/views/Filmstrip.tsx`
- Add: thumbnail generation utility `src/engine/thumbnail.ts`
- Test: `src/engine/__tests__/thumbnail.test.ts`

- [ ] **Step 1: Write thumbnail test**
```ts
import { generateThumbnail } from '../../thumbnail';

test('thumbnail preserves aspect ratio', async () => {
  const img = await loadImage('fixtures/large.jpg');
  const thumb = await generateThumbnail(img, 200);
  expect(thumb.width).toBeLessThanOrEqual(200);
  expect(thumb.height / thumb.width).toBeCloseTo(img.height / img.width);
});
```
- [ ] **Step 2: Run test (fails)**
- [ ] **Step 3: Implement `generateThumbnail` using canvas resize**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Implement `Filmstrip` component showing thumbnails, clicking loads sidecar via existing `load_edit` command**
- [ ] **Step 6: Commit**
```bash
git add src/views/Filmstrip.tsx src/engine/thumbnail.ts src/engine/__tests__/thumbnail.test.ts
git commit -m "ui: filmstrip with thumbnail generation"
```

### Task 5: Debounced Autosave Sidecar

**Files:**
- Modify: `src/state/editReducer.ts` to include `autosavePending` flag
- Create: `src/engine/autosave.ts` (debounce wrapper, writes sidecar JSON)
- Test: `src/engine/__tests__/autosave.test.ts`

- [ ] **Step 1: Write autosave test**
```ts
import { scheduleAutosave } from '../../autosave';

test('autosave writes after debounce', async () => {
  const mockWrite = jest.fn();
  scheduleAutosave({ id: 'img1', edits: {} }, mockWrite, 50);
  // fast forward timers
  jest.advanceTimersByTime(60);
  expect(mockWrite).toHaveBeenCalledTimes(1);
});
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Implement debounce using `setTimeout` and fs write via Tauri `invoke('save_edit')`**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Integrate into reducer on any state change**
- [ ] **Step 6: Commit**
```bash
git add src/engine/autosave.ts src/state/editReducer.ts src/engine/__tests__/autosave.test.ts
git commit -m "feat: debounced sidecar autosave"
```

### Task 6: Export – Off‑screen Render & Pixel Readback

**Files:**
- Modify: `src/engine/renderExport.ts` (creates FBO, draws full‑res, reads pixels)
- Add: TS test `src/engine/__tests__/renderExport.test.ts` (checks dimensions)
- Update: `src/views/ExportDialog.tsx` to trigger export command via Tauri.

- [ ] **Step 1: Write test**
```ts
import { renderFullResolution } from '../../renderExport';

test('export size matches crop size', async () => {
  const crop = { x: 0, y: 0, width: 2000, height: 1500 };
  const imgData = await renderFullResolution(crop);
  expect(imgData.width).toBe(2000);
  expect(imgData.height).toBe(1500);
});
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Implement off‑screen framebuffer creation, draw using existing shader pipeline, readPixels into Uint8Array, convert to Blob**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Wire up Tauri command `save_export` (Rust side) to write JPEG/PNG/WebP**
- [ ] **Step 6: Commit**
```bash
git add src/engine/renderExport.ts src/engine/__tests__/renderExport.test.ts src/views/ExportDialog.tsx src-tauri/src/commands.rs
git commit -m "feat: off‑screen export with size enforcement"
```

### Task 7: AI Model Manifest Parsing & Validation (Rust)

**Files:**
- Create: `src-tauri/src/manifest.rs`
- Modify: `src-tauri/src/commands.rs` to expose `list_models`
- Test: `src-tauri/tests/manifest_test.rs`

- [ ] **Step 1: Write test**
```rust
#[test]
fn test_invalid_manifest_missing_field() {
    let bad_json = r#"{ "name": "demo" }"#; // missing required fields
    let result = Manifest::parse(bad_json);
    assert!(result.is_err());
    assert!(result.unwrap_err().contains("missing field"));
}
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Implement `Manifest` struct with serde, validation of required fields (`name`, `inputs`, `outputs`)**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Expose `list_models` Tauri command that reads manifests from the models folder and returns validation errors as UI messages**
- [ ] **Step 6: Commit**
```bash
git add src-tauri/src/manifest.rs src-tauri/src/commands.rs src-tauri/tests/manifest_test.rs
git commit -m "feat: model manifest validation"
```

### Task 8: AI Inference Runner (`runner.rs`)

**Files:**
- Create: `src-tauri/src/runner.rs`
- Modify: `src-tauri/src/commands.rs` to add `run_ai`
- Test: `src-tauri/tests/runner_test.rs`

- [ ] **Step 1: Write test**
```rust
#[test]
fn test_segmentation_output_size() {
    let model = load_test_model(); // tiny ONNX fixture
    let result = run_ai(&model, "segmentation", 800, 600);
    assert_eq!(result.width, 800);
    assert_eq!(result.height, 600);
}
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Implement `run_ai` using `ort::SessionBuilder`, fallback to CPU, DirectML when `useGpu` flag true**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Commit**
```bash
git add src-tauri/src/runner.rs src-tauri/src/commands.rs src-tauri/tests/runner_test.rs
git commit -m "feat: AI inference runner with DirectML fallback"
```

### Task 9: AiDialog & Mask Flow (TS)

**Files:**
- Create: `src/views/AiDialog.tsx`
- Modify: `src/state/editReducer.ts` to store `mask` and `useMask` flag
- Test: `src/views/__tests__/AiDialog.test.tsx`

- [ ] **Step 1: Write test**
```tsx
import { render, fireEvent } from '@testing-library/react';
import AiDialog from '../../AiDialog';

test('toggling Use mask shows checkerboard preview', () => {
  const { getByLabelText, getByTestId } = render(<AiDialog />);
  fireEvent.click(getByLabelText('Use mask'));
  expect(getByTestId('checkerboard')).toBeInTheDocument();
});
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Implement dialog with checkbox, preview overlay, disable JPEG export when mask active**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Commit**
```bash
git add src/views/AiDialog.tsx src/state/editReducer.ts src/views/__tests__/AiDialog.test.tsx
git commit -m "ui: mask flow dialog with export guard"
```

### Task 10: Tiling & Upscale (Rust)

**Files:**
- Create: `src-tauri/src/tiling.rs`
- Modify: `src-tauri/src/commands.rs` to add `upscale_image`
- Test: `src-tauri/tests/tiling_test.rs`

- [ ] **Step 1: Write test**
```rust
#[test]
fn test_upscale_stitch_no_seams() {
    let img = load_fixture("tiny.png");
    let up = upscale_image(&img, 4).unwrap();
    assert_eq!(up.width, img.width * 4);
    // simple checksum check for seam‑free pixels
    assert!(check_no_seams(&up));
}
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Implement tiled inference: split, run `run_ai` on each tile, stitch respecting overlaps**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Commit**
```bash
git add src-tauri/src/tiling.rs src-tauri/src/commands.rs src-tauri/tests/tiling_test.rs
git commit -m "feat: tiled upscale with stitching"
```

### Task 11: Polish – Keyboard Shortcuts & Accessibility

**Files:**
- Update: `src/views/KeyboardShortcuts.tsx` (add shortcuts for new panels)
- Update: `src/views/FocusRing.tsx` (ensure focus visible on all controls)
- Test: Visual‑check manual; add unit test for shortcut registration.

- [ ] **Step 1: Write shortcut registration test**
```ts
test('Ctrl+R triggers rotate90 in crop panel', () => {
  const spy = jest.spyOn(store, 'dispatch');
  fireKeyboardEvent('keydown', { ctrlKey: true, key: 'r' });
  expect(spy).toHaveBeenCalledWith({ type: 'rotate90' });
});
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Add shortcut handling in `src/state/editReducer.ts` and UI components**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Commit**
```bash
git add src/views/KeyboardShortcuts.tsx src/views/FocusRing.tsx src/state/__tests__/shortcuts.test.ts
git commit -m "ui: keyboard shortcuts for new features"
```

### Task 12: Performance Pass (Manual Measurements)

**Files:**
- Create: `docs/performance_report.md`
- No code changes; this task records measurements.

- [ ] **Step 1: Run the app with a 24 MP image, measure slider latency, RAM usage, startup time, record values**
- [ ] **Step 2: Compare against targets in `TRD.md`; if any miss, note required optimisations in the report**
- [ ] **Step 3: Commit the report**
```bash
git add docs/performance_report.md
git commit -m "docs: performance measurements for 24MP baseline"
```

### Task 13: Logging, Error Messages, CSP & Tauri Allowlist

**Files:**
- Update: `src-tauri/src/main.rs` to add structured logging via `tracing` crate.
- Add: CSP meta tag in `index.html`.
- Add: Tauri allowlist entries for filesystem, clipboard, dialogs.
- Test: Rust test that `list_registered_commands` returns only allowed commands.

- [ ] **Step 1: Write allowlist test**
```rust
#[test]
fn test_allowlist_contains_save_edit() {
    let cmds = list_registered_commands();
    assert!(cmds.contains(&"save_edit".to_string()));
}
```
- [ ] **Step 2: Run (fails)**
- [ ] **Step 3: Add allowlist entries in `tauri.conf.json`, update CSP, enable `tracing_subscriber`**
- [ ] **Step 4: Pass test**
- [ ] **Step 5: Commit**
```bash
git add src-tauri/src/main.rs src-tauri/tauri.conf.json index.html src-tauri/tests/allowlist_test.rs
git commit -m "security: CSP, allowlist, structured logging"
```

### Task 14: Windows Installer Build & README

**Files:**
- Update: `src-tauri/tauri.conf.json` to set installer size limit, signing config placeholder.
- Write: `docs/README_INSTALL.md` with installation steps and model import guide.

- [ ] **Step 1: Run `npm run tauri build` on a clean machine (simulated via CI script). Verify installer size < 30 MB**
- [ ] **Step 2: If size exceeds, prune dev‑dependencies, enable gzip compression**
- [ ] **Step 3: Commit installer config and README**
```bash
git add src-tauri/tauri.conf.json docs/README_INSTALL.md
git commit -m "release: installer config and documentation"
```

### Task 15: End‑to‑End Verification & Cleanup

**Files:**
- Update: `HANDOFF.md` with final status, list any remaining minor items.
- Run full suite `npm run test:all`.
- Remove any dead code identified by the final code‑review.

- [ ] **Step 1: Run full suite, ensure 0 failures**
- [ ] **Step 2: Execute final self‑review (no sub‑agent) – list any minor cosmetic issues**
- [ ] **Step 3: Update `HANDOFF.md`**
```bash
git add HANDOFF.md
git commit -m "chore: final handoff update"
```

---

**Execution Handoff**

Plan complete and saved to `lumaedit/docs/superpowers/plans/2026-11-29-ProductionReady.md`. Please review the plan. Which execution approach would you prefer?

- **Subagent‑driven** – each task gets its own fresh implementer and reviewer. Best for thoroughness.
- **Native** – I implement all tasks in this session and perform a single fresh review at the end. Faster and cheaper.

I recommend **Native** because the tasks share many interfaces (crop, presets, export) and a single final review is sufficient for production readiness. Does the plan capture what you want, and which approach should we use?