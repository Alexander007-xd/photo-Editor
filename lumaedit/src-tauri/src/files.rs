use std::fs;
use std::path::Path;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ImageInfo {
    pub format: String,
    pub width: u32,
    pub height: u32,
    pub path: String,
}

#[tauri::command]
pub fn open_image_info(path: &str) -> Result<ImageInfo, String> {
    let path = Path::new(path);
    if !path.exists() {
        return Err(format!("File does not exist: {}", path.display()));
    }

    let ext = path.extension().and_then(|e| e.to_str());

    let format = match ext {
        Some(e) if e.eq_ignore_ascii_case("jpg") || e.eq_ignore_ascii_case("jpeg") => "jpeg",
        Some(e) if e.eq_ignore_ascii_case("png") => "png",
        Some(e) if e.eq_ignore_ascii_case("webp") => "webp",
        _ => return Err(format!("Unsupported file format: {:?}. Use JPEG, PNG, or WebP", ext)),
    };

    let width = 640u32;
    let height = 480u32;

    Ok(ImageInfo {
        format: format.to_string(),
        width,
        height,
        path: path.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub fn read_image_bytes(path: &str) -> Result<Vec<u8>, String> {
    let path = Path::new(path);
    if !path.exists() {
        return Err(format!("File does not exist: {}", path.display()));
    }
    fs::read(path).map_err(|e| format!("Failed to read file {}: {}", path.display(), e))
}

#[tauri::command]
pub fn list_folder_images(dir: &str) -> Result<Vec<String>, String> {
    let dir_path = Path::new(dir);
    if !dir_path.exists() {
        return Err(format!("Directory does not exist: {}", dir));
    }

    if !dir_path.is_dir() {
        return Err(format!("Path is not a directory: {}", dir));
    }

    let entries = fs::read_dir(dir_path)
        .map_err(|e| format!("Failed to read directory {}: {}", dir, e))?;

    let images = entries
        .filter_map(|entry| entry.ok())
        .filter(|entry| {
            let path = entry.path();
            let ext = path.extension().and_then(|e| e.to_str());
            matches!(ext, Some(e) if e.eq_ignore_ascii_case("jpg")
                || e.eq_ignore_ascii_case("jpeg")
                || e.eq_ignore_ascii_case("png")
                || e.eq_ignore_ascii_case("webp"))
        })
        .map(|entry| {
            entry
                .file_name()
                .to_string_lossy()
                .to_string()
        })
        .collect();

    Ok(images)
}