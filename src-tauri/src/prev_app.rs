//! Remember which app was in front when the popup opened, and give focus back to it.
//! Hiding our window alone does not re-activate the previous app (we run as an accessory app),
//! so without this the paste keystroke goes to nobody and the text cursor appears "lost".

/// Frontmost application: (pid, bundle identifier, display name). Best-effort source of a copy.
#[cfg(target_os = "macos")]
#[allow(unused_unsafe)]
pub fn frontmost_app() -> Option<(i32, String, String)> {
    use objc2_app_kit::NSWorkspace;
    // SAFETY: read-only AppKit queries.
    unsafe {
        let app = NSWorkspace::sharedWorkspace().frontmostApplication()?;
        let bundle = app.bundleIdentifier().map(|s| s.to_string()).unwrap_or_default();
        let name = app.localizedName().map(|s| s.to_string()).unwrap_or_default();
        Some((app.processIdentifier(), bundle, name))
    }
}

pub fn frontmost_pid() -> Option<i32> {
    frontmost_app().map(|(pid, _, _)| pid)
}

/// True when the source app marked the clipboard as secret/transient (nspasteboard.org convention,
/// used by password managers). Such content must never be recorded.
#[cfg(target_os = "macos")]
#[allow(unused_unsafe)]
pub fn clipboard_is_concealed() -> bool {
    use objc2_app_kit::NSPasteboard;
    // SAFETY: read-only pasteboard query.
    unsafe {
        NSPasteboard::generalPasteboard()
            .types()
            .map(|types| {
                (0..types.count()).any(|i| {
                    let t = types.objectAtIndex(i).to_string();
                    t == "org.nspasteboard.ConcealedType" || t == "org.nspasteboard.TransientType"
                })
            })
            .unwrap_or(false)
    }
}

#[cfg(target_os = "macos")]
#[allow(unused_unsafe, deprecated)]
pub fn activate(pid: i32) {
    use objc2_app_kit::{NSApplicationActivationOptions, NSRunningApplication};
    // SAFETY: activating a running application by pid.
    unsafe {
        if let Some(app) = NSRunningApplication::runningApplicationWithProcessIdentifier(pid) {
            app.activateWithOptions(NSApplicationActivationOptions::NSApplicationActivateIgnoringOtherApps);
        }
    }
}

#[cfg(not(target_os = "macos"))]
pub fn frontmost_app() -> Option<(i32, String, String)> {
    None
}
#[cfg(not(target_os = "macos"))]
pub fn clipboard_is_concealed() -> bool {
    false
}
#[cfg(not(target_os = "macos"))]
pub fn activate(_pid: i32) {}
