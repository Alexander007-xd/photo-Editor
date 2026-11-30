use lumaedit_lib::models::*;
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};

#[test]
fn test_serde_round_trip() {
    let json_data = r#"{
        "version": 1,
        "sourcePath": "C:/photos/test.jpg",
        "crop": {
            "x": 0.0,
            "y": 0.0,
            "width": 1.0,
            "height": 1.0,
            "angle": 0.0,
            "rotate90": 0,
            "flipH": false,
            "flipV": false,
            "aspect": "free"
        },
        "basic": {
            "temperature": 10.0,
            "tint": -5.0,
            "exposure": 0.5,
            "contrast": 20.0,
            "highlights": -15.0,
            "shadows": 25.0,
            "whites": 5.0,
            "blacks": -10.0,
            "saturation": 15.0,
            "vibrance": 12.0
        },
        "curves": {
            "master": [{"x": 0.0, "y": 0.0}, {"x": 1.0, "y": 1.0}],
            "red": [{"x": 0.0, "y": 0.0}, {"x": 1.0, "y": 1.0}],
            "green": [{"x": 0.0, "y": 0.0}, {"x": 1.0, "y": 1.0}],
            "blue": [{"x": 0.0, "y": 0.0}, {"x": 1.0, "y": 1.0}]
        },
        "hsl": {
            "red": {"hue": 0.0, "sat": 0.0, "lum": 0.0},
            "orange": {"hue": 5.0, "sat": 10.0, "lum": -2.0},
            "yellow": {"hue": 0.0, "sat": 0.0, "lum": 0.0},
            "green": {"hue": 0.0, "sat": 0.0, "lum": 0.0},
            "aqua": {"hue": 0.0, "sat": 0.0, "lum": 0.0},
            "blue": {"hue": -10.0, "sat": 15.0, "lum": 5.0},
            "purple": {"hue": 0.0, "sat": 0.0, "lum": 0.0},
            "magenta": {"hue": 0.0, "sat": 0.0, "lum": 0.0}
        },
        "grading": {
            "shadows": {"hue": 210.0, "sat": 20.0, "lum": -5.0},
            "midtones": {"hue": 40.0, "sat": 10.0, "lum": 0.0},
            "highlights": {"hue": 50.0, "sat": 15.0, "lum": 5.0},
            "blending": 60.0,
            "balance": 10.0
        },
        "lut": {
            "lutId": "warm_vintage.cube",
            "intensity": 80.0
        },
        "effects": {
            "vignetteAmount": -25.0,
            "vignetteMidpoint": 45.0
        },
        "ai": {
            "backgroundMaskFile": "test.jpg.mask.png",
            "useMask": true
        }
    }"#;

    let edit_state: EditState = serde_json::from_str(json_data).expect("Failed to deserialize JSON");
    assert_eq!(edit_state.version, 1);
    assert_eq!(edit_state.source_path, "C:/photos/test.jpg");
    assert_eq!(edit_state.basic.temperature, 10.0);
    assert_eq!(edit_state.lut.lut_id, Some("warm_vintage.cube".to_string()));
    assert_eq!(edit_state.ai.use_mask, true);

    let serialized = serde_json::to_string(&edit_state).expect("Failed to serialize to JSON");
    let roundtrip: EditState = serde_json::from_str(&serialized).expect("Failed to deserialize serialized JSON");
    assert_eq!(edit_state, roundtrip);
}

#[test]
fn test_missing_sidecar_returns_none() {
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().subsec_nanos();
    let temp_dir = std::env::temp_dir().join(format!("lumaedit_test_{}", nanos));
    fs::create_dir_all(&temp_dir).unwrap();
    let photo_path = temp_dir.join("photo.jpg");
    fs::write(&photo_path, b"dummy photo content").unwrap();

    let loaded = load_edit(photo_path.to_str().unwrap()).expect("load_edit should not error on missing sidecar");
    assert!(loaded.is_none());

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_save_and_load_sidecar() {
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().subsec_nanos();
    let temp_dir = std::env::temp_dir().join(format!("lumaedit_test_{}", nanos));
    fs::create_dir_all(&temp_dir).unwrap();
    let photo_path = temp_dir.join("photo.jpg");
    fs::write(&photo_path, b"dummy photo content").unwrap();

    let mut state = EditState::default();
    state.source_path = photo_path.to_str().unwrap().to_string();
    state.basic.exposure = 1.25;

    save_edit(photo_path.to_str().unwrap(), &state).expect("save_edit should succeed");

    let expected_sidecar = temp_dir.join("photo.jpg.lumaedit.json");
    assert!(expected_sidecar.exists(), "Sidecar file should exist at expected path");

    let loaded = load_edit(photo_path.to_str().unwrap())
        .expect("load_edit should succeed")
        .expect("Sidecar should be found");
    assert_eq!(loaded.basic.exposure, 1.25);
    assert_eq!(loaded, state);

    let _ = fs::remove_dir_all(&temp_dir);
}
