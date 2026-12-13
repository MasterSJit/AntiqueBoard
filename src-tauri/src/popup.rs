//! Floating popup window: placement beside the cursor on the cursor's monitor (SRD §5.1).
use crate::{prev_app, AppState};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition};

const GAP: f64 = 14.0;
const MARGIN: f64 = 10.0;

pub fn toggle(app: &AppHandle) {
    match app.get_webview_window("popup") {
        Some(w) if w.is_visible().unwrap_or(false) => hide_and_restore(app),
        _ => show(app),
    }
}

/// Hide the popup and give focus back to the app that was in front before it opened.
pub fn hide_and_restore(app: &AppHandle) {
    hide(app);
    // Hiding the whole (accessory) app makes macOS re-activate the previously active app.
    #[cfg(target_os = "macos")]
    let _ = app.hide();
    let pid = app.state::<AppState>().prev_app.lock().ok().and_then(|g| *g);
    if let Some(pid) = pid {
        prev_app::activate(pid);
    }
}

pub fn hide(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("popup") {
        let _ = w.hide();
    }
}

pub fn show(app: &AppHandle) {
    let Some(win) = app.get_webview_window("popup") else { return };
    // Remember the app that currently has focus (unless it is us, e.g. popup already open).
    if let Some(pid) = prev_app::frontmost_pid() {
        if pid != std::process::id() as i32 {
            if let Ok(mut g) = app.state::<AppState>().prev_app.lock() {
                *g = Some(pid);
            }
        }
    }
    if let (Ok(cur), Ok(size)) = (app.cursor_position(), win.outer_size()) {
        let monitors = app.available_monitors().unwrap_or_default();
        let mon = monitors
            .iter()
            .find(|m| {
                let p = m.position();
                let s = m.size();
                cur.x >= p.x as f64 && cur.x < (p.x + s.width as i32) as f64 && cur.y >= p.y as f64 && cur.y < (p.y + s.height as i32) as f64
            })
            .cloned()
            .or_else(|| app.primary_monitor().ok().flatten());
        if let Some(m) = mon {
            let sf = m.scale_factor();
            let (w, h) = (size.width as f64, size.height as f64);
            let (mx, my) = (m.position().x as f64, m.position().y as f64);
            let (mw, mh) = (m.size().width as f64, m.size().height as f64);
            let (gap, margin) = (GAP * sf, MARGIN * sf);
            let mut x = cur.x + gap; // prefer lower-right of the cursor
            let mut y = cur.y + gap;
            if x + w > mx + mw - margin {
                x = cur.x - w - gap;
            }
            if y + h > my + mh - margin {
                y = cur.y - h - gap;
            }
            x = x.min(mx + mw - w - margin).max(mx + margin);
            y = y.min(my + mh - h - margin).max(my + margin);
            let _ = win.set_position(PhysicalPosition::new(x as i32, y as i32));
        }
    }
    #[cfg(target_os = "macos")]
    let _ = app.show();
    let _ = win.show();
    let _ = win.set_focus();
    let _ = app.emit("popup-opened", ());
}

pub fn set_size(app: &AppHandle, w: f64, h: f64) {
    if let Some(win) = app.get_webview_window("popup") {
        let _ = win.set_size(LogicalSize::new(w.clamp(340.0, 900.0), h.clamp(360.0, 900.0)));
    }
}
