# LumaEdit

A fast, lightweight photo editor for one Windows PC. It focuses on what matters most for good-looking photos: solid colour grading, simple cropping and export. It can also run your own custom AI models (ONNX files, running locally) for background removal and upscaling. It is not a Photoshop clone.

## Goals

- Opens and edits a 24 MP JPEG with slider changes visible in under 50 ms
- App installer under 30 MB (excluding user AI models), idle RAM under 300 MB
- Colour grading: basic tone and colour, curves, HSL, 3-way colour grading, LUTs, presets
- Drop in your own ONNX model with a small manifest file and run it from inside the app
- Non-destructive editing: originals are never touched

## Non-goals (v1)

- RAW files (CR2, NEF, ARW, DNG) — only JPEG, PNG, WebP
- Layers, brush tools, healing/clone tools

## Development

This is a TypeScript workspace. The app lives in `lumaedit/`.

```bash
npm run dev
npm run build
npm run preview
npm run lint
npm run test
```

## Docs

- [PRD.md](PRD.md) · [TRD.md](TRD.md) · [AppFlow.md](AppFlow.md) · [Schema.md](Schema.md) · [UI_Spec.md](UI_Spec.md) · [Plan.md](Plan.md)

## Status

In development (v0.1.0).
