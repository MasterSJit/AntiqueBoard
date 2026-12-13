import { motion } from "framer-motion";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { LIMITS, type Settings } from "../../types";
import { isMac } from "../../services/platform";
import { backend, isTauri, type Privacy } from "../../services/backend";

const PRESETS = [
  { name: "Compact", w: 360, h: 440 },
  { name: "Standard", w: 440, h: 580 },
  { name: "Large", w: 560, h: 700 },
  { name: "Wide", w: 720, h: 520 },
];

interface Props {
  s: Settings;
  patch: (p: Partial<Settings>) => void;
  reset: () => void;
  onBack: () => void;
}

export function SettingsPanel({ s, patch, reset, onBack }: Props) {
  const bankA = isMac ? "⌘ + 1…0" : "Ctrl + 1…0";
  const bankB = isMac ? "⌃ + 1…0" : "Alt + 1…0";
  return (
    <motion.div
      initial={{ x: 24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 24, opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="absolute inset-0 z-20 flex flex-col"
      style={{ background: "color-mix(in srgb, var(--surface) 97%, transparent)", borderRadius: "inherit" }}
    >
      <div className="flex items-center gap-2 px-3 py-3" style={{ borderBottom: "1px solid var(--border)" }}>
        <button onClick={onBack} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--kbd-bg)]" style={{ color: "var(--muted)" }}><ArrowLeft size={16} /></button>
        <div className="text-sm font-semibold">Settings</div>
        <button onClick={reset} className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-xs hover:bg-[var(--kbd-bg)]" style={{ color: "var(--muted)" }}>
          <RotateCcw size={12} /> Reset
        </button>
      </div>

      <div className="cz-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4 text-[13px]">
        <Group title="Appearance">
          <Seg value={s.theme} options={["dark", "light", "system"]} onChange={(v) => patch({ theme: v })} />
          <Slider label="Opacity" value={Math.round(s.opacity * 100)} min={60} max={100} unit="%" onChange={(v) => patch({ opacity: v / 100 })} />
          <Slider label="Corner radius" value={s.radius} min={6} max={28} unit="px" onChange={(v) => patch({ radius: v })} />
          <Toggle label="Compact mode" value={s.compact} onChange={(v) => patch({ compact: v })} />
          <Toggle label="Animations" value={s.animations} onChange={(v) => patch({ animations: v })} />
        </Group>

        <Group title="Popup size">
          <div className="grid grid-cols-4 gap-1.5">
            {PRESETS.map((p) => {
              const on = s.width === p.w && s.height === p.h;
              return (
                <button key={p.name} onClick={() => patch({ width: p.w, height: p.h })}
                  className="rounded-lg px-1 py-2 text-[11.5px] font-medium transition-colors"
                  style={{ background: on ? "var(--accent)" : "var(--kbd-bg)", color: on ? "#fff" : "var(--text)" }}>
                  {p.name}
                </button>
              );
            })}
          </div>
          <Slider label="Width" value={s.width} min={LIMITS.minW} max={LIMITS.maxW} unit="px" onChange={(v) => patch({ width: v })} />
          <Slider label="Height" value={s.height} min={LIMITS.minH} max={LIMITS.maxH} unit="px" onChange={(v) => patch({ height: v })} />
          <div className="text-[11px]" style={{ color: "var(--muted)" }}>Current: {s.width} × {s.height} px · drag the card edges to resize.</div>
        </Group>

        <Group title="Quick selection">
          <Toggle label={`Items 1–10  ·  ${bankA}`} value={s.bankA} onChange={(v) => patch({ bankA: v })} />
          <Toggle label={`Items 11–20  ·  ${bankB}`} value={s.bankB} onChange={(v) => patch({ bankB: v })} />
        </Group>

        {isTauri && <PrivacySettings />}
        {isTauri && <NativeSettings />}

        <Group title="About this build">
          <div className="text-[12px]" style={{ color: "var(--muted)" }}>AntiqueBoard v{__APP_VERSION__} · UI preview with mock data</div>
        </Group>
      </div>
    </motion.div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--faint)" }}>{title}</h3>
      {children}
    </section>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-lg p-0.5" style={{ background: "var(--kbd-bg)" }}>
      {options.map((o) => (
        <button key={o} onClick={() => onChange(o)} className="flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition-colors"
          style={{ background: value === o ? "var(--surface-2)" : "transparent", color: value === o ? "var(--text)" : "var(--muted)", boxShadow: value === o ? "0 1px 3px rgba(0,0,0,.25)" : undefined }}>
          {o}
        </button>
      ))}
    </div>
  );
}

function Slider({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <div className="mb-1 flex justify-between"><span>{label}</span><span style={{ color: "var(--muted)" }}>{value}{unit}</span></div>
      <input type="range" className="cz-range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="flex w-full items-center justify-between py-0.5 text-left">
      <span>{label}</span>
      <span className="relative h-5 w-9 rounded-full transition-colors" style={{ background: value ? "var(--accent)" : "var(--kbd-bg)" }}>
        <span className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all" style={{ left: value ? 18 : 2 }} />
      </span>
    </button>
  );
}

const SYMBOLS: Record<string, string> = isMac
  ? { Super: "⌘", Control: "⌃", Alt: "⌥", Shift: "⇧" }
  : { Super: "Win", Control: "Ctrl", Alt: "Alt", Shift: "Shift" };

function pretty(accel: string): string {
  return accel
    .split("+")
    .map((k) => SYMBOLS[k] ?? k.replace(/^Key/, "").replace(/^Digit/, ""))
    .join(isMac ? " " : " + ");
}

/** Controls that only exist in the native app: global shortcut and paste permission. */
function NativeSettings() {
  const [accel, setAccel] = useState("");
  const [recording, setRecording] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [trusted, setTrusted] = useState<boolean | null>(null);

  useEffect(() => {
    backend.getShortcut().then(setAccel).catch(() => {});
    const check = () => backend.accessibility().then(setTrusted).catch(() => {});
    check();
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, []);

  useEffect(() => {
    if (!recording) return;
    document.documentElement.dataset.recording = "1";
    const down = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") { setRecording(false); return; }
      if (["Meta", "Control", "Alt", "Shift"].includes(e.key)) return;
      const mods = [e.metaKey && "Super", e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift"].filter(Boolean) as string[];
      if (mods.length === 0) { setMsg("Include at least one modifier key (⌘, ⌃, ⌥ or ⇧)."); return; }
      const next = [...mods, e.code].join("+");
      setRecording(false);
      backend.setShortcut(next)
        .then(() => { setAccel(next); setMsg("Shortcut saved."); })
        .catch((err) => setMsg(String(err)));
    };
    window.addEventListener("keydown", down, true);
    return () => { window.removeEventListener("keydown", down, true); delete document.documentElement.dataset.recording; };
  }, [recording]);

  return (
    <>
      <Group title="Open shortcut">
        <div className="flex items-center justify-between gap-2">
          <span className="cz-kbd" style={{ fontSize: 12, padding: "6px 10px" }}>{recording ? "Press new keys…" : pretty(accel) || "…"}</span>
          <button onClick={() => { setMsg(null); setRecording((r) => !r); }}
            className="rounded-lg px-3 py-1.5 text-xs font-medium" style={{ background: "var(--accent)", color: "#fff" }}>
            {recording ? "Cancel" : "Change"}
          </button>
        </div>
        {msg && <div className="text-[11px]" style={{ color: "var(--muted)" }}>{msg}</div>}
      </Group>

      {isMac && (
        <Group title="Paste permission">
          <div className="flex items-center justify-between gap-2">
            <span style={{ color: trusted ? "var(--ok)" : "#f87171" }}>{trusted === null ? "Checking…" : trusted ? "Accessibility granted" : "Accessibility not granted"}</span>
            {!trusted && (
              <button onClick={() => backend.requestAccessibility().then(setTrusted)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium" style={{ background: "var(--accent)", color: "#fff" }}>
                Grant access
              </button>
            )}
          </div>
          {!trusted && <div className="text-[11px]" style={{ color: "var(--muted)" }}>Without it, selecting an item only copies it; press ⌘V yourself. In System Settings → Privacy & Security → Accessibility, switch AntiqueBoard on, then reopen this panel.</div>}
        </Group>
      )}
    </>
  );
}

/** Private mode and per-app exclusions (SRD §14). */
function PrivacySettings() {
  const [p, setP] = useState<Privacy | null>(null);
  const [bundle, setBundle] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const load = () => backend.getPrivacy().then(setP).catch(() => {});
  useEffect(() => {
    load();
    const sub = backend.on("private-changed", load);
    return () => { sub.then((off) => off()); };
  }, []);

  const run = (job: Promise<void>) => job.then(() => { setErr(null); load(); }).catch((e) => setErr(String(e)));
  if (!p) return null;

  return (
    <Group title="Privacy">
      <Toggle label="Private mode — don't record copies" value={p.private} onChange={(v) => run(backend.setPrivate(v))} />
      <div className="text-[11px]" style={{ color: "var(--muted)" }}>
        Nothing you copy is saved while this is on. Existing history stays. Also in the tray menu. Copies that a password manager marks as secret are never saved.
      </div>

      {p.sourceDetection ? (
        <>
          <div className="pt-1 text-[11px] font-medium" style={{ color: "var(--muted)" }}>Never record copies made in:</div>
          <div className="space-y-1">
            {p.excluded.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg px-2 py-1" style={{ background: "var(--kbd-bg)" }}>
                <span className="min-w-0 truncate"><span className="font-medium">{a.name}</span> <span className="text-[10.5px]" style={{ color: "var(--faint)" }}>{a.bundle}</span></span>
                <button title="Allow recording again" onClick={() => a.id != null && run(backend.removeExclusion(a.id))} className="ml-2 shrink-0 px-1" style={{ color: "var(--muted)" }}>✕</button>
              </div>
            ))}
            {p.excluded.length === 0 && <div className="text-[11px]" style={{ color: "var(--faint)" }}>No apps excluded.</div>}
          </div>

          {p.recent.length > 0 && (
            <>
              <div className="pt-1 text-[11px] font-medium" style={{ color: "var(--muted)" }}>Recently copied from — tap to exclude:</div>
              <div className="flex flex-wrap gap-1.5">
                {p.recent.map((a) => (
                  <button key={a.bundle} onClick={() => run(backend.addExclusion(a.bundle, a.name))} title={a.bundle}
                    className="rounded-full px-2.5 py-1 text-[11px]" style={{ background: "var(--kbd-bg)" }}>
                    {a.name || a.bundle} +
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="flex gap-1.5 pt-1">
            <input value={bundle} onChange={(e) => setBundle(e.target.value)} placeholder="com.example.App" spellCheck={false}
              className="min-w-0 flex-1 rounded-lg px-2.5 py-1.5 text-[12px] outline-none" style={{ background: "var(--kbd-bg)", color: "var(--text)" }} />
            <button onClick={() => bundle.trim() && run(backend.addExclusion(bundle.trim(), "").then(() => setBundle("")))}
              className="rounded-lg px-3 py-1.5 text-xs font-medium" style={{ background: "var(--accent)", color: "#fff" }}>Add</button>
          </div>
          {err && <div className="text-[11px]" style={{ color: "#f87171" }}>{err}</div>}
          <div className="text-[11px]" style={{ color: "var(--faint)" }}>Best effort: the app in front when you copy counts as the source.</div>
        </>
      ) : (
        <div className="text-[11px]" style={{ color: "var(--faint)" }}>Per-app exclusion is available on macOS only for now. Private mode works everywhere.</div>
      )}
    </Group>
  );
}
