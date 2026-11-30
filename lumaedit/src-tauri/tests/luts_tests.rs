use std::fs;
use lumaedit_lib::commands::luts::{list_luts_in_dir, read_lut_from_dir, import_lut_to_dir};

#[test]
fn test_list_luts_empty_or_non_existent_dir() {
    let temp_dir = std::env::temp_dir().join("lumaedit_test_luts_empty");
    if temp_dir.exists() {
        let _ = fs::remove_dir_all(&temp_dir);
    }

    let luts = list_luts_in_dir(&temp_dir.to_string_lossy()).unwrap();
    assert!(luts.is_empty());
}

#[test]
fn test_list_luts_filters_only_cube_files() {
    let temp_dir = std::env::temp_dir().join("lumaedit_test_luts_filter");
    let _ = fs::remove_dir_all(&temp_dir);
    fs::create_dir_all(&temp_dir).unwrap();

    fs::write(temp_dir.join("test1.cube"), "TITLE \"Test 1\"").unwrap();
    fs::write(temp_dir.join("test2.CUBE"), "TITLE \"Test 2\"").unwrap();
    fs::write(temp_dir.join("ignored.txt"), "hello").unwrap();
    fs::write(temp_dir.join("image.png"), "fake png").unwrap();

    let mut luts = list_luts_in_dir(&temp_dir.to_string_lossy()).unwrap();
    luts.sort();

    assert_eq!(luts.len(), 2);
    assert!(luts.contains(&"test1.cube".to_string()));
    assert!(luts.contains(&"test2.CUBE".to_string()));

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_read_lut_success_and_error() {
    let temp_dir = std::env::temp_dir().join("lumaedit_test_luts_read");
    let _ = fs::remove_dir_all(&temp_dir);
    fs::create_dir_all(&temp_dir).unwrap();

    let sample_content = "TITLE \"Test Read\"\nLUT_3D_SIZE 2\n";
    fs::write(temp_dir.join("sample.cube"), sample_content).unwrap();

    let content = read_lut_from_dir(&temp_dir.to_string_lossy(), "sample.cube").unwrap();
    assert_eq!(content, sample_content);

    let err = read_lut_from_dir(&temp_dir.to_string_lossy(), "nonexistent.cube");
    assert!(err.is_err());

    // Directory traversal attempt
    let traversal_err = read_lut_from_dir(&temp_dir.to_string_lossy(), "../outside.cube");
    assert!(traversal_err.is_err());

    let _ = fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_import_lut() {
    let temp_luts_dir = std::env::temp_dir().join("lumaedit_test_import_dest");
    let temp_src_dir = std::env::temp_dir().join("lumaedit_test_import_src");
    let _ = fs::remove_dir_all(&temp_luts_dir);
    let _ = fs::remove_dir_all(&temp_src_dir);
    fs::create_dir_all(&temp_luts_dir).unwrap();
    fs::create_dir_all(&temp_src_dir).unwrap();

    let src_file = temp_src_dir.join("custom_film.cube");
    fs::write(&src_file, "TITLE \"Custom Film\"\nLUT_3D_SIZE 2").unwrap();

    let imported_id = import_lut_to_dir(
        &temp_luts_dir.to_string_lossy(),
        &src_file.to_string_lossy(),
    ).unwrap();

    assert_eq!(imported_id, "custom_film.cube");
    assert!(temp_luts_dir.join("custom_film.cube").exists());

    // Non-cube file import should be rejected
    let txt_file = temp_src_dir.join("notes.txt");
    fs::write(&txt_file, "notes").unwrap();
    let err = import_lut_to_dir(&temp_luts_dir.to_string_lossy(), &txt_file.to_string_lossy());
    assert!(err.is_err());

    let _ = fs::remove_dir_all(&temp_luts_dir);
    let _ = fs::remove_dir_all(&temp_src_dir);
}
