# Schema: LumaEdit (data models and file formats)

No database. Data is plain TypeScript types (mirrored as Rust serde structs with identical field names, camelCase via `#[serde(rename_all = "camelCase")]`) stored as JSON files. This file is LOCKED. Change it here first, then code.

## Entities

### EditState (sidecar file, one per photo)
| Field | Type | Default |
|---|---|---|
| version | `1` | 1 |
| sourcePath | string | (the image path) |
| crop | CropState | see below |
| basic | BasicAdjustments | all 0 |
| curves | CurvesState | identity |
| hsl | HslState | all 0 |
| grading | GradingState | all 0 |
| lut | LutState | `{ lutId: null, intensity: 100 }` |
| effects | EffectsState | `{ vignetteAmount: 0, vignetteMidpoint: 50 }` |
| ai | AiState | `{ backgroundMaskFile: null, useMask: false }` |

### BasicAdjustments (all numbers, defaults 0)
`temperature` -100..100, `tint` -100..100, `exposure` -5..5 (EV, step 0.01), `contrast` -100..100, `highlights` -100..100, `shadows` -100..100, `whites` -100..100, `blacks` -100..100, `saturation` -100..100, `vibrance` -100..100.

### CurvesState
```ts
type CurvePoint = { x: number; y: number }; // both 0..1, points sorted by x, first x=0 and last x=1 fixed in x
type CurveChannel = 'master' | 'red' | 'green' | 'blue';
type CurvesState = Record<CurveChannel, CurvePoint[]>; // identity = [{x:0,y:0},{x:1,y:1}]
```
Max 16 points per channel. Rendered to a 256x1 RGBA lookup texture (monotone cubic interpolation).

### HslState
```ts
type HslBandName = 'red'|'orange'|'yellow'|'green'|'aqua'|'blue'|'purple'|'magenta';
type HslBand = { hue: number; sat: number; lum: number }; // each -100..100
type HslState = Record<HslBandName, HslBand>;
```
Band centre hues (degrees): red 0, orange 30, yellow 60, green 120, aqua 180, blue 240, purple 275, magenta 320.

### GradingState
```ts
type GradeWheel = { hue: number; sat: number; lum: number }; // hue 0..360, sat 0..100, lum -100..100
type GradingState = { shadows: GradeWheel; midtones: GradeWheel; highlights: GradeWheel; blending: number /*0..100, default 50*/; balance: number /*-100..100, default 0*/ };
```

### LutState
`{ lutId: string | null; intensity: number }` intensity 0..100. `lutId` is the `.cube` filename inside the LUT folder.

### CropState
```ts
type Aspect = 'free' | 'original' | '1:1' | '4:5' | '3:2' | '16:9';
type CropState = { x: number; y: number; width: number; height: number; // normalized 0..1, default 0,0,1,1
  angle: number; // straighten, -45..45 degrees, default 0
  rotate90: 0 | 90 | 180 | 270; flipH: boolean; flipV: boolean; aspect: Aspect };
```

### EffectsState
`{ vignetteAmount: number /*-100..100*/; vignetteMidpoint: number /*0..100*/ }`.

### AiState
`{ backgroundMaskFile: string | null; useMask: boolean }`. The mask is an 8-bit grayscale PNG with the same pixel size as the source image, stored next to the sidecar as `<imagefilename>.mask.png`.

### Preset (JSON file per preset)
```ts
type Preset = { id: string; name: string; builtin: boolean;
  data: Pick<EditState, 'basic'|'curves'|'hsl'|'grading'|'lut'|'effects'> }; // never includes crop or ai
```
Built-in presets (8): "Clean Boost", "Warm Portrait", "Cool Cinema", "Teal and Orange", "Matte Fade", "Black and White", "Vivid Landscape", "Soft Film".

### ModelManifest (`<modelsDir>/<modelId>/manifest.json`)
```ts
type ModelManifest = {
  id: string;                  // equals folder name
  name: string;
  task: 'segmentation' | 'upscale';
  file: string;                // e.g. "model.onnx", relative to the folder
  inputName: string;
  outputName: string;
  inputSize: [number, number] | null; // [width,height] fixed size, null = dynamic (upscale only)
  mean: [number, number, number];     // default [0,0,0]
  std: [number, number, number];      // default [1,1,1]
  inputRange: '0-1' | '0-255';        // default '0-1'
  scale: number;                      // upscale factor (upscale only), 1 for segmentation
  tileSize: number;                   // upscale tile edge in px, default 256
  layout: 'NCHW';                     // only NCHW supported in v1
};
```

### AppSettings (`<appData>/settings.json`)
`{ modelsDir: string; lutsDir: string; useGpu: boolean /*default true*/; recentFiles: string[] /*max 12*/ }`.

## Files and folders
- Sidecar: `<imagefilename>.lumaedit.json` next to the photo (EditState).
- App data root: `%APPDATA%/LumaEdit/` containing `settings.json`, `presets/`, `luts/`, `models/` (default dirs).

## Migration policy
Schema changes happen in this file FIRST, then types in `src/types/`, then Rust structs, then code. `EditState.version` is bumped when the shape changes, with a migration function and a test.
