import { forwardRef, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ClipboardList, EyeOff, ImageIcon, LayoutGrid, Pin, Search, Settings as Cog, Trash2, Type, X, Inbox } from "lucide-react";
import type { Category, ClipItem, Settings } from "../../types";
import { LIMITS } from "../../types";
import { formatBytes, isMac, quickIndexFromEvent, quickLabel } from "../../services/platform";
import { isTauri, backend } from "../../services/backend";
import { ItemRow } from "./ItemRow";
import { PreviewOverlay } from "./PreviewOverlay";
import { SettingsPanel } from "./SettingsPanel";

const TABS: { id: Category; label: string; icon: typeof Type }[] = [
  { id: "all", label: "All", icon: LayoutGrid },
  { id: "text", label: "Text", icon: Type },
  { id: "images", label: "Images", icon: ImageIcon },
  { id: "screenshots", label: "Shots", icon: Camera },
  { id: "pinned", label: "Pinned", icon: Pin },
];

const inCategory = (i: ClipItem, c: Category) =>
  c === "all" ? true : c === "text" ? !i.image : c === "images" ? i.kind === "image" : c === "screenshots" ? i.kind === "screenshot" : i.pinned;

interface Props {
  items: ClipItem[];
  activeId: string | null;
  settings: Settings;
  patch: (p: Partial<Settings>) => void;
  reset: () => void;
  x: number;
  y: number;
  onResize: (w: number, h: number) => void;
  onClose: () => void;
  onPaste: (item: ClipItem) => void;
  onPin: (id: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  startInSettings?: boolean;
  privateMode?: boolean;
  onTogglePrivate?: () => void;
}

export function ClipboardPopup(p: Props) {
  const { items, activeId, settings: s } = p;
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<Category>("all");
  const [sel, setSel] = useState(0);
  const [preview, setPreview] = useState<ClipItem | null>(null);
  const [showSettings, setShowSettings] = useState(p.startInSettings ?? false);
  const [confirmClear, setConfirmClear] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [sysDark, setSysDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const h = () => setSysDark(mq.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);
  const theme = s.theme === "system" ? (sysDark ? "dark" : "light") : s.theme;

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, items.filter((i) => inCategory(i, t.id)).length])) as Record<Category, number>, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (!inCategory(i, cat)) return false;
      if (!q) return true;
      return (i.text ?? "").toLowerCase().includes(q) || i.kind.includes(q) || (i.image ? "image screenshot".includes(q) : false);
    });
  }, [items, cat, query]);

  useEffect(() => setSel(0), [query, cat]);
  useEffect(() => setSel((v) => Math.min(v, Math.max(0, visible.length - 1))), [visible.length]);
  useEffect(() => { searchRef.current?.focus(); }, []);
  useEffect(() => {
    listRef.current?.querySelectorAll("[data-row]")[sel]?.scrollIntoView({ block: "nearest" });
  }, [sel]);
  useEffect(() => { if (!confirmClear) return; const t = setTimeout(() => setConfirmClear(false), 2500); return () => clearTimeout(t); }, [confirmClear]);

  // keyboard: quick-select, navigation, pin, delete, preview, escape
  const latest = useRef({ p, visible, sel, query, preview, showSettings });
  latest.current = { p, visible, sel, query, preview, showSettings };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (document.documentElement.dataset.recording === "1") return;
      const { p, visible, sel, query, preview, showSettings } = latest.current;
      const qi = quickIndexFromEvent(e, p.settings);
      if (qi >= 0) {
        e.preventDefault();
        const it = visible[qi];
        if (it && !preview && !showSettings) p.onPaste(it);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        if (preview) setPreview(null);
        else if (showSettings) setShowSettings(false);
        else if (query) setQuery("");
        else p.onClose();
        return;
      }
      if (preview || showSettings) return;
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (e.key === "ArrowDown") { e.preventDefault(); setSel((v) => Math.min(v + 1, visible.length - 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setSel((v) => Math.max(v - 1, 0)); }
      else if (e.key === "Enter") {
        e.preventDefault();
        const it = visible[sel];
        if (!it) return;
        if (e.shiftKey) openPreview(it); else p.onPaste(it);
      } else if (mod && e.key.toLowerCase() === "p") { e.preventDefault(); if (visible[sel]) p.onPin(visible[sel].id); }
      else if ((mod && e.key === "Backspace") || (e.key === "Delete" && !query)) { e.preventDefault(); if (visible[sel]) p.onDelete(visible[sel].id); }
      else if (mod && e.key.toLowerCase() === "f") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, []);

  const openPreview = (it: ClipItem) => {
    setPreview(it);
    if (isTauri) backend.full(it.id).then((f) => setPreview((cur) => (cur && cur.id === it.id ? { ...cur, text: f.text ?? cur.text, image: f.image ?? cur.image } : cur))).catch(() => {});
  };

  const totalBytes = items.reduce((a, i) => a + i.bytes, 0);
  const sub = { opacity: 0, scale: 0.96, y: 6 };

  return (
    <motion.div
      initial={s.animations ? sub : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={s.animations ? sub : { opacity: 0 }}
      transition={{ duration: 0.14, ease: [0.2, 0.8, 0.2, 1] }}
      className="cz-card fixed select-none overflow-hidden"
      data-theme={theme}
      style={{ left: p.x, top: p.y, width: s.width, height: s.height, borderRadius: s.radius, ["--op" as string]: s.opacity, transformOrigin: "top left" }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex h-full flex-col">
        {/* Header */}
        <div className="flex items-center gap-2 px-3 pb-2 pt-3">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-white" style={{ background: "linear-gradient(135deg,var(--accent),var(--accent-2))", boxShadow: "0 4px 14px color-mix(in srgb,var(--accent) 45%,transparent)" }}>
            <ClipboardList size={16} />
          </div>
          <div className="relative min-w-0 flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--muted)" }} />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search clipboard…"
              spellCheck={false}
              className="h-8 w-full rounded-[10px] pl-8 pr-8 text-[13px] outline-none placeholder:text-[var(--faint)] focus:ring-2"
              style={{ background: "var(--kbd-bg)", color: "var(--text)", ["--tw-ring-color" as string]: "color-mix(in srgb,var(--accent) 55%,transparent)" }}
            />
            {query && <button onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2" style={{ color: "var(--muted)" }}><X size={13} /></button>}
          </div>
          {p.onTogglePrivate && (
            <HeadBtn title={p.privateMode ? "Private mode is ON — nothing is being recorded. Click to turn off" : "Turn on private mode (stop recording)"} onClick={p.onTogglePrivate} active={p.privateMode}>
              <EyeOff size={15} />
            </HeadBtn>
          )}
          <HeadBtn title={confirmClear ? "Click again to clear" : "Clear history (keeps pinned)"} onClick={() => (confirmClear ? (p.onClear(), setConfirmClear(false)) : setConfirmClear(true))} danger={confirmClear}>
            <Trash2 size={15} />
          </HeadBtn>
          <HeadBtn title="Settings" onClick={() => setShowSettings(true)}><Cog size={15} /></HeadBtn>
          <HeadBtn title="Close (Esc)" onClick={p.onClose}><X size={16} /></HeadBtn>
        </div>

        {/* Categories */}
        <div className="flex gap-1 px-3 pb-2">
          {TABS.map((t) => {
            const on = cat === t.id;
            return (
              <button key={t.id} onClick={() => setCat(t.id)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-medium transition-colors"
                style={{ background: on ? "var(--row-sel)" : "transparent", color: on ? "var(--text)" : "var(--muted)", boxShadow: on ? "inset 0 0 0 1px color-mix(in srgb,var(--accent) 35%,transparent)" : undefined }}>
                <t.icon size={13} />
                <span className="max-[400px]:hidden">{t.label}</span>
                <span className="text-[10px] tabular-nums" style={{ color: "var(--faint)" }}>{counts[t.id]}</span>
              </button>
            );
          })}
        </div>
        <div style={{ borderTop: "1px solid var(--border)" }} />

        {/* History */}
        <div ref={listRef} role="listbox" className="cz-scroll min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {visible.length === 0 ? (
            <div className="grid h-full place-items-center text-center" style={{ color: "var(--muted)" }}>
              <div>
                <Inbox size={30} className="mx-auto mb-2 opacity-60" />
                <div className="text-sm font-medium" style={{ color: "var(--text)" }}>{query ? "No matches" : "Nothing here yet"}</div>
                <div className="text-xs">{query ? `Nothing found for “${query}”` : "Copy something and it will show up."}</div>
              </div>
            </div>
          ) : (
            visible.map((it, idx) => (
              <div key={it.id}>
                {idx === 10 && s.bankB && <div className="mx-3 my-1 h-px" style={{ background: "var(--border)" }} />}
                <ItemRow
                  item={it}
                  badge={quickLabel(idx, s)}
                  selected={idx === sel}
                  active={it.id === activeId}
                  compact={s.compact}
                  query={query.trim()}
                  onPick={() => p.onPaste(it)}
                  onHover={() => idx !== sel && setSel(idx)}
                  onPin={() => p.onPin(it.id)}
                  onDelete={() => p.onDelete(it.id)}
                  onPreview={() => openPreview(it)}
                />
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-3 px-3 py-2 text-[11px]" style={{ borderTop: "1px solid var(--border)", color: "var(--muted)" }}>
          <span className="tabular-nums">{items.length} items · {formatBytes(totalBytes)}</span>
          {p.privateMode && <span className="rounded-full px-2 py-px text-[10px] font-semibold" style={{ background: "color-mix(in srgb,var(--accent) 22%,transparent)", color: "var(--accent)" }}>PRIVATE</span>}
          <span className="ml-auto flex items-center gap-2 max-[420px]:hidden">
            <span><span className="cz-kbd">↑↓</span> move</span>
            <span><span className="cz-kbd">⏎</span> paste</span>
            <span><span className="cz-kbd">esc</span> close</span>
          </span>
          <span className="tabular-nums" style={{ color: "var(--faint)" }}>v{__APP_VERSION__} · {s.width}×{s.height}</span>
        </div>
      </div>

      <AnimatePresence>
        {preview && <PreviewOverlay item={preview} onClose={() => setPreview(null)} />}
        {showSettings && <SettingsPanel s={s} patch={p.patch} reset={p.reset} onBack={() => setShowSettings(false)} />}
      </AnimatePresence>

      <ResizeHandles width={s.width} height={s.height} onResize={p.onResize} />
    </motion.div>
  );
}

function HeadBtn({ children, title, onClick, danger, active }: { children: React.ReactNode; title: string; onClick: () => void; danger?: boolean; active?: boolean }) {
  return (
    <button title={title} onClick={onClick} className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] transition-colors hover:bg-[var(--kbd-bg)]"
      style={{ color: danger ? "#f87171" : active ? "#fff" : "var(--muted)", background: danger ? "rgba(248,113,113,.14)" : active ? "var(--accent)" : undefined }}>
      {children}
    </button>
  );
}

function ResizeHandles({ width, height, onResize }: { width: number; height: number; onResize: (w: number, h: number) => void }) {
  const start = (mode: "x" | "y" | "xy") => (e: RPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY, w0 = width, h0 = height;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const move = (ev: PointerEvent) => {
      const w = mode !== "y" ? clamp(w0 + ev.clientX - sx, LIMITS.minW, LIMITS.maxW) : w0;
      const h = mode !== "x" ? clamp(h0 + ev.clientY - sy, LIMITS.minH, LIMITS.maxH) : h0;
      onResize(w, h);
    };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };
  return (
    <>
      <div onPointerDown={start("x")} className="absolute right-0 top-4 bottom-4 z-30 w-2 cursor-ew-resize" />
      <div onPointerDown={start("y")} className="absolute bottom-0 left-4 right-4 z-30 h-2 cursor-ns-resize" />
      <div onPointerDown={start("xy")} className="absolute bottom-0 right-0 z-30 grid h-5 w-5 cursor-nwse-resize place-items-end p-1">
        <svg width="9" height="9" viewBox="0 0 9 9" style={{ color: "var(--faint)" }}>
          <path d="M8 1L1 8M8 5L5 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
    </>
  );
}

export default ClipboardPopup;
