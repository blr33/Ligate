//! The desktop shell. The application itself is the web bundle in `dist`;
//! this crate only opens the window and wires up file access.

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Ligate");
}
