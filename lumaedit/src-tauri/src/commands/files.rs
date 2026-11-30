use crate::models::{load_edit as load_edit_fn, save_edit as save_edit_fn, EditState};
pub use crate::files::*;

#[tauri::command]
pub fn load_edit(path: String) -> Result<Option<EditState>, String> {
    load_edit_fn(&path)
}

#[tauri::command]
pub fn save_edit(path: String, state: EditState) -> Result<(), String> {
    save_edit_fn(&path, &state)
}
