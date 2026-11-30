use lumaedit_lib::commands::presets::*;
use lumaedit_lib::models::Preset;
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};

#[test]
fn test_builtin_presets_exist() {
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().subsec_nanos();
    let temp_dir = std::env::temp_dir().join(format!("lumaedit_presets_{}", nanos));
    let dir_str = temp_dir.to_str().unwrap();

    let presets = list_presets_in_dir(dir_str).expect("list_presets should succeed");
    assert_eq!(presets.len(), 8);

    let names: Vec<String> = presets.iter().map(|p| p.name.clone()).collect();
    assert!(names.contains(&"Clean Boost".to_string()));
    assert!(names.contains(&"Warm Portrait".to_string()));
    assert!(names.contains(&"Cool Cinema".to_string()));
    assert!(names.contains(&"Teal and Orange".to_string()));
    assert!(names.contains(&"Matte Fade".to_string()));
    assert!(names.contains(&"Black and White".to_string()));
    assert!(names.contains(&"Vivid Landscape".to_string()));
    assert!(names.contains(&"Soft Film".to_string()));

    for p in &presets {
        assert!(p.builtin, "Built-in presets must have builtin = true");
    }

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_builtin_presets_cannot_be_deleted() {
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().subsec_nanos();
    let temp_dir = std::env::temp_dir().join(format!("lumaedit_presets_{}", nanos));
    let dir_str = temp_dir.to_str().unwrap();

    let err = delete_preset_in_dir(dir_str, "clean-boost").expect_err("Should not allow deleting built-in");
    assert!(err.contains("built-in"), "Error should mention built-in");

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_custom_preset_save_list_delete() {
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().subsec_nanos();
    let temp_dir = std::env::temp_dir().join(format!("lumaedit_presets_{}", nanos));
    let dir_str = temp_dir.to_str().unwrap();

    let mut custom = Preset::default();
    custom.id = "my-preset".to_string();
    custom.name = "My Custom Preset".to_string();
    custom.builtin = false;
    custom.data.basic.contrast = 25.0;

    // Save custom preset
    save_preset_in_dir(dir_str, custom.clone()).expect("Saving custom preset should succeed");

    // List should now have 9 presets
    let presets = list_presets_in_dir(dir_str).expect("list_presets should succeed");
    assert_eq!(presets.len(), 9);
    assert!(presets.iter().any(|p| p.id == "my-preset" && !p.builtin));

    // Delete custom preset
    delete_preset_in_dir(dir_str, "my-preset").expect("Deleting custom preset should succeed");

    // List should be back to 8
    let presets_after = list_presets_in_dir(dir_str).expect("list_presets should succeed");
    assert_eq!(presets_after.len(), 8);
    assert!(!presets_after.iter().any(|p| p.id == "my-preset"));

    let _ = fs::remove_dir_all(&temp_dir);
}
