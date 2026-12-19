//! Thin native shell around the web app. The menu bar is built by the web app
//! (apps/app/src/nativeMenu.ts) from the same definition the command palette uses.
//! Native open and save dialogs come from the dialog plugin; these commands read and
//! write the chosen files.

use std::fs;

#[tauri::command]
fn write_file(path: String, data: Vec<u8>) -> Result<(), String> {
    fs::write(&path, data).map_err(|e| format!("Could not save {path}: {e}"))
}

#[tauri::command]
fn read_file(path: String) -> Result<Vec<u8>, String> {
    fs::read(&path).map_err(|e| format!("Could not open {path}: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![write_file, read_file])
        .run(tauri::generate_context!())
        .expect("error while running the Ligate desktop app");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_and_reads_back() {
        let path = std::env::temp_dir().join("ligate-desktop-test.gb");
        let path = path.to_string_lossy().to_string();
        write_file(path.clone(), b"LOCUS".to_vec()).unwrap();
        assert_eq!(read_file(path.clone()).unwrap(), b"LOCUS");
        let _ = fs::remove_file(path);
    }
}
