//! System tray / menu bar (SRD §4.1).
use crate::{access, commands, popup, AppState};
use std::sync::atomic::Ordering;
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager,
};

/// Tray items that must stay in sync with app state.
pub struct TrayItems {
    pub private: CheckMenuItem<tauri::Wry>,
}

pub fn build(app: &AppHandle, private: bool) -> tauri::Result<CheckMenuItem<tauri::Wry>> {
    let open = MenuItem::with_id(app, "open", "Open clipboard", true, None::<&str>)?;
    let pause = CheckMenuItem::with_id(app, "pause", "Pause monitoring", true, false, None::<&str>)?;
    let private_item = CheckMenuItem::with_id(app, "private", "Private mode (don't record)", true, private, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings…", true, None::<&str>)?;
    let perm = MenuItem::with_id(app, "perm", "Grant paste permission…", true, None::<&str>)?;
    let clear = MenuItem::with_id(app, "clear", "Clear history", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit AntiqueBoard", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&open, &pause, &private_item, &settings, &perm, &sep1, &clear, &sep2, &quit])?;

    let mut b = TrayIconBuilder::new().tooltip("AntiqueBoard").menu(&menu);
    if let Some(icon) = app.default_window_icon() {
        b = b.icon(icon.clone());
    }
    b.on_menu_event(|app, ev| match ev.id.as_ref() {
        "open" => popup::show(app),
        "settings" => {
            popup::show(app);
            let _ = app.emit("open-settings", ());
        }
        "pause" => {
            let st = app.state::<AppState>();
            let was = st.paused.fetch_xor(true, Ordering::Relaxed);
            eprintln!("clipboard monitoring {}", if was { "resumed" } else { "paused" });
        }
        "private" => {
            let on = !app.state::<AppState>().private.load(Ordering::Relaxed);
            commands::apply_private(app, on);
        }
        "perm" => access::request(),
        "clear" => {
            commands::clear_all(app);
        }
        "quit" => app.exit(0),
        _ => {}
    })
    .build(app)?;
    Ok(private_item)
}
