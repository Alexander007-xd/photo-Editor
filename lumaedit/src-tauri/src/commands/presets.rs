use std::fs;
use std::path::{Path, PathBuf};
use crate::models::{Preset, PresetData};

pub fn default_presets_dir() -> PathBuf {
    if let Some(app_data) = std::env::var_os("APPDATA") {
        PathBuf::from(app_data).join("LumaEdit").join("presets")
    } else {
        PathBuf::from("presets")
    }
}

pub fn builtin_presets() -> Vec<Preset> {
    let make_preset = |id: &str, name: &str, modify: fn(&mut PresetData)| -> Preset {
        let mut data = PresetData::default();
        modify(&mut data);
        Preset {
            id: id.to_string(),
            name: name.to_string(),
            builtin: true,
            data,
        }
    };

    vec![
        make_preset("clean-boost", "Clean Boost", |d| {
            d.basic.exposure = 0.3;
            d.basic.contrast = 10.0;
            d.basic.vibrance = 15.0;
        }),
        make_preset("warm-portrait", "Warm Portrait", |d| {
            d.basic.temperature = 15.0;
            d.basic.tint = 5.0;
            d.basic.highlights = -10.0;
            d.basic.shadows = 10.0;
        }),
        make_preset("cool-cinema", "Cool Cinema", |d| {
            d.basic.temperature = -15.0;
            d.basic.tint = -5.0;
            d.basic.contrast = 15.0;
            d.grading.shadows.hue = 210.0;
            d.grading.shadows.sat = 15.0;
        }),
        make_preset("teal-and-orange", "Teal and Orange", |d| {
            d.grading.shadows.hue = 190.0;
            d.grading.shadows.sat = 25.0;
            d.grading.highlights.hue = 30.0;
            d.grading.highlights.sat = 20.0;
        }),
        make_preset("matte-fade", "Matte Fade", |d| {
            d.basic.contrast = -20.0;
            d.basic.blacks = 15.0;
            d.effects.vignette_amount = -10.0;
        }),
        make_preset("black-and-white", "Black and White", |d| {
            d.basic.saturation = -100.0;
            d.basic.contrast = 20.0;
        }),
        make_preset("vivid-landscape", "Vivid Landscape", |d| {
            d.basic.contrast = 20.0;
            d.basic.saturation = 20.0;
            d.basic.vibrance = 25.0;
            d.basic.highlights = -15.0;
            d.basic.shadows = 15.0;
        }),
        make_preset("soft-film", "Soft Film", |d| {
            d.basic.contrast = -10.0;
            d.basic.highlights = -20.0;
            d.basic.shadows = 10.0;
            d.effects.vignette_amount = -15.0;
            d.effects.vignette_midpoint = 60.0;
        }),
    ]
}

pub fn list_presets_in_dir(dir: &str) -> Result<Vec<Preset>, String> {
    let mut presets = builtin_presets();
    let dir_path = Path::new(dir);
    if !dir_path.exists() {
        return Ok(presets);
    }

    let entries = fs::read_dir(dir_path)
        .map_err(|e| format!("Failed to read presets directory {}: {}", dir, e))?;

    for entry in entries.filter_map(|e| e.ok()) {
        let path = entry.path();
        if path.extension().and_then(|ext| ext.to_str()) == Some("json") {
            if let Ok(content) = fs::read_to_string(&path) {
                if let Ok(preset) = serde_json::from_str::<Preset>(&content) {
                    // Avoid duplicate if custom overrides built-in id
                    presets.retain(|p| p.id != preset.id);
                    presets.push(preset);
                }
            }
        }
    }

    Ok(presets)
}

pub fn save_preset_in_dir(dir: &str, preset: Preset) -> Result<(), String> {
    let dir_path = Path::new(dir);
    if !dir_path.exists() {
        fs::create_dir_all(dir_path)
            .map_err(|e| format!("Failed to create presets directory {}: {}", dir, e))?;
    }
    let file_path = dir_path.join(format!("{}.json", preset.id));
    let json = serde_json::to_string_pretty(&preset)
        .map_err(|e| format!("Failed to serialize preset: {}", e))?;
    fs::write(&file_path, json)
        .map_err(|e| format!("Failed to write preset file {}: {}", file_path.display(), e))?;
    Ok(())
}

pub fn delete_preset_in_dir(dir: &str, id: &str) -> Result<(), String> {
    let builtins = builtin_presets();
    if builtins.iter().any(|p| p.id == id) {
        return Err("Cannot delete built-in preset".to_string());
    }

    let file_path = Path::new(dir).join(format!("{}.json", id));
    if file_path.exists() {
        fs::remove_file(&file_path)
            .map_err(|e| format!("Failed to delete preset file {}: {}", file_path.display(), e))?;
    }
    Ok(())
}

#[tauri::command]
pub fn list_presets() -> Result<Vec<Preset>, String> {
    let dir = default_presets_dir();
    list_presets_in_dir(&dir.to_string_lossy())
}

#[tauri::command]
pub fn save_preset(preset: Preset) -> Result<(), String> {
    let dir = default_presets_dir();
    save_preset_in_dir(&dir.to_string_lossy(), preset)
}

#[tauri::command]
pub fn delete_preset(id: String) -> Result<(), String> {
    let dir = default_presets_dir();
    delete_preset_in_dir(&dir.to_string_lossy(), &id)
}
