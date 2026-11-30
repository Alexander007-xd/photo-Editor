# PRD: LumaEdit

## Overview
LumaEdit is a fast, lightweight photo editor for one Windows PC. It focuses on what matters most for good-looking photos: solid colour grading, simple cropping and export. It can also run the user's own custom AI models (ONNX files, running locally) for background removal and upscaling. It is not a Photoshop clone.

## Target user
One hobbyist (the owner) who edits photos for personal use and for product photography. Wants good colour results without learning an expert tool, and wants to plug in their own AI models.

## Goals
1. Opens and edits a 24 MP JPEG with slider changes visible in under 50 ms.
2. App installer under 30 MB (excluding user AI models). Idle RAM under 300 MB.
3. Colour grading covers: basic tone and colour, curves, HSL, 3-way colour grading, LUTs, presets.
4. The user can drop in their own ONNX model with a small manifest file and run it from inside the app.
5. Editing is non-destructive: originals are never touched.

## Non-goals (v1 will NOT do)
- RAW files (CR2, NEF, ARW, DNG). Only JPEG, PNG, WebP.
- Layers, brush tools, healing/clone, text, shapes, selections.
- Cloud sync, accounts, online AI APIs, telemetry.
- Training or downloading AI models inside the app.
- Batch export and batch editing.
- Mac, Linux, mobile.

## Features

### F1 Open and browse
Story: As the user, I want to open a photo or a folder so that I can edit quickly.
- Open via button, drag-and-drop, or command-line argument.
- Opening an image shows a filmstrip of other JPEG/PNG/WebP files in the same folder.
- Zoom (fit, 100%, wheel zoom) and pan.

### F2 Basic adjustments
Story: As the user, I want standard sliders so that I can fix exposure and colour.
- Sliders: temperature, tint, exposure, contrast, highlights, shadows, whites, blacks, saturation, vibrance.
- Double-click a slider resets it. Reset-all button.

### F3 Curves and HSL
- Tone curve with Master, Red, Green, Blue channels; add, drag and remove points.
- HSL for 8 colour bands: hue, saturation, luminance.

### F4 Colour grading and LUTs
- 3-way colour grading (shadows, midtones, highlights), blending and balance.
- Import `.cube` 3D LUT files, apply with an intensity slider.

### F5 Crop and rotate
- Crop with aspect presets, straighten angle, rotate 90, flip horizontal and vertical.

### F6 Presets
- 8 built-in presets, save current look as a preset, apply, rename, delete (user presets only).

### F7 Compare, histogram, history
- Before/after (hold a key or toggle), live histogram, undo/redo (at least 50 steps).

### F8 Export
- JPEG, PNG, WebP; quality; optional resize by long edge; output to a chosen path. Max long edge 8192 px in v1.

### F9 Custom AI models
- App scans a models folder for `manifest.json` files.
- Task `segmentation`: background removal (mask applied as transparency on export, preview shown over a checkerboard).
- Task `upscale`: upscale the current image by the model's scale and save as a new file.
- Runs locally, GPU via DirectML when available, CPU fallback.

## Constraints
- Windows 10/11, offline, free tools only.
- Target PC: Ryzen 5 5600G, 16 GB RAM, Intel Arc A380.

## Success criteria for v1
The user can open a photo, grade it with sliders/curves/LUT, run their own bg-removal model, and export it, all without crashes, and the app feels instant.

## Out of scope / future ideas
RAW support, local-adjustment masks, inpainting models, batch export, before/after split view, noise reduction.
