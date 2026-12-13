import { useEffect, useRef, useState } from "react";
import { ClipboardPopup } from "./components/ClipboardPopup";
import { useBackendStore } from "./hooks/useBackendStore";
import { useSettings } from "./hooks/useSettings";
import { backend } from "./services/backend";

/** The native popup window: the card fills the whole window; Rust positions/shows/hides it. */
export default function TauriApp() {
  const store = useBackendStore();
  const { settings, patch, reset } = useSettings();
  const [openKey, setOpenKey] = useState(0);
  const [openSettings, setOpenSettings] = useState(false);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [priv, setPriv] = useState(false);
  const saveTimer = useRef<number>();

  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    // restore the saved size once at startup
    backend.setSize(settings.width, settings.height);
    backend.getPrivacy().then((p) => setPriv(p.private)).catch(() => {});
    const subs = [
      backend.on("popup-opened", () => { setOpenSettings(false); setOpenKey((k) => k + 1); }),
      backend.on("open-settings", () => setOpenSettings(true)),
      backend.on("private-changed", () => backend.getPrivacy().then((p) => setPriv(p.private))),
    ];
    return () => { subs.forEach((p) => p.then((off) => off())); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // window size is the source of truth for the card; persist it (debounced)
  useEffect(() => {
    const onResize = () => {
      const w = Math.round(window.innerWidth), h = Math.round(window.innerHeight);
      setSize({ w, h });
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => patch({ width: w, height: h }), 250);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [patch]);

  // settings sliders / presets drive the native window size
  useEffect(() => {
    if (settings.width !== size.w || settings.height !== size.h) backend.setSize(settings.width, settings.height);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.width, settings.height]);

  return (
    <ClipboardPopup
      key={openKey}
      startInSettings={openSettings}
      privateMode={priv}
      onTogglePrivate={() => backend.setPrivate(!priv)}
      items={store.items}
      activeId={store.activeId}
      settings={{ ...settings, width: size.w, height: size.h }}
      patch={patch}
      reset={reset}
      x={0}
      y={0}
      onResize={(w, h) => backend.setSize(w, h)}
      onClose={() => backend.hide()}
      onPaste={(it) => backend.paste(it.id).catch((e) => console.error("paste failed", e))}
      onPin={store.togglePin}
      onDelete={store.remove}
      onClear={store.clear}
    />
  );
}
