import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ClipboardCheck, ClipboardCopy, Command } from "lucide-react";
import { ClipboardPopup } from "./components/ClipboardPopup";
import { useClipboardStore } from "./hooks/useClipboardStore";
import { useSettings } from "./hooks/useSettings";
import { isMac, openShortcutLabel } from "./services/platform";
import { LIMITS, type ClipItem } from "./types";

const SAMPLES = ["Invoice #5012 paid in full", "https://tauri.app/start/", "hello@antiqueboard.app", "const answer = 42;"];
const MARGIN = 10;

function place(cx: number, cy: number, w: number, h: number) {
  const vw = window.innerWidth, vh = window.innerHeight;
  let x = cx + 14, y = cy + 14; // prefer lower-right of cursor
  if (x + w > vw - MARGIN) x = cx - w - 14;
  if (y + h > vh - MARGIN) y = cy - h - 14;
  return { x: Math.max(MARGIN, Math.min(x, vw - w - MARGIN)), y: Math.max(MARGIN, Math.min(y, vh - h - MARGIN)) };
}

export default function App() {
  const store = useClipboardStore();
  const { settings, patch, reset } = useSettings();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 100, y: 100 });
  const [doc, setDoc] = useState("Meeting notes\n\n");
  const [toast, setToast] = useState<string | null>(null);
  const mouse = useRef({ x: 300, y: 200 });
  const docRef = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<number>();

  const width = Math.min(settings.width, window.innerWidth - 2 * MARGIN);
  const height = Math.min(settings.height, window.innerHeight - 2 * MARGIN);

  const insert = useCallback((item: ClipItem) => {
    const chunk = item.image ? `[${item.kind} ${item.width}×${item.height}]` : (item.text ?? "");
    setDoc((d) => d + chunk + "\n");
    setToast(`Pasted: ${chunk.slice(0, 40)}${chunk.length > 40 ? "…" : ""}`);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const openAtCursor = useCallback(() => {
    setPos(place(mouse.current.x, mouse.current.y, width, height));
    setOpen(true);
  }, [width, height]);

  const paste = useCallback((item: ClipItem) => {
    store.select(item);
    insert(item);
    setOpen(false);
    setTimeout(() => docRef.current?.focus(), 0);
  }, [store.select, insert]);

  useEffect(() => {
    const move = (e: MouseEvent) => (mouse.current = { x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);

  // global shortcut + normal repeated paste (Cmd/Ctrl+V) when the card is closed
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const openCombo = isMac ? e.metaKey && e.ctrlKey && k === "v" : e.ctrlKey && e.altKey && k === "v";
      if (openCombo) { e.preventDefault(); setOpen((o) => { if (!o) setPos(place(mouse.current.x, mouse.current.y, width, height)); return !o; }); return; }
      if (!open && k === "v" && !e.altKey && (isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey)) {
        const active = store.items.find((i) => i.id === store.activeId);
        if (active) { e.preventDefault(); insert(active); }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, width, height, store.items, store.activeId, insert]);

  // keep card fully visible when resized / window changes
  useEffect(() => {
    const fix = () => setPos((p) => ({
      x: Math.max(MARGIN, Math.min(p.x, window.innerWidth - width - MARGIN)),
      y: Math.max(MARGIN, Math.min(p.y, window.innerHeight - height - MARGIN)),
    }));
    fix();
    window.addEventListener("resize", fix);
    return () => window.removeEventListener("resize", fix);
  }, [width, height]);

  const activeItem = store.items.find((i) => i.id === store.activeId);

  return (
    <div className="relative h-full w-full overflow-hidden text-slate-100" style={{ background: "radial-gradient(1200px 700px at 15% 10%, #2a2f6b 0%, transparent 60%), radial-gradient(900px 600px at 90% 90%, #0e5c6e 0%, transparent 55%), #0b0d14" }}
      onMouseDown={() => open && setOpen(false)}>
      {/* mock app window */}
      <div className="absolute left-1/2 top-1/2 flex w-[min(760px,92vw)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101219]/80 shadow-2xl backdrop-blur" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" /><span className="h-3 w-3 rounded-full bg-[#febc2e]" /><span className="h-3 w-3 rounded-full bg-[#28c840]" />
          <span className="ml-3 text-xs text-slate-400">Notes — AntiqueBoard demo</span>
        </div>
        <textarea ref={docRef} value={doc} onChange={(e) => setDoc(e.target.value)} spellCheck={false}
          className="h-[46vh] min-h-[220px] w-full resize-none bg-transparent p-5 font-mono text-[13px] leading-relaxed text-slate-200 outline-none" />
        <div className="flex flex-wrap items-center gap-3 border-t border-white/10 px-4 py-3 text-xs text-slate-400">
          <button onMouseDown={(e) => e.stopPropagation()} onClick={openAtCursor}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 font-medium text-white hover:bg-indigo-400">
            <Command size={13} /> Open clipboard
          </button>
          <span>or press <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono">{openShortcutLabel}</kbd></span>
          <button onClick={() => store.copyNew(SAMPLES[Math.floor(Math.random() * SAMPLES.length)] + " " + Math.floor(Math.random() * 90 + 10))}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 hover:bg-white/5">
            <ClipboardCopy size={13} /> Simulate copy
          </button>
          <span className="ml-auto flex items-center gap-1.5 text-emerald-300/90">
            <ClipboardCheck size={13} />
            Active: {activeItem ? (activeItem.image ? `${activeItem.kind}` : (activeItem.text ?? "").slice(0, 28)) : "—"}
          </span>
          <span className="w-full text-[11px] text-slate-500">Close the card, then press {isMac ? "⌘V" : "Ctrl+V"} with the notes focused — the selected item pastes again until you copy something new.</span>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <ClipboardPopup
            key="popup"
            items={store.items}
            activeId={store.activeId}
            settings={{ ...settings, width, height }}
            patch={patch}
            reset={reset}
            x={pos.x}
            y={pos.y}
            onResize={(w, h) => patch({ width: Math.min(LIMITS.maxW, w), height: Math.min(LIMITS.maxH, h) })}
            onClose={() => setOpen(false)}
            onPaste={paste}
            onPin={store.togglePin}
            onDelete={store.remove}
            onClear={store.clear}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-emerald-500/90 px-4 py-2 text-sm font-medium text-white shadow-lg">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
