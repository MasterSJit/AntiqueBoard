//! Tauri IPC surface used by the React UI.
use crate::{access, db, paste, popup, AppState};
use arboard::{Clipboard, ImageData};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use std::{borrow::Cow, time::Duration};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemDto {
    id: String,
    kind: String,
    text: Option<String>,
    image: Option<String>,
    width: Option<i64>,
    height: Option<i64>,
    bytes: i64,
    created_at: i64,
    pinned: bool,
    uses: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listing {
    items: Vec<ItemDto>,
    active_id: Option<String>,
}

#[derive(Serialize)]
pub struct Full {
    text: Option<String>,
    image: Option<String>,
}

fn data_url(path: &str) -> Option<String> {
    std::fs::read(path).ok().map(|b| format!("data:image/png;base64,{}", STANDARD.encode(b)))
}

fn parse_id(id: &str) -> Result<i64, String> {
    id.parse::<i64>().map_err(|_| "invalid id".to_string())
}

#[tauri::command]
pub fn list_items(state: State<AppState>) -> Result<Listing, String> {
    let rows = {
        let db = state.db.lock().unwrap();
        db::list(&db, 300).map_err(|e| e.to_string())?
    };
    let items = rows
        .into_iter()
        .map(|r| ItemDto {
            id: r.id.to_string(),
            kind: r.kind,
            text: r.text.map(|t| t.chars().take(2000).collect()),
            image: r.thumb_path.as_deref().and_then(data_url),
            width: r.width,
            height: r.height,
            bytes: r.size,
            created_at: r.updated_at,
            pinned: r.pinned,
            uses: r.uses,
        })
        .collect();
    let active_id = state.active_id.lock().unwrap().map(|i| i.to_string());
    Ok(Listing { items, active_id })
}

#[tauri::command]
pub fn get_item_full(state: State<AppState>, id: String) -> Result<Full, String> {
    let row = {
        let db = state.db.lock().unwrap();
        db::get(&db, parse_id(&id)?)
    }
    .ok_or("item not found")?;
    Ok(Full { text: row.text, image: row.file_path.as_deref().and_then(data_url) })
}

#[tauri::command]
pub fn paste_item(app: AppHandle, state: State<AppState>, id: String) -> Result<(), String> {
    let id = parse_id(&id)?;
    let row = {
        let db = state.db.lock().unwrap();
        db::get(&db, id)
    }
    .ok_or("item not found")?;
    let mut cb = Clipboard::new().map_err(|e| e.to_string())?;
    // Remember our own write so the watcher doesn't record it as a new external copy (SRD §9.5).
    *state.last_written.lock().unwrap() = Some(row.hash.clone());
    match (row.file_path.as_deref(), row.text.as_deref()) {
        (Some(path), _) => {
            let img = image::open(path).map_err(|e| format!("image file missing: {e}"))?.to_rgba8();
            let (w, h) = (img.width() as usize, img.height() as usize);
            cb.set_image(ImageData { width: w, height: h, bytes: Cow::Owned(img.into_raw()) })
                .map_err(|e| e.to_string())?;
        }
        (None, Some(text)) => cb.set_text(text.to_string()).map_err(|e| e.to_string())?,
        _ => return Err("empty item".into()),
    }
    {
        let db = state.db.lock().unwrap();
        db::touch(&db, id).map_err(|e| e.to_string())?;
    }
    *state.active_id.lock().unwrap() = Some(id);
    popup::hide_and_restore(&app);
    if access::is_trusted(false) {
        paste::send_after(Duration::from_millis(220));
    } else {
        // The item is on the clipboard; the user can press the normal paste shortcut.
        eprintln!("paste keystroke skipped: Accessibility permission missing");
        access::request();
        let _ = app.emit("paste-needs-permission", ());
    }
    let _ = app.emit("clipboard-changed", ());
    Ok(())
}

#[tauri::command]
pub fn toggle_pin(state: State<AppState>, id: String) -> Result<(), String> {
    let db = state.db.lock().unwrap();
    db::toggle_pin(&db, parse_id(&id)?).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_item(state: State<AppState>, id: String) -> Result<(), String> {
    let id = parse_id(&id)?;
    let files = {
        let db = state.db.lock().unwrap();
        db::delete(&db, id)
    };
    for f in files {
        let _ = std::fs::remove_file(f);
    }
    let mut a = state.active_id.lock().unwrap();
    if *a == Some(id) {
        *a = None;
    }
    Ok(())
}

pub fn clear_all(app: &AppHandle) {
    let state = app.state::<AppState>();
    let files = {
        let db = state.db.lock().unwrap();
        db::clear_unpinned(&db)
    };
    for f in files {
        let _ = std::fs::remove_file(f);
    }
    *state.active_id.lock().unwrap() = None;
    let _ = app.emit("clipboard-changed", ());
}

#[tauri::command]
pub fn clear_history(app: AppHandle) {
    clear_all(&app);
}

#[tauri::command]
pub fn hide_popup(app: AppHandle) {
    popup::hide_and_restore(&app);
}

#[tauri::command]
pub fn set_popup_size(app: AppHandle, width: f64, height: f64) {
    popup::set_size(&app, width, height);
}

#[tauri::command]
pub fn set_paused(state: State<AppState>, paused: bool) {
    state.paused.store(paused, std::sync::atomic::Ordering::Relaxed);
}

/// Re-register the global popup shortcut, e.g. "CommandOrControl+Alt+V". Persisted across restarts.
#[tauri::command]
pub fn set_global_shortcut(app: AppHandle, state: State<AppState>, accelerator: String) -> Result<(), String> {
    let sc: Shortcut = accelerator.parse().map_err(|e| format!("invalid shortcut: {e}"))?;
    let gs = app.global_shortcut();
    gs.unregister_all().map_err(|e| e.to_string())?;
    if let Err(e) = gs.register(sc) {
        let _ = crate::register_saved_or_default(&app, &state.data_dir); // restore previous
        return Err(format!("could not register (conflict?): {e}"));
    }
    std::fs::write(state.data_dir.join("shortcut.txt"), accelerator).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_global_shortcut(state: State<AppState>) -> String {
    std::fs::read_to_string(state.data_dir.join("shortcut.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| s.parse::<Shortcut>().is_ok())
        .unwrap_or_else(|| crate::DEFAULT_ACCEL.to_string())
}

#[tauri::command]
pub fn accessibility_status() -> bool {
    access::is_trusted(false)
}

#[tauri::command]
pub fn request_accessibility() -> bool {
    access::request();
    access::is_trusted(false)
}

// ---- privacy --------------------------------------------------------------------------

#[derive(Serialize)]
pub struct AppRef {
    id: Option<i64>,
    bundle: String,
    name: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Privacy {
    private: bool,
    excluded: Vec<AppRef>,
    recent: Vec<AppRef>,
    /// Whether this platform can tell which app a copy came from (macOS only for now).
    source_detection: bool,
}

/// Switch private mode on/off from anywhere (tray or UI): persists, syncs the tray check, notifies the UI.
pub fn apply_private(app: &AppHandle, on: bool) {
    let state = app.state::<AppState>();
    state.private.store(on, std::sync::atomic::Ordering::Relaxed);
    if let Ok(db) = state.db.lock() {
        let _ = db::set_setting(&db, "private_mode", if on { "1" } else { "0" });
    }
    if let Some(items) = app.try_state::<crate::tray::TrayItems>() {
        let _ = items.private.set_checked(on);
    }
    let _ = app.emit("private-changed", on);
}

#[tauri::command]
pub fn get_privacy(state: State<AppState>) -> Privacy {
    let db = state.db.lock().unwrap();
    let excluded = db::excluded_list(&db);
    let recent = db::recent_sources(&db, 12)
        .into_iter()
        .filter(|(b, _)| !excluded.iter().any(|e| e.bundle.eq_ignore_ascii_case(b)))
        .map(|(bundle, name)| AppRef { id: None, bundle, name })
        .collect();
    Privacy {
        private: state.private.load(std::sync::atomic::Ordering::Relaxed),
        excluded: excluded.into_iter().map(|a| AppRef { id: Some(a.id), bundle: a.bundle, name: a.name }).collect(),
        recent,
        source_detection: cfg!(target_os = "macos"),
    }
}

#[tauri::command]
pub fn set_private(app: AppHandle, on: bool) {
    apply_private(&app, on);
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Retention {
    max_items: i64,
    days: i64,
    stored: i64,
    pinned: i64,
}

fn retention_dto(db: &rusqlite::Connection) -> Retention {
    let (max_items, days) = db::retention(db);
    let (stored, pinned) = db::counts(db);
    Retention { max_items, days, stored, pinned }
}

#[tauri::command]
pub fn get_retention(state: State<AppState>) -> Retention {
    retention_dto(&state.db.lock().unwrap())
}

/// Save the history limits and apply them right away (pinned items are never removed).
#[tauri::command]
pub fn set_retention(app: AppHandle, state: State<AppState>, max_items: i64, days: i64) -> Result<Retention, String> {
    let (dto, files) = {
        let db = state.db.lock().unwrap();
        db::set_retention(&db, max_items, days)?;
        let files = db::enforce_limit(&db);
        (retention_dto(&db), files)
    };
    for f in files {
        let _ = std::fs::remove_file(f);
    }
    let _ = app.emit("clipboard-changed", ());
    Ok(dto)
}

#[tauri::command]
pub fn add_exclusion(state: State<AppState>, bundle: String, name: String) -> Result<(), String> {
    if bundle.trim().is_empty() {
        return Err("Enter an app identifier, e.g. com.example.App".into());
    }
    let db = state.db.lock().unwrap();
    db::excluded_add(&db, &bundle, &name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn remove_exclusion(state: State<AppState>, id: i64) -> Result<(), String> {
    let db = state.db.lock().unwrap();
    db::excluded_remove(&db, id).map_err(|e| e.to_string())
}
