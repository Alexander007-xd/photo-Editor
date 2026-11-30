# AppFlow: LumaEdit

LumaEdit is a single-window desktop app. "Routes" are view states.

## View list
| View (`AppView`) | Screen | Purpose |
|---|---|---|
| `home` | Home | Open a photo or folder, recent files |
| `editor` | Editor | Edit one photo (main screen) |
| `settings` | Settings | Models folder, LUT folder, GPU/CPU choice, about |

Dialogs inside `editor`: `ExportDialog`, `AiDialog`, `SavePresetDialog`.

## Navigation map
```mermaid
flowchart LR
  home -->|open image| editor
  editor -->|close image| home
  home --> settings
  editor --> settings
  settings -->|back| home
  settings -->|back, image open| editor
```

## State machine (editor session)
`SessionStatus`: `idle | loading | ready | exporting | aiRunning | error`

| State | Event | Next state | Side effect |
|---|---|---|---|
| idle | OPEN_IMAGE | loading | Read file bytes, load sidecar if present |
| loading | IMAGE_LOADED | ready | Upload texture, render first frame, load folder filmstrip |
| loading | LOAD_FAILED | error | Show message, offer "Back to Home" |
| ready | ADJUST (any edit) | ready | Reducer updates EditState, GPU re-render, debounced sidecar save (500 ms) |
| ready | UNDO / REDO | ready | Move history pointer |
| ready | START_EXPORT | exporting | Render full-res, encode, write file |
| exporting | EXPORT_DONE | ready | Toast "Saved" |
| exporting | EXPORT_FAILED | error | Show message |
| ready | START_AI | aiRunning | Invoke `run_ai` |
| aiRunning | AI_DONE | ready | Apply result (mask stored, or new file created) |
| aiRunning | AI_FAILED | ready | Toast with error, edit state unchanged |
| aiRunning | CANCEL_AI | ready | Ignore result |
| error | DISMISS | ready if image loaded else idle | Clear error |
| ready | CLOSE_IMAGE | idle | Flush sidecar save, free texture |

Empty/error states: Home with no recent files shows an "Open a photo" drop zone. Unsupported file shows "This file type is not supported (use JPEG, PNG or WebP)". No models installed shows "No AI models found" with the models folder path and an "Open folder" button.

## Key user flows
1. Edit and export (happy path): Home, Open photo, Editor loads, user drags sliders, optional LUT/preset, Export, choose format/quality/path, Save, toast.
   Failure path: export path not writable, show error, stay in editor.
2. Background removal: Editor, AI button, AiDialog lists segmentation models, choose model, Run, progress, mask preview over checkerboard, toggle "Use mask", Export as PNG/WebP (JPEG disabled with mask on, because JPEG has no transparency).
   Failure path: model fails to load, show the manifest field that is wrong.
3. Upscale: Editor, AI button, choose an upscale model, Run (tiled), save as new file, offer "Open result".
4. Save preset: Editor, Presets panel, Save current, enter name, appears in list.

## Routing/state code contract
File `src/state/appState.ts` must export exactly:
```ts
export type AppView = 'home' | 'editor' | 'settings';
export type SessionStatus = 'idle' | 'loading' | 'ready' | 'exporting' | 'aiRunning' | 'error';
export type SessionEvent =
  | { type: 'OPEN_IMAGE'; path: string }
  | { type: 'IMAGE_LOADED' }
  | { type: 'LOAD_FAILED'; message: string }
  | { type: 'START_EXPORT' } | { type: 'EXPORT_DONE' } | { type: 'EXPORT_FAILED'; message: string }
  | { type: 'START_AI' } | { type: 'AI_DONE' } | { type: 'AI_FAILED'; message: string } | { type: 'CANCEL_AI' }
  | { type: 'DISMISS' } | { type: 'CLOSE_IMAGE' };
export function sessionReducer(s: SessionStatus, e: SessionEvent): SessionStatus;
```
Invalid transitions return the current state unchanged (and are unit tested).
