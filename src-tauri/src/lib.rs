mod access;
mod clipboard;
mod commands;
mod db;
mod paste;
mod popup;
mod prev_app;
mod tray;

use std::{
    path::{Path, PathBuf},
    sync::{atomic::AtomicBool, Mutex},
};
use tauri::{Manager, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

pub struct AppState {
    pub db: Mutex<rusqlite::Connection>,
    pub data_dir: PathBuf,
    /// Hash of the last content AntiqueBoard itself wrote to the OS clipboard.
    pub last_written: Mutex<Option<String>>,
    /// The item that currently sits on the system clipboard (what a normal paste inserts).
    pub active_id: Mutex<Option<i64>>,
    pub paused: AtomicBool,
    /// Private mode: clipboard changes are not recorded at all (persisted in app_settings).
    pub private: AtomicBool,
    /// Process that had focus before the popup opened (macOS), restored after paste/close.
    pub prev_app: Mutex<Option<i32>>,
}

pub const DEFAULT_ACCEL: &str = if cfg!(target_os = "macos") { "Super+Control+KeyV" } else { "Control+Alt+KeyV" };

fn default_shortcut() -> Shortcut {
    if cfg!(target_os = "macos") {
        Shortcut::new(Some(Modifiers::SUPER | Modifiers::CONTROL), Code::KeyV)
    } else {
        Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyV)
    }
}

pub fn register_saved_or_default(app: &tauri::AppHandle, dir: &Path) -> Result<(), String> {
    let saved = std::fs::read_to_string(dir.join("shortcut.txt")).ok().and_then(|s| s.trim().parse::<Shortcut>().ok());
    let gs = app.global_shortcut();
    if let Some(sc) = saved {
        if gs.register(sc).is_ok() {
            return Ok(());
        }
    }
    gs.register(default_shortcut()).map_err(|e| e.to_string())
}

/// Before the rename the app lived in `app.cursorclip.desktop` with `cursorclip.db`.
/// Move that data over once and repair absolute image paths stored in the database.
fn migrate_legacy(dir: &Path) {
    let mut old_dir = None;
    if let Some(parent) = dir.parent() {
        let old = parent.join("app.cursorclip.desktop");
        if !dir.exists() && old.exists() && std::fs::rename(&old, dir).is_ok() {
            old_dir = Some(old);
        }
    }
    let (old_db, new_db) = (dir.join("cursorclip.db"), dir.join("antiqueboard.db"));
    if old_db.exists() && !new_db.exists() {
        for ext in ["", "-wal", "-shm"] {
            let _ = std::fs::rename(dir.join(format!("cursorclip.db{ext}")), dir.join(format!("antiqueboard.db{ext}")));
        }
    }
    if let Some(old) = old_dir {
        if let Ok(conn) = db::open(&new_db) {
            let (o, n) = (old.to_string_lossy().to_string(), dir.to_string_lossy().to_string());
            let _ = conn.execute(
                "UPDATE clipboard_items SET file_path=replace(file_path,?1,?2), thumbnail_path=replace(thumbnail_path,?1,?2)",
                rusqlite::params![o, n],
            );
        }
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _sc, ev| {
                    if ev.state() == ShortcutState::Pressed {
                        popup::toggle(app);
                    }
                })
                .build(),
        )
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
            migrate_legacy(&dir);
            std::fs::create_dir_all(dir.join("images")).map_err(|e| e.to_string())?;
            let conn = db::open(&dir.join("antiqueboard.db")).map_err(|e| e.to_string())?;
            for f in db::enforce_limit(&conn) {
                let _ = std::fs::remove_file(f);
            }
            let private = db::get_setting(&conn, "private_mode").as_deref() == Some("1");
            let active = db::list(&conn, 1).ok().and_then(|r| r.first().map(|x| x.id));
            eprintln!("AntiqueBoard {} starting (data: {})", env!("CARGO_PKG_VERSION"), dir.display());
            app.manage(AppState {
                db: Mutex::new(conn),
                data_dir: dir.clone(),
                last_written: Mutex::new(None),
                active_id: Mutex::new(active),
                paused: AtomicBool::new(false),
                private: AtomicBool::new(private),
                prev_app: Mutex::new(None),
            });

            let private_item = tray::build(app.handle(), private)?;
            app.manage(tray::TrayItems { private: private_item });
            if let Err(e) = register_saved_or_default(app.handle(), &dir) {
                eprintln!("global shortcut not registered (conflict?): {e}");
            }
            clipboard::spawn(app.handle().clone());
            // macOS: prompt once at startup so the app appears in Privacy > Accessibility.
            if !access::is_trusted(true) {
                eprintln!("Accessibility permission not granted yet: automatic paste is disabled until it is");
            }

            if let Some(win) = app.get_webview_window("popup") {
                let w = win.clone();
                win.on_window_event(move |e| {
                    // close when clicking outside (focus lost)
                    if let WindowEvent::Focused(false) = e {
                        let _ = w.hide();
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_items,
            commands::get_item_full,
            commands::paste_item,
            commands::toggle_pin,
            commands::delete_item,
            commands::clear_history,
            commands::hide_popup,
            commands::set_popup_size,
            commands::set_paused,
            commands::set_global_shortcut,
            commands::get_global_shortcut,
            commands::accessibility_status,
            commands::request_accessibility,
            commands::get_privacy,
            commands::set_private,
            commands::get_retention,
            commands::set_retention,
            commands::add_exclusion,
            commands::remove_exclusion,
        ])
        .run(tauri::generate_context!())
        .expect("error while running AntiqueBoard");
}
