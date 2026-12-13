#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    let arg = std::env::args().nth(1).unwrap_or_default();
    if matches!(arg.as_str(), "--version" | "-v" | "version") {
        println!(
            "AntiqueBoard {} (build {})",
            env!("CARGO_PKG_VERSION"),
            option_env!("ANTIQUEBOARD_COMMIT").unwrap_or("dev")
        );
        return;
    }
    antiqueboard_lib::run()
}
