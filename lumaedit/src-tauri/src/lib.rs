pub mod models;
pub mod files;
pub mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            crate::commands::files::open_image_info,
            crate::commands::files::read_image_bytes,
            crate::commands::files::list_folder_images,
            crate::commands::files::load_edit,
            crate::commands::files::save_edit,
            crate::commands::luts::list_luts,
            crate::commands::luts::read_lut,
            crate::commands::luts::import_lut,
            crate::commands::presets::list_presets,
            crate::commands::presets::save_preset,
            crate::commands::presets::delete_preset,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    #[test]
    fn dummy_rust_test() {
        assert_eq!(2 + 2, 4);
    }
}
