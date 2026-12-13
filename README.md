# AntiqueBoard

A cross-platform smart clipboard manager: copy once, open a floating card beside your cursor with a global shortcut, pick any of the first 20 items with ⌘/⌃ + number (Ctrl/Alt on Windows and Linux), and paste it at your text cursor. The selected item stays on the clipboard for normal repeated paste.

Built with Tauri 2, Rust, React, TypeScript, Tailwind and SQLite. History is stored locally; nothing leaves your machine.

**Status:** early (see [CHANGELOG.md](CHANGELOG.md)). macOS is the only platform exercised so far. Windows and Linux code paths exist but are untested.

## Run

```bash
npm install
npm run dev          # browser demo with mock data
npm run tauri dev    # native app
```

Bundle (macOS): `cd src-tauri && npx tauri build --debug --bundles app`.

macOS needs **Accessibility** permission to send the paste keystroke. Grant it in System Settings → Privacy & Security → Accessibility.

## Versioning

`VERSION` is the single source; `scripts/bump-version.sh major|minor|patch` updates all manifests. Every release has an entry in `CHANGELOG.md` and a document in `docs/changes/`.

## Releases

Pushing a version tag (`git tag vX.Y.Z && git push --follow-tags`) builds installers for macOS, Windows and Linux and attaches them to a GitHub Release.

macOS builds are not notarized: right-click → Open the first time, and grant Accessibility permission when asked.
