//! macOS Accessibility permission (needed to send the paste keystroke to other apps).
//! Without it, synthetic key events are silently dropped by the OS.

#[cfg(target_os = "macos")]
pub fn is_trusted(prompt: bool) -> bool {
    use core_foundation::{
        base::TCFType,
        boolean::CFBoolean,
        dictionary::{CFDictionary, CFDictionaryRef},
        string::CFString,
    };
    #[link(name = "ApplicationServices", kind = "framework")]
    extern "C" {
        fn AXIsProcessTrustedWithOptions(options: CFDictionaryRef) -> bool;
    }
    let key = CFString::from_static_string("AXTrustedCheckOptionPrompt");
    let val = if prompt { CFBoolean::true_value() } else { CFBoolean::false_value() };
    let dict = CFDictionary::from_CFType_pairs(&[(key.as_CFType(), val.as_CFType())]);
    // SAFETY: plain C call with a valid CFDictionary that outlives the call.
    unsafe { AXIsProcessTrustedWithOptions(dict.as_concrete_TypeRef()) }
}

#[cfg(not(target_os = "macos"))]
pub fn is_trusted(_prompt: bool) -> bool {
    true
}

/// Ask the OS to prompt (this also adds the app to the Accessibility list) and open the pane.
pub fn request() {
    let trusted = is_trusted(true);
    #[cfg(target_os = "macos")]
    if !trusted {
        let _ = std::process::Command::new("open")
            .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
            .spawn();
    }
    let _ = trusted;
}
