//! Simulated paste into the previously focused app (SRD §9.2).
use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use std::time::Duration;

#[cfg(target_os = "macos")]
const MOD: Key = Key::Meta;
#[cfg(not(target_os = "macos"))]
const MOD: Key = Key::Control;

// Layout-independent key codes (macOS kVK_ANSI_V / Windows VK_V); Linux uses the character.
#[cfg(target_os = "macos")]
fn v_key() -> Key {
    Key::Other(0x09)
}
#[cfg(windows)]
fn v_key() -> Key {
    Key::Other(0x56)
}
#[cfg(not(any(target_os = "macos", windows)))]
fn v_key() -> Key {
    Key::Unicode('v')
}

/// Waits for focus to return to the target app, then sends the paste chord.
/// If it fails (e.g. missing Accessibility permission) the item still sits on the clipboard.
pub fn send_after(delay: Duration) {
    std::thread::spawn(move || {
        std::thread::sleep(delay);
        let settings = Settings { open_prompt_to_get_permissions: true, ..Settings::default() };
        match Enigo::new(&settings) {
            Ok(mut e) => {
                let r = e
                    .key(MOD, Direction::Press)
                    .and_then(|_| e.key(v_key(), Direction::Click))
                    .and_then(|_| e.key(MOD, Direction::Release));
                if let Err(err) = r {
                    eprintln!("paste keystroke failed: {err}");
                }
            }
            Err(err) => eprintln!("cannot send keystrokes: {err}"),
        }
    });
}
