use std::fs;
use std::path::{Path, PathBuf};

pub fn default_luts_dir() -> PathBuf {
    if let Some(app_data) = std::env::var_os("APPDATA") {
        PathBuf::from(app_data).join("LumaEdit").join("luts")
    } else {
        PathBuf::from("luts")
    }
}

pub fn list_luts_in_dir(dir: &str) -> Result<Vec<String>, String> {
    let dir_path = Path::new(dir);
    if !dir_path.exists() {
        return Ok(Vec::new());
    }

    let entries = fs::read_dir(dir_path)
        .map_err(|e| format!("Failed to read LUT directory {}: {}", dir, e))?;

    let luts = entries
        .filter_map(|entry| entry.ok())
        .filter(|entry| {
            let path = entry.path();
            path.extension()
                .and_then(|ext| ext.to_str())
                .map(|ext| ext.eq_ignore_ascii_case("cube"))
                .unwrap_or(false)
        })
        .map(|entry| entry.file_name().to_string_lossy().to_string())
        .collect();

    Ok(luts)
}

pub fn read_lut_from_dir(dir: &str, lut_id: &str) -> Result<String, String> {
    if lut_id.contains("..") || lut_id.contains('/') || lut_id.contains('\\') {
        return Err("Invalid LUT identifier: path traversal is not allowed".to_string());
    }

    let file_path = Path::new(dir).join(lut_id);
    if !file_path.exists() {
        return Err(format!("LUT file does not exist: {}", file_path.display()));
    }

    fs::read_to_string(&file_path)
        .map_err(|e| format!("Failed to read LUT {}: {}", file_path.display(), e))
}

pub fn import_lut_to_dir(dir: &str, src_path: &str) -> Result<String, String> {
    let src = Path::new(src_path);
    if !src.exists() {
        return Err(format!("Source LUT file does not exist: {}", src_path));
    }

    let ext = src.extension().and_then(|e| e.to_str());
    if !matches!(ext, Some(e) if e.eq_ignore_ascii_case("cube")) {
        return Err("Only .cube files can be imported as LUTs".to_string());
    }

    let file_name = src
        .file_name()
        .ok_or_else(|| "Invalid source file path".to_string())?
        .to_string_lossy()
        .to_string();

    let dest_dir = Path::new(dir);
    if !dest_dir.exists() {
        fs::create_dir_all(dest_dir)
            .map_err(|e| format!("Failed to create LUT directory {}: {}", dir, e))?;
    }

    let dest_path = dest_dir.join(&file_name);
    fs::copy(src, &dest_path)
        .map_err(|e| format!("Failed to copy LUT from {} to {}: {}", src_path, dest_path.display(), e))?;

    Ok(file_name)
}

#[tauri::command]
pub fn list_luts() -> Result<Vec<String>, String> {
    let dir = default_luts_dir();
    list_luts_in_dir(&dir.to_string_lossy())
}

#[tauri::command]
pub fn read_lut(lut_id: String) -> Result<String, String> {
    let dir = default_luts_dir();
    read_lut_from_dir(&dir.to_string_lossy(), &lut_id)
}

#[tauri::command]
pub fn import_lut(src_path: String) -> Result<String, String> {
    let dir = default_luts_dir();
    import_lut_to_dir(&dir.to_string_lossy(), &src_path)
}
