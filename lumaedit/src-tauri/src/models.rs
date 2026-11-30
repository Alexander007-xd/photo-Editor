use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CurvePoint {
    pub x: f64,
    pub y: f64,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CurvesState {
    pub master: Vec<CurvePoint>,
    pub red: Vec<CurvePoint>,
    pub green: Vec<CurvePoint>,
    pub blue: Vec<CurvePoint>,
}

impl Default for CurvesState {
    fn default() -> Self {
        let identity = vec![CurvePoint { x: 0.0, y: 0.0 }, CurvePoint { x: 1.0, y: 1.0 }];
        Self {
            master: identity.clone(),
            red: identity.clone(),
            green: identity.clone(),
            blue: identity.clone(),
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct HslBand {
    pub hue: f64,
    pub sat: f64,
    pub lum: f64,
}

impl Default for HslBand {
    fn default() -> Self {
        Self { hue: 0.0, sat: 0.0, lum: 0.0 }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct HslState {
    pub red: HslBand,
    pub orange: HslBand,
    pub yellow: HslBand,
    pub green: HslBand,
    pub aqua: HslBand,
    pub blue: HslBand,
    pub purple: HslBand,
    pub magenta: HslBand,
}

impl Default for HslState {
    fn default() -> Self {
        Self {
            red: HslBand::default(),
            orange: HslBand::default(),
            yellow: HslBand::default(),
            green: HslBand::default(),
            aqua: HslBand::default(),
            blue: HslBand::default(),
            purple: HslBand::default(),
            magenta: HslBand::default(),
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GradeWheel {
    pub hue: f64,
    pub sat: f64,
    pub lum: f64,
}

impl Default for GradeWheel {
    fn default() -> Self {
        Self { hue: 0.0, sat: 0.0, lum: 0.0 }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GradingState {
    pub shadows: GradeWheel,
    pub midtones: GradeWheel,
    pub highlights: GradeWheel,
    pub blending: f64,
    pub balance: f64,
}

impl Default for GradingState {
    fn default() -> Self {
        Self {
            shadows: GradeWheel::default(),
            midtones: GradeWheel::default(),
            highlights: GradeWheel::default(),
            blending: 50.0,
            balance: 0.0,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LutState {
    pub lut_id: Option<String>,
    pub intensity: f64,
}

impl Default for LutState {
    fn default() -> Self {
        Self {
            lut_id: None,
            intensity: 100.0,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CropState {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub angle: f64,
    pub rotate90: u32,
    pub flip_h: bool,
    pub flip_v: bool,
    pub aspect: String,
}

impl Default for CropState {
    fn default() -> Self {
        Self {
            x: 0.0,
            y: 0.0,
            width: 1.0,
            height: 1.0,
            angle: 0.0,
            rotate90: 0,
            flip_h: false,
            flip_v: false,
            aspect: "free".to_string(),
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BasicAdjustments {
    pub temperature: f64,
    pub tint: f64,
    pub exposure: f64,
    pub contrast: f64,
    pub highlights: f64,
    pub shadows: f64,
    pub whites: f64,
    pub blacks: f64,
    pub saturation: f64,
    pub vibrance: f64,
}

impl Default for BasicAdjustments {
    fn default() -> Self {
        Self {
            temperature: 0.0,
            tint: 0.0,
            exposure: 0.0,
            contrast: 0.0,
            highlights: 0.0,
            shadows: 0.0,
            whites: 0.0,
            blacks: 0.0,
            saturation: 0.0,
            vibrance: 0.0,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EffectsState {
    pub vignette_amount: f64,
    pub vignette_midpoint: f64,
}

impl Default for EffectsState {
    fn default() -> Self {
        Self {
            vignette_amount: 0.0,
            vignette_midpoint: 50.0,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AiState {
    pub background_mask_file: Option<String>,
    pub use_mask: bool,
}

impl Default for AiState {
    fn default() -> Self {
        Self {
            background_mask_file: None,
            use_mask: false,
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EditState {
    pub version: u32,
    pub source_path: String,
    pub crop: CropState,
    pub basic: BasicAdjustments,
    pub curves: CurvesState,
    pub hsl: HslState,
    pub grading: GradingState,
    pub lut: LutState,
    pub effects: EffectsState,
    pub ai: AiState,
}

impl Default for EditState {
    fn default() -> Self {
        Self {
            version: 1,
            source_path: String::new(),
            crop: CropState::default(),
            basic: BasicAdjustments::default(),
            curves: CurvesState::default(),
            hsl: HslState::default(),
            grading: GradingState::default(),
            lut: LutState::default(),
            effects: EffectsState::default(),
            ai: AiState::default(),
        }
    }
}

pub fn sidecar_path(image_path: &str) -> String {
    format!("{}.lumaedit.json", image_path)
}

pub fn load_edit(image_path: &str) -> Result<Option<EditState>, String> {
    let path = sidecar_path(image_path);
    if !Path::new(&path).exists() {
        return Ok(None);
    }
    let data = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read sidecar file {}: {}", path, e))?;
    let state: EditState = serde_json::from_str(&data)
        .map_err(|e| format!("Failed to parse sidecar JSON {}: {}", path, e))?;
    Ok(Some(state))
}

pub fn save_edit(image_path: &str, state: &EditState) -> Result<(), String> {
    let path = sidecar_path(image_path);
    let data = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Failed to serialize edit state: {}", e))?;
    fs::write(&path, data)
        .map_err(|e| format!("Failed to write sidecar file {}: {}", path, e))?;
    Ok(())
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PresetData {
    pub basic: BasicAdjustments,
    pub curves: CurvesState,
    pub hsl: HslState,
    pub grading: GradingState,
    pub lut: LutState,
    pub effects: EffectsState,
}

impl Default for PresetData {
    fn default() -> Self {
        Self {
            basic: BasicAdjustments::default(),
            curves: CurvesState::default(),
            hsl: HslState::default(),
            grading: GradingState::default(),
            lut: LutState::default(),
            effects: EffectsState::default(),
        }
    }
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub id: String,
    pub name: String,
    pub builtin: bool,
    pub data: PresetData,
}

impl Default for Preset {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: String::new(),
            builtin: false,
            data: PresetData::default(),
        }
    }
}
