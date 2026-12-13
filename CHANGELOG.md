# Changelog

Versioning: `MAJOR.MINOR.PATCH` (file `VERSION`).
- **major** — breaks something existing (renamed/removed API, changed setting meaning, manual migration).
- **minor** — new capability, existing behaviour untouched.
- **patch** — fix or small improvement, no new feature.

Entry template:
```
## [x.y.z] - YYYY-MM-DD
One line: what this version is about.
### Added | Changed | Fixed | Security
### Deploy notes
```
Every release also has `docs/changes/<version>.md`.

## [0.7.0] - 2026-12-13
A new look for Settings, built with shadcn/ui-style components.
### Added
- New flat app icon: a clipboard with a clip gripping the top edge and a paperclip clipped onto the top-right corner (half of it tucked behind the board), a copy symbol and "AC" on the board, on a transparent background (no coloured tile) (source: `assets/icon.svg`).
- Redesigned Settings screen: card sections with icons, gradient sliders with value badges, modern switches, dropdowns, a Dark/Light/Auto selector and size presets with mini previews. Dropdowns and sliders are keyboard accessible.
### Changed
- The Settings panel now has a solid background; the clipboard list no longer shows through it.
- Appearance, size, shortcut, permission, history and privacy controls use the same new components.
### Deploy notes
None. New UI dependencies: Radix UI (slider, switch, select, toggle group), class-variance-authority, clsx, tailwind-merge. Details: [docs/changes/0.7.0.md](docs/changes/0.7.0.md).

## [0.6.0] - 2026-12-13
History limits: choose how much clipboard history to keep.
### Added
- Settings → History: "Keep at most" (100 to 10,000 items) and "Delete items older than" (never, 1 day, 1 week, 30 days, 90 days, 1 year). Shows how many items are stored and pinned.
- Old items are deleted automatically when a limit is reached, when the app starts, and once an hour. Changes apply immediately. Pinned items are never deleted.
### Changed
- The fixed 1,000-item limit is now the default of the "Keep at most" setting.
### Deploy notes
None. Existing history is kept; the age limit defaults to "Never". Details: [docs/changes/0.6.0.md](docs/changes/0.6.0.md).

## [0.5.1] - 2026-12-13
Release signing identity updated.
### Changed
- macOS build signing identity changed; macOS asks for Accessibility once more after installing.
### Deploy notes
None. Details: [docs/changes/0.5.1.md](docs/changes/0.5.1.md).

## [0.5.0] - 2026-12-13
Automated multi-platform builds and GitHub Releases.
### Added
- `.github/workflows/release.yml`: on a `v*` tag, builds macOS (Apple Silicon + Intel), Windows and Linux installers and attaches them to a GitHub Release. Can also be run by hand (creates a draft).
- `.github/workflows/ci.yml`: runs frontend tests, the web build and Rust unit tests on pull requests and pushes to `main`.
### Deploy notes
Release = `scripts/bump-version.sh`, update CHANGELOG + docs/changes, commit, `git tag vX.Y.Z`, push with tags. Details: [docs/changes/0.5.0.md](docs/changes/0.5.0.md).

## [0.4.0] - 2026-12-13
Privacy: private mode and sensitive-app exclusion.
### Added
- Private mode: nothing copied is recorded while on. Toggle in the popup header (shows a PRIVATE badge), in Settings → Privacy, or in the tray menu; stays on across restarts.
- Never-record app list (macOS): password managers (1Password, Bitwarden, KeePassXC, LastPass, Dashlane, Enpass, Keychain Access, Passwords) are excluded by default; add or remove apps in Settings, pick from "recently copied from" apps, or type a bundle id.
- Copies that a password manager marks as concealed/transient (nspasteboard.org types) are never recorded.
- Each captured item remembers the app it came from (best effort), used for the "recently copied from" list.
- First Rust unit tests (9): exclusions, settings, source metadata, duplicate handling, store/skip decision, classifiers, hashing.
### Changed
- Database connections now enforce foreign keys so source metadata is removed with its item.
### Deploy notes
None beyond the 0.3.0 re-grant. Details: [docs/changes/0.4.0.md](docs/changes/0.4.0.md)

## [0.3.0] - 2026-12-13
The app is now called AntiqueBoard.
### Changed
- Product name, window title, tray menu, Settings "About", README, package/crate names, binary (`antiqueboard`) and bundle (`AntiqueBoard.app`) renamed from CursorClip. Bundle identifier is now `app.antiqueboard.desktop`.
- Existing history is moved automatically from `app.cursorclip.desktop` to `app.antiqueboard.desktop` (database renamed to `antiqueboard.db`, image paths repaired).
- Older changelog entries keep the old name on purpose.
### Deploy notes
New bundle identifier means macOS treats it as a new app: grant Accessibility again (remove the old CursorClip entry, add AntiqueBoard.app). Popup size/theme saved by the browser engine start fresh. Details: [docs/changes/0.3.0.md](docs/changes/0.3.0.md)

## [0.2.3] - 2026-12-13
Stable code signature so the macOS Accessibility grant survives rebuilds.
### Changed
- macOS bundle uses a stable signature and bundle identifier instead of a new ad-hoc identity per build.
### Fixed
- Accessibility showed as granted but paste still prompted: each rebuild changed the ad-hoc signature, so the old grant no longer matched.
### Deploy notes
One-time: remove the old CursorClip entry in Accessibility ("−"), add the new `.app`, switch on. Future rebuilds keep the grant. Details: [docs/changes/0.2.3.md](docs/changes/0.2.3.md)

## [0.2.2] - 2026-12-13
Fix lost focus: paste now goes back to the app and text cursor you were in.
### Fixed
- After picking an item (or pressing a ⌘/⌃ number) the text cursor was lost and nothing was inserted: hiding the popup did not return focus to the previous app, so the paste keystroke went nowhere. CursorClip now remembers the frontmost app when the popup opens and re-activates it (hide + activate) before pasting; paste delay raised to 220 ms.
- Esc, the close button and the shortcut toggle also return focus to the previous app.
### Deploy notes
Rebuilt app has a new ad-hoc signature: macOS may require removing and re-adding CursorClip under Privacy & Security → Accessibility. Details: [docs/changes/0.2.2.md](docs/changes/0.2.2.md)

## [0.2.1] - 2026-12-13
Fix automatic paste silently doing nothing on macOS; add shortcut and permission controls to Settings.
### Added
- Settings → "Open shortcut": shows the current global shortcut and lets you record a new one (saved, conflicts reported).
- Settings → "Paste permission" (macOS): shows whether Accessibility is granted, with a Grant access button.
- Tray item "Grant paste permission…".
- Startup prompt for Accessibility, which also lists CursorClip under Privacy & Security → Accessibility.
### Fixed
- Pasting did nothing and gave no hint: without Accessibility permission macOS drops the synthetic ⌘V silently. The app now checks the permission, skips the keystroke, opens the Accessibility pane and keeps the item on the clipboard.
### Deploy notes
Run the bundled `CursorClip.app` (not `tauri dev`) so macOS lists it as its own app; grant Accessibility, then relaunch. Details: [docs/changes/0.2.1.md](docs/changes/0.2.1.md)

## [0.2.0] - 2026-12-13
Native Tauri 2 + Rust shell: real clipboard capture, SQLite history, tray, global shortcut and paste.
### Added
- Tauri 2 app (`src-tauri/`): transparent always-on-top popup window placed beside the cursor on the cursor's monitor, clamped to screen edges.
- Global shortcut (⌘⌃V / Ctrl+Alt+V) toggles the popup; shortcut can be changed through the `set_global_shortcut` command and is saved.
- System tray / menu bar: Open clipboard, Pause monitoring, Settings, Clear history, Quit; no Dock icon on macOS.
- Background clipboard watcher for text and images (uses the OS change counter on macOS/Windows), duplicate detection by content hash, 1,000-entry retention (pinned kept).
- SQLite history (schema from SRD §16) with PNG originals and thumbnails stored in the app data folder; history survives restarts.
- Selecting an item writes it to the real clipboard, hides the popup and sends Cmd/Ctrl+V to the previous app; the item stays active for normal repeated paste. Own writes are not re-captured.
- `CursorClip --version` prints version and build.
- Popup closes when it loses focus; card size follows the native window (resize handles and settings both resize it).
### Changed
- Browser build still runs on mock data; the Tauri build reads real history through IPC.
- Version tests now also check `tauri.conf.json`, `Cargo.toml` and the change document; `bump-version.sh` updates all manifests.
### Deploy notes
macOS needs Accessibility permission for the automatic paste keystroke (without it the item is still placed on the clipboard). Details: [docs/changes/0.2.0.md](docs/changes/0.2.0.md)

## [0.1.0] - 2026-12-13
First build of the CursorClip floating clipboard card UI (frontend, mock data).
### Added
- Floating card positioned beside the cursor, screen-edge aware, opened by Cmd+Ctrl+V / Ctrl+Alt+V.
- Search, category tabs with counts, numbered quick-select badges for the first 20 items (⌘/⌃ on macOS, Ctrl/Alt elsewhere).
- Keyboard navigation, pin, delete, full preview, active-clipboard indicator, repeated normal paste demo.
- Resizable card (right, bottom, corner handles) with persisted size, size presets and settings panel.
- Version tag shown in the card footer and settings "About this build".
### Deploy notes
None. Tauri/Rust shell and real clipboard engine are not part of this version. Details: [docs/changes/0.1.0.md](docs/changes/0.1.0.md)
