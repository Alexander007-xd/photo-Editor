# UI_Spec: LumaEdit

## Design principles
Dark, calm, photo-first. The photo is the brightest thing on screen; the interface stays neutral and quiet. Dense but not cramped, with big comfortable sliders. No decoration, no heavy shadows.

## Design tokens
Colours (dark only in v1):
- `--bg` #121214, `--panel` #1A1A1E, `--panel-2` #212127, `--border` #2A2A31
- `--text` #E6E6EA, `--muted` #8A8A94, `--accent` #6C8CFF, `--accent-soft` #6C8CFF22
- `--danger` #FF6B6B, `--ok` #5ED69B
- Canvas surround: #0C0C0E. Checkerboard (mask preview): #3A3A3A / #2E2E2E.

Typography: font stack `"Segoe UI Variable", "Segoe UI", system-ui, sans-serif`. Sizes: 12 px labels, 13 px body, 15 px panel titles, 20 px view titles. Slider values use tabular numerals.

Spacing scale: 4, 8, 12, 16, 24. Radius: 6 px controls, 10 px dialogs. Shadow: dialogs only, `0 12px 40px #00000080`.

## Components
- **Slider**: label left, value right, track with filled portion in `--accent`, centre tick for bipolar sliders, double-click resets, arrow keys step, shift+arrow big step. States: default, hover (thumb grows), disabled, dragging.
- **PanelSection**: collapsible header with a small reset icon.
- **CurveEditor**: 256 px square, grid, channel tabs (Master/R/G/B) coloured, draggable points, double-click on a point removes it.
- **HslPicker**: 8 colour dots across the top, three sliders (hue, sat, lum) for the chosen band.
- **ColorWheel**: three small wheels (shadows/midtones/highlights) with a luminance slider under each.
- **Filmstrip**: horizontal thumbnails at the bottom, current one has an accent border.
- **Toast**: bottom-centre, 3 s, variants ok/error.
- **Dialog**: centred, 10 px radius, Esc closes, focus trapped.
- **Button**: primary (accent fill), secondary (panel-2 fill), ghost (text only). All have disabled and focus-visible states.

## Per-screen layout

### Home
Centred drop zone (dashed border, "Drop a photo or click to open"), below it "Open folder" and a recent-files grid (max 12 thumbnails). Settings gear top right. Empty state is the drop zone alone.

### Editor
- Top bar (44 px): back/close, filename, undo, redo, before/after toggle, AI, Export (primary), settings gear.
- Centre: canvas (fit by default) with zoom percent badge at bottom-left.
- Right panel (320 px, scrolls): Histogram on top, then sections in order: Presets, Basic, Curves, HSL, Colour Grading, LUT, Crop, Effects.
- Bottom: Filmstrip (84 px), collapsible.
- Loading state: spinner over the canvas. Error state: inline banner at top of the canvas area.

### Settings
Single column: Models folder (path + Open folder), LUT folder (path + Open folder + Import .cube), "Use GPU for AI" toggle, About and version.

### Dialogs
- **ExportDialog**: format radios (JPEG/PNG/WebP), quality slider (JPEG/WebP), resize by long edge input (blank = original, max 8192), destination (Browse). Primary "Export".
- **AiDialog**: model list filtered by task, details line (task, scale), "Run" and "Cancel", progress bar, result preview.
- **SavePresetDialog**: name input, Save.

## Responsive and accessibility
- Minimum window 1100 x 700. Right panel collapses to icons below 1280 px width.
- All controls reachable by keyboard; visible focus ring 2 px `--accent`.
- Contrast ratio at least 4.5:1 for text.
- Shortcuts: Ctrl+O open, Ctrl+Z / Ctrl+Y undo/redo, Ctrl+E export, `\` hold for before/after, `0` fit, `1` 100%.

## Motion
Only 120 ms ease for hover/focus and panel collapse. No animation on the canvas.
