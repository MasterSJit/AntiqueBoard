//! SQLite persistence (schema follows SRD §16). Originals live on disk, metadata in SQLite.
use rusqlite::{params, Connection, OptionalExtension};
use std::path::Path;

pub const DEFAULT_MAX_ITEMS: i64 = 1000;
pub const MIN_MAX_ITEMS: i64 = 20;
pub const MAX_MAX_ITEMS: i64 = 100_000;
pub const MAX_DAYS: i64 = 3650;
const DAY_MS: i64 = 86_400_000;

#[derive(Debug, Clone)]
pub struct Row {
    pub id: i64,
    pub kind: String,
    pub text: Option<String>,
    pub hash: String,
    pub file_path: Option<String>,
    pub thumb_path: Option<String>,
    pub width: Option<i64>,
    pub height: Option<i64>,
    pub size: i64,
    pub updated_at: i64,
    pub uses: i64,
    pub pinned: bool,
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    init(&conn)?;
    Ok(conn)
}

/// Apps whose clipboard content is never recorded (password managers etc.). Seeded once.
pub const DEFAULT_EXCLUDED: &[(&str, &str)] = &[
    ("com.1password.1password", "1Password"),
    ("com.agilebits.onepassword7", "1Password 7"),
    ("com.bitwarden.desktop", "Bitwarden"),
    ("org.keepassxc.keepassxc", "KeePassXC"),
    ("com.lastpass.lastpassmacdesktop", "LastPass"),
    ("com.dashlane.dashlanephonefinal", "Dashlane"),
    ("com.sinew.Enpass-Desktop", "Enpass"),
    ("com.apple.keychainaccess", "Keychain Access"),
    ("com.apple.Passwords", "Passwords"),
];

pub fn init(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "PRAGMA journal_mode=WAL;
         PRAGMA synchronous=NORMAL;
         PRAGMA foreign_keys=ON;
         CREATE TABLE IF NOT EXISTS clipboard_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            content_type TEXT NOT NULL,
            text_content TEXT,
            content_hash TEXT NOT NULL UNIQUE,
            file_path TEXT, thumbnail_path TEXT, mime_type TEXT, original_format TEXT,
            width INTEGER, height INTEGER,
            file_size INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, last_used_at INTEGER NOT NULL,
            usage_count INTEGER NOT NULL DEFAULT 1,
            is_pinned INTEGER NOT NULL DEFAULT 0,
            is_deleted INTEGER NOT NULL DEFAULT 0
         );
         CREATE INDEX IF NOT EXISTS idx_items_updated ON clipboard_items(updated_at DESC);
         CREATE INDEX IF NOT EXISTS idx_items_pinned ON clipboard_items(is_pinned);
         CREATE TABLE IF NOT EXISTS app_settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            setting_key TEXT NOT NULL UNIQUE, setting_value TEXT, updated_at INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS excluded_apps (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bundle_identifier TEXT, executable_identifier TEXT, application_name TEXT, created_at INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS clipboard_metadata (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            clipboard_item_id INTEGER NOT NULL REFERENCES clipboard_items(id) ON DELETE CASCADE,
            content_source TEXT, native_format TEXT, metadata_json TEXT
         );",
    )?;
    if get_setting(conn, "exclusions_seeded").is_none() {
        for (bundle, name) in DEFAULT_EXCLUDED {
            excluded_add(conn, bundle, name)?;
        }
        set_setting(conn, "exclusions_seeded", "1")?;
    }
    Ok(())
}

const COLS: &str = "id, content_type, text_content, content_hash, file_path, thumbnail_path, width, height, file_size, updated_at, usage_count, is_pinned";

fn map(r: &rusqlite::Row) -> rusqlite::Result<Row> {
    Ok(Row {
        id: r.get(0)?,
        kind: r.get(1)?,
        text: r.get(2)?,
        hash: r.get(3)?,
        file_path: r.get(4)?,
        thumb_path: r.get(5)?,
        width: r.get(6)?,
        height: r.get(7)?,
        size: r.get(8)?,
        updated_at: r.get(9)?,
        uses: r.get(10)?,
        pinned: r.get::<_, i64>(11)? != 0,
    })
}

pub fn list(conn: &Connection, limit: i64) -> rusqlite::Result<Vec<Row>> {
    let mut st = conn.prepare(&format!(
        "SELECT {COLS} FROM clipboard_items WHERE is_deleted=0 ORDER BY updated_at DESC, id DESC LIMIT ?1"
    ))?;
    let rows = st.query_map([limit], map)?.collect();
    rows
}

pub fn get(conn: &Connection, id: i64) -> Option<Row> {
    conn.query_row(&format!("SELECT {COLS} FROM clipboard_items WHERE id=?1 AND is_deleted=0"), [id], map)
        .optional()
        .ok()
        .flatten()
}

/// If the hash already exists, bump it to the top (duplicate detection) and return its id.
pub fn touch_by_hash(conn: &Connection, hash: &str) -> rusqlite::Result<Option<i64>> {
    let id: Option<i64> = conn
        .query_row("SELECT id FROM clipboard_items WHERE content_hash=?1", [hash], |r| r.get(0))
        .optional()?;
    if let Some(id) = id {
        touch(conn, id)?;
    }
    Ok(id)
}

pub fn touch(conn: &Connection, id: i64) -> rusqlite::Result<()> {
    let now = now_ms();
    conn.execute(
        "UPDATE clipboard_items SET updated_at=?1, last_used_at=?1, usage_count=usage_count+1, is_deleted=0 WHERE id=?2",
        params![now, id],
    )?;
    Ok(())
}

#[allow(clippy::too_many_arguments)]
pub fn insert(
    conn: &Connection, kind: &str, text: Option<&str>, hash: &str, file: Option<&str>, thumb: Option<&str>,
    w: Option<i64>, h: Option<i64>, size: i64,
) -> rusqlite::Result<i64> {
    let now = now_ms();
    conn.execute(
        "INSERT INTO clipboard_items (content_type,text_content,content_hash,file_path,thumbnail_path,mime_type,width,height,file_size,created_at,updated_at,last_used_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?10,?10)",
        params![kind, text, hash, file, thumb, file.map(|_| "image/png"), w, h, size, now],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn toggle_pin(conn: &Connection, id: i64) -> rusqlite::Result<()> {
    conn.execute("UPDATE clipboard_items SET is_pinned = 1 - is_pinned WHERE id=?1", [id])?;
    Ok(())
}

/// Deletes the row and returns its files so the caller can remove them.
pub fn delete(conn: &Connection, id: i64) -> Vec<String> {
    let files = get(conn, id).map(|r| [r.file_path, r.thumb_path].into_iter().flatten().collect()).unwrap_or_default();
    let _ = conn.execute("DELETE FROM clipboard_items WHERE id=?1", [id]);
    files
}

/// Clear all unpinned history; returns the files to delete.
pub fn clear_unpinned(conn: &Connection) -> Vec<String> {
    let mut files = vec![];
    if let Ok(mut st) = conn.prepare("SELECT file_path, thumbnail_path FROM clipboard_items WHERE is_pinned=0") {
        if let Ok(rows) = st.query_map([], |r| Ok((r.get::<_, Option<String>>(0)?, r.get::<_, Option<String>>(1)?))) {
            for (a, b) in rows.flatten() {
                files.extend(a);
                files.extend(b);
            }
        }
    }
    let _ = conn.execute("DELETE FROM clipboard_items WHERE is_pinned=0", []);
    files
}

/// Retention limits: (max unpinned items, max age in days; 0 = keep forever).
pub fn retention(conn: &Connection) -> (i64, i64) {
    let num = |k: &str| get_setting(conn, k).and_then(|v| v.parse::<i64>().ok());
    let max = num("retention_max_items").unwrap_or(DEFAULT_MAX_ITEMS).clamp(MIN_MAX_ITEMS, MAX_MAX_ITEMS);
    let days = num("retention_days").unwrap_or(0).clamp(0, MAX_DAYS);
    (max, days)
}

pub fn set_retention(conn: &Connection, max_items: i64, days: i64) -> Result<(), String> {
    if !(MIN_MAX_ITEMS..=MAX_MAX_ITEMS).contains(&max_items) {
        return Err(format!("Keep between {MIN_MAX_ITEMS} and {MAX_MAX_ITEMS} items"));
    }
    if !(0..=MAX_DAYS).contains(&days) {
        return Err(format!("Days must be 0 (never) to {MAX_DAYS}"));
    }
    set_setting(conn, "retention_max_items", &max_items.to_string()).map_err(|e| e.to_string())?;
    set_setting(conn, "retention_days", &days.to_string()).map_err(|e| e.to_string())
}

/// Counts of (unpinned, pinned) items.
pub fn counts(conn: &Connection) -> (i64, i64) {
    let n = |pinned: i64| {
        conn.query_row("SELECT COUNT(*) FROM clipboard_items WHERE is_pinned=?1 AND is_deleted=0", [pinned], |r| r.get(0)).unwrap_or(0)
    };
    (n(0), n(1))
}

/// Apply the retention limits: drop unpinned items beyond the max count or older than the max age.
/// Pinned items are never auto-removed. Returns the files to delete.
pub fn enforce_limit(conn: &Connection) -> Vec<String> {
    let (max, days) = retention(conn);
    let mut ids: Vec<i64> = conn
        .prepare("SELECT id FROM clipboard_items WHERE is_pinned=0 ORDER BY updated_at DESC, id DESC LIMIT -1 OFFSET ?1")
        .and_then(|mut st| st.query_map([max], |r| r.get(0)).map(|m| m.flatten().collect()))
        .unwrap_or_default();
    if days > 0 {
        let cutoff = now_ms() - days * DAY_MS;
        let old: Vec<i64> = conn
            .prepare("SELECT id FROM clipboard_items WHERE is_pinned=0 AND updated_at < ?1")
            .and_then(|mut st| st.query_map([cutoff], |r| r.get(0)).map(|m| m.flatten().collect()))
            .unwrap_or_default();
        ids.extend(old);
        ids.sort_unstable();
        ids.dedup();
    }
    let mut files = vec![];
    for id in ids {
        files.extend(delete(conn, id));
    }
    files
}

// ---- settings, privacy ----------------------------------------------------------------

pub fn get_setting(conn: &Connection, key: &str) -> Option<String> {
    conn.query_row("SELECT setting_value FROM app_settings WHERE setting_key=?1", [key], |r| r.get(0))
        .optional()
        .ok()
        .flatten()
}

pub fn set_setting(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO app_settings (setting_key, setting_value, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value, updated_at=excluded.updated_at",
        params![key, value, now_ms()],
    )?;
    Ok(())
}

#[derive(Debug, Clone, PartialEq)]
pub struct AppRow {
    pub id: i64,
    pub bundle: String,
    pub name: String,
}

pub fn excluded_list(conn: &Connection) -> Vec<AppRow> {
    conn.prepare("SELECT id, bundle_identifier, COALESCE(application_name, bundle_identifier) FROM excluded_apps ORDER BY application_name COLLATE NOCASE")
        .and_then(|mut st| {
            st.query_map([], |r| Ok(AppRow { id: r.get(0)?, bundle: r.get(1)?, name: r.get(2)? }))
                .map(|m| m.flatten().collect())
        })
        .unwrap_or_default()
}

pub fn is_excluded(conn: &Connection, bundle: &str) -> bool {
    !bundle.is_empty()
        && conn
            .query_row("SELECT 1 FROM excluded_apps WHERE bundle_identifier=?1 COLLATE NOCASE", [bundle], |_| Ok(()))
            .optional()
            .ok()
            .flatten()
            .is_some()
}

pub fn excluded_add(conn: &Connection, bundle: &str, name: &str) -> rusqlite::Result<()> {
    let bundle = bundle.trim();
    if bundle.is_empty() || is_excluded(conn, bundle) {
        return Ok(());
    }
    let name = if name.trim().is_empty() { bundle } else { name.trim() };
    conn.execute(
        "INSERT INTO excluded_apps (bundle_identifier, application_name, created_at) VALUES (?1, ?2, ?3)",
        params![bundle, name, now_ms()],
    )?;
    Ok(())
}

pub fn excluded_remove(conn: &Connection, id: i64) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM excluded_apps WHERE id=?1", [id])?;
    Ok(())
}

/// Record which app was in front when an item was captured (best effort).
pub fn set_source(conn: &Connection, item: i64, bundle: &str, name: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM clipboard_metadata WHERE clipboard_item_id=?1", [item])?;
    conn.execute(
        "INSERT INTO clipboard_metadata (clipboard_item_id, content_source, metadata_json) VALUES (?1, ?2, ?3)",
        params![item, bundle, serde_json::json!({ "name": name }).to_string()],
    )?;
    Ok(())
}

/// Distinct apps items were recently copied from, newest first: (bundle, name).
pub fn recent_sources(conn: &Connection, limit: i64) -> Vec<(String, String)> {
    conn.prepare(
        "SELECT content_source, COALESCE(json_extract(metadata_json, '$.name'), content_source)
         FROM clipboard_metadata WHERE content_source IS NOT NULL AND content_source <> ''
         GROUP BY content_source ORDER BY MAX(id) DESC LIMIT ?1",
    )
    .and_then(|mut st| st.query_map([limit], |r| Ok((r.get(0)?, r.get(1)?))).map(|m| m.flatten().collect()))
    .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mem() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        init(&c).unwrap();
        c
    }

    #[test]
    fn default_exclusions_seeded_once() {
        let c = mem();
        assert_eq!(excluded_list(&c).len(), DEFAULT_EXCLUDED.len());
        let first = excluded_list(&c)[0].id;
        excluded_remove(&c, first).unwrap();
        init(&c).unwrap(); // must not re-seed what the user removed
        assert_eq!(excluded_list(&c).len(), DEFAULT_EXCLUDED.len() - 1);
    }

    #[test]
    fn exclusion_matching_is_case_insensitive_and_deduplicated() {
        let c = mem();
        excluded_add(&c, "com.example.Secret", "Secret").unwrap();
        excluded_add(&c, "COM.EXAMPLE.SECRET", "Dup").unwrap();
        assert!(is_excluded(&c, "com.example.secret"));
        assert_eq!(excluded_list(&c).iter().filter(|a| a.bundle.eq_ignore_ascii_case("com.example.secret")).count(), 1);
        assert!(!is_excluded(&c, ""));
        assert!(!is_excluded(&c, "com.example.other"));
    }

    #[test]
    fn settings_roundtrip_and_overwrite() {
        let c = mem();
        assert_eq!(get_setting(&c, "private_mode"), None);
        set_setting(&c, "private_mode", "1").unwrap();
        set_setting(&c, "private_mode", "0").unwrap();
        assert_eq!(get_setting(&c, "private_mode").as_deref(), Some("0"));
    }

    #[test]
    fn sources_are_recorded_ordered_and_cascade_on_delete() {
        let c = mem();
        let a = insert(&c, "text", Some("a"), "t:a", None, None, None, None, 1).unwrap();
        let b = insert(&c, "text", Some("b"), "t:b", None, None, None, None, 1).unwrap();
        set_source(&c, a, "com.apple.Safari", "Safari").unwrap();
        set_source(&c, b, "com.apple.dt.Xcode", "Xcode").unwrap();
        set_source(&c, a, "com.apple.Safari", "Safari").unwrap(); // re-copy, still one row per item
        let r = recent_sources(&c, 10);
        assert_eq!(r, vec![("com.apple.Safari".into(), "Safari".into()), ("com.apple.dt.Xcode".into(), "Xcode".into())]);
        delete(&c, a);
        assert_eq!(recent_sources(&c, 10).len(), 1);
    }

    #[test]
    fn duplicate_content_moves_to_top_instead_of_adding() {
        let c = mem();
        let a = insert(&c, "text", Some("a"), "t:a", None, None, None, None, 1).unwrap();
        let _b = insert(&c, "text", Some("b"), "t:b", None, None, None, None, 1).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(3));
        assert_eq!(touch_by_hash(&c, "t:a").unwrap(), Some(a));
        let l = list(&c, 10).unwrap();
        assert_eq!(l.len(), 2);
        assert_eq!(l[0].id, a);
        assert_eq!(l[0].uses, 2);
    }

    fn put(c: &Connection, n: i64, age_days: i64) -> i64 {
        let id = insert(c, "text", Some(&format!("t{n}")), &format!("h{n}"), None, None, None, None, 1).unwrap();
        c.execute("UPDATE clipboard_items SET updated_at=?1 WHERE id=?2", params![now_ms() - age_days * DAY_MS, id]).unwrap();
        id
    }

    #[test]
    fn retention_defaults_and_validation() {
        let c = mem();
        assert_eq!(retention(&c), (DEFAULT_MAX_ITEMS, 0));
        assert!(set_retention(&c, 5, 0).is_err());
        assert!(set_retention(&c, 100, -1).is_err());
        assert!(set_retention(&c, 100, MAX_DAYS + 1).is_err());
        set_retention(&c, 100, 30).unwrap();
        assert_eq!(retention(&c), (100, 30));
    }

    #[test]
    fn enforce_limit_by_count_keeps_pinned_and_newest() {
        let c = mem();
        set_retention(&c, MIN_MAX_ITEMS, 0).unwrap();
        let pinned = put(&c, 0, 500);
        toggle_pin(&c, pinned).unwrap();
        for n in 1..=(MIN_MAX_ITEMS + 5) {
            put(&c, n, 0);
        }
        enforce_limit(&c);
        let (unpinned, pins) = counts(&c);
        assert_eq!((unpinned, pins), (MIN_MAX_ITEMS, 1));
    }

    #[test]
    fn enforce_limit_by_age() {
        let c = mem();
        set_retention(&c, 1000, 30).unwrap();
        let old = put(&c, 1, 31);
        let fresh = put(&c, 2, 29);
        let pinned_old = put(&c, 3, 400);
        toggle_pin(&c, pinned_old).unwrap();
        enforce_limit(&c);
        assert!(get(&c, old).is_none());
        assert!(get(&c, fresh).is_some());
        assert!(get(&c, pinned_old).is_some());
    }
}
