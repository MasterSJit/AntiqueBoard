//! Background clipboard watcher. Uses the OS change counter where available so an unchanged
//! clipboard costs ~nothing (no re-reading / decoding of large images).
use crate::{db, prev_app, AppState};
use arboard::Clipboard;
use sha2::{Digest, Sha256};
use std::{sync::atomic::Ordering, time::Duration};
use tauri::{AppHandle, Emitter, Manager};

const MAX_TEXT_BYTES: usize = 2 * 1024 * 1024;
const POLL: Duration = Duration::from_millis(350);

#[cfg(target_os = "macos")]
fn change_token() -> Option<i64> {
    // SAFETY: NSPasteboard.generalPasteboard / changeCount are thread-safe reads.
    unsafe { Some(objc2_app_kit::NSPasteboard::generalPasteboard().changeCount() as i64) }
}
#[cfg(windows)]
fn change_token() -> Option<i64> {
    clipboard_win::seq_num().map(|n| n.get() as i64)
}
#[cfg(not(any(target_os = "macos", windows)))]
fn change_token() -> Option<i64> {
    None
}

pub fn text_hash(text: &str) -> String {
    format!("t:{:x}", Sha256::digest(text.as_bytes()))
}

pub fn image_hash(w: usize, h: usize, rgba: &[u8]) -> String {
    let mut s = Sha256::new();
    s.update(w.to_le_bytes());
    s.update(h.to_le_bytes());
    s.update(rgba);
    format!("i:{:x}", s.finalize())
}

pub fn classify_text(t: &str) -> &'static str {
    let s = t.trim();
    if !s.contains(char::is_whitespace) {
        if s.starts_with("http://") || s.starts_with("https://") {
            return "url";
        }
        if let Some((l, r)) = s.split_once('@') {
            if !l.is_empty() && r.contains('.') && !r.ends_with('.') {
                return "email";
            }
        }
    }
    const HINTS: [&str; 10] = ["{", "};", "=>", "();", "SELECT ", "function ", "const ", "import ", "</", "::"];
    if HINTS.iter().any(|h| s.contains(h)) {
        "code"
    } else {
        "text"
    }
}

/// Heuristic: large, screen-like aspect ratio => screenshot, otherwise a plain image.
pub fn classify_image(w: usize, h: usize) -> &'static str {
    let r = w as f32 / h.max(1) as f32;
    if w >= 1000 && h >= 600 && (1.25..=2.5).contains(&r) {
        "screenshot"
    } else {
        "image"
    }
}

/// Best-effort identity of the app a copy came from.
pub struct Source {
    pub bundle: String,
    pub name: String,
}

/// Single place that decides whether a clipboard change may be written to history.
pub fn should_store(private_mode: bool, excluded_app: bool, concealed: bool) -> bool {
    !(private_mode || excluded_app || concealed)
}

fn current_source() -> Option<Source> {
    let me = std::process::id() as i32;
    prev_app::frontmost_app()
        .filter(|(pid, bundle, _)| *pid != me && !bundle.is_empty())
        .map(|(_, bundle, name)| Source { bundle, name })
}

pub fn spawn(app: AppHandle) {
    std::thread::spawn(move || {
        let mut cb = match Clipboard::new() {
            Ok(c) => c,
            Err(e) => {
                eprintln!("clipboard unavailable: {e}");
                return;
            }
        };
        let mut last_token: Option<i64> = None;
        let mut last_hash = String::new();
        let mut last_prune = std::time::Instant::now();
        loop {
            std::thread::sleep(POLL);
            let state = app.state::<AppState>();
            if last_prune.elapsed() >= Duration::from_secs(3600) {
                last_prune = std::time::Instant::now();
                let files = db::enforce_limit(&state.db.lock().unwrap());
                if !files.is_empty() {
                    for f in files {
                        let _ = std::fs::remove_file(f);
                    }
                    let _ = app.emit("clipboard-changed", ());
                }
            }
            if state.paused.load(Ordering::Relaxed) {
                continue;
            }
            if let Some(t) = change_token() {
                if Some(t) == last_token {
                    continue;
                }
                last_token = Some(t);
            }
            let src = current_source();
            let excluded = src
                .as_ref()
                .map(|s| db::is_excluded(&state.db.lock().unwrap(), &s.bundle))
                .unwrap_or(false);
            let store = should_store(state.private.load(Ordering::Relaxed), excluded, prev_app::clipboard_is_concealed());
            if capture(&app, &state, &mut cb, &mut last_hash, store, src.as_ref()) {
                let _ = app.emit("clipboard-changed", ());
            }
        }
    });
}

/// `store == false` still advances `last_hash` so that content copied while private/excluded is not
/// picked up later (e.g. when private mode is switched off) on platforms without a change counter.
fn capture(app: &AppHandle, state: &AppState, cb: &mut Clipboard, last_hash: &mut String, store: bool, src: Option<&Source>) -> bool {
    // Text first (rich sources often expose both text and an image rendition).
    if let Ok(text) = cb.get_text() {
        if !text.trim().is_empty() && text.len() <= MAX_TEXT_BYTES {
            let hash = text_hash(&text);
            if hash == *last_hash {
                return false;
            }
            *last_hash = hash.clone();
            if is_own_write(state, &hash) {
                return false;
            }
            if !store {
                return false;
            }
            return store_text(state, &text, &hash, src);
        }
    }
    if let Ok(img) = cb.get_image() {
        let hash = image_hash(img.width, img.height, &img.bytes);
        if hash == *last_hash {
            return false;
        }
        *last_hash = hash.clone();
        if is_own_write(state, &hash) {
            return false;
        }
        if !store {
            return false;
        }
        return store_image(app, state, img.width, img.height, img.bytes.into_owned(), &hash, src);
    }
    false
}

fn is_own_write(state: &AppState, hash: &str) -> bool {
    state.last_written.lock().map(|g| g.as_deref() == Some(hash)).unwrap_or(false)
}

fn finish(state: &AppState, id: i64, extra_files: Vec<String>) {
    *state.active_id.lock().unwrap() = Some(id);
    for f in extra_files {
        let _ = std::fs::remove_file(f);
    }
}

fn store_text(state: &AppState, text: &str, hash: &str, src: Option<&Source>) -> bool {
    let db = state.db.lock().unwrap();
    let id = match db::touch_by_hash(&db, hash) {
        Ok(Some(id)) => id,
        _ => match db::insert(&db, classify_text(text), Some(text), hash, None, None, None, None, text.len() as i64) {
            Ok(id) => id,
            Err(e) => {
                eprintln!("db insert failed: {e}");
                return false;
            }
        },
    };
    if let Some(s) = src {
        let _ = db::set_source(&db, id, &s.bundle, &s.name);
    }
    let old = db::enforce_limit(&db);
    drop(db);
    finish(state, id, old);
    true
}

fn store_image(app: &AppHandle, state: &AppState, w: usize, h: usize, rgba: Vec<u8>, hash: &str, src: Option<&Source>) -> bool {
    {
        let db = state.db.lock().unwrap();
        if let Ok(Some(id)) = db::touch_by_hash(&db, hash) {
            if let Some(s) = src {
                let _ = db::set_source(&db, id, &s.bundle, &s.name);
            }
            drop(db);
            finish(state, id, vec![]);
            return true;
        }
    }
    let Some(buf) = image::RgbaImage::from_raw(w as u32, h as u32, rgba) else { return false };
    let stem = hash.trim_start_matches("i:").chars().take(32).collect::<String>();
    let dir = state.data_dir.join("images");
    let file = dir.join(format!("{stem}.png"));
    let thumb = dir.join(format!("{stem}.thumb.png"));
    if buf.save(&file).is_err() {
        return false;
    }
    let t = image::imageops::thumbnail(&buf, 240, (240.0 * h as f32 / w.max(1) as f32).clamp(1.0, 240.0) as u32);
    let _ = t.save(&thumb);
    let size = std::fs::metadata(&file).map(|m| m.len() as i64).unwrap_or(0);
    let db = state.db.lock().unwrap();
    let res = db::insert(
        &db,
        classify_image(w, h),
        None,
        hash,
        file.to_str(),
        thumb.to_str(),
        Some(w as i64),
        Some(h as i64),
        size,
    );
    let _ = app;
    match res {
        Ok(id) => {
            if let Some(s) = src {
                let _ = db::set_source(&db, id, &s.bundle, &s.name);
            }
            let old = db::enforce_limit(&db);
            drop(db);
            finish(state, id, old);
            true
        }
        Err(e) => {
            eprintln!("db insert failed: {e}");
            false
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_unexcluded_public_copies_are_stored() {
        assert!(should_store(false, false, false));
        assert!(!should_store(true, false, false), "private mode");
        assert!(!should_store(false, true, false), "excluded app");
        assert!(!should_store(false, false, true), "concealed by password manager");
        assert!(!should_store(true, true, true));
    }

    #[test]
    fn classifies_text_kinds() {
        assert_eq!(classify_text("https://example.com/a?b=1"), "url");
        assert_eq!(classify_text("someone@example.com"), "email");
        assert_eq!(classify_text("SELECT * FROM users;"), "code");
        assert_eq!(classify_text("hello world"), "text");
        assert_eq!(classify_text("not an email@ at all"), "text");
    }

    #[test]
    fn classifies_images() {
        assert_eq!(classify_image(2880, 1800), "screenshot");
        assert_eq!(classify_image(900, 900), "image");
        assert_eq!(classify_image(400, 300), "image");
    }

    #[test]
    fn hashes_are_stable_and_distinguish_content() {
        assert_eq!(text_hash("a"), text_hash("a"));
        assert_ne!(text_hash("a"), text_hash("b"));
        assert_ne!(image_hash(1, 2, &[0; 8]), image_hash(2, 1, &[0; 8]));
    }
}
