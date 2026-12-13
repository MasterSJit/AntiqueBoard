import { motion } from "framer-motion";
import {
  AppWindow, ArrowLeft, Check, Command, EyeOff, Hash, History, Info, Keyboard, Monitor, Moon, Palette, Plus, RotateCcw, Ruler, ShieldCheck, Sun, X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { LIMITS, type Settings } from "../../types";
import { isMac } from "../../services/platform";
import { backend, isTauri, type Privacy, type Retention } from "../../services/backend";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { PortalContainer, Select } from "../ui/select";
import { Slider } from "../ui/slider";
import { Switch } from "../ui/switch";
import { ToggleGroup } from "../ui/toggle-group";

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
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const bankA = isMac ? "⌘ 1…0" : "Ctrl 1…0";
  const bankB = isMac ? "⌃ 1…0" : "Alt 1…0";

  return (
    <motion.div
      ref={setRoot}
      initial={{ x: 28, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 28, opacity: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 38 }}
      className="absolute inset-0 z-20 flex flex-col overflow-hidden"
      style={{ background: "var(--surface)", borderRadius: "inherit" }}
    >
      <PortalContainer.Provider value={root}>
        {/* soft accent glow behind the header */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40"
          style={{ background: "radial-gradient(70% 100% at 20% 0%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%)" }} />

        <header className="relative z-10 flex items-center gap-2 px-3 pb-3 pt-3.5">
          <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back"><ArrowLeft size={17} /></Button>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-tight tracking-tight">Settings</h2>
            <p className="text-[11px] leading-tight text-[var(--muted)]">Make AntiqueBoard yours</p>
          </div>
          <Button variant="ghost" size="sm" onClick={reset} className="ml-auto"><RotateCcw size={12} /> Reset</Button>
        </header>
        <div className="h-px w-full bg-[var(--border)]" />

        <div className="cz-scroll relative z-10 min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5 text-[13px]">
          <Section icon={Palette} title="Appearance">
            <ToggleGroup
              value={s.theme}
              onChange={(v) => patch({ theme: v })}
              options={[
                { value: "dark", label: <><Moon size={13} /> Dark</> },
                { value: "light", label: <><Sun size={13} /> Light</> },
                { value: "system", label: <><Monitor size={13} /> Auto</> },
              ]}
            />
            <SliderRow label="Opacity" value={Math.round(s.opacity * 100)} min={60} max={100} unit="%" onChange={(v) => patch({ opacity: v / 100 })} />
            <SliderRow label="Corner radius" value={s.radius} min={6} max={28} unit="px" onChange={(v) => patch({ radius: v })} />
            <SwitchRow label="Compact mode" hint="Tighter rows, more items on screen" value={s.compact} onChange={(v) => patch({ compact: v })} />
            <SwitchRow label="Animations" hint="Smooth transitions and motion" value={s.animations} onChange={(v) => patch({ animations: v })} />
          </Section>

          <Section icon={Ruler} title="Popup size">
            <div className="grid grid-cols-4 gap-1.5">
              {PRESETS.map((p) => {
                const on = s.width === p.w && s.height === p.h;
                const k = 26 / Math.max(p.w, p.h);
                return (
                  <button
                    key={p.name} onClick={() => patch({ width: p.w, height: p.h })} aria-pressed={on}
                    className={cn(
                      "group flex flex-col items-center gap-1.5 rounded-xl px-1 pb-1.5 pt-2.5 text-[11px] font-medium ring-1 ring-inset transition-all duration-150 active:scale-[.97]",
                      on
                        ? "bg-[var(--row-sel)] text-[var(--text)] ring-[var(--accent)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_18%,transparent)]"
                        : "bg-[var(--kbd-bg)] text-[var(--muted)] ring-[var(--border)] hover:text-[var(--text)]",
                    )}
                  >
                    <span className="grid h-7 place-items-center">
                      <span className={cn("block rounded-[3px] border-[1.5px] transition-colors", on ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_25%,transparent)]" : "border-[var(--faint)]")}
                        style={{ width: p.w * k, height: p.h * k }} />
                    </span>
                    {p.name}
                  </button>
                );
              })}
            </div>
            <SliderRow label="Width" value={s.width} min={LIMITS.minW} max={LIMITS.maxW} unit="px" onChange={(v) => patch({ width: v })} />
            <SliderRow label="Height" value={s.height} min={LIMITS.minH} max={LIMITS.maxH} unit="px" onChange={(v) => patch({ height: v })} />
            <p className="text-[11px] text-[var(--muted)]">Now {s.width} × {s.height} px. You can also drag the card edges.</p>
          </Section>

          <Section icon={Hash} title="Quick selection">
            <SwitchRow label="Items 1–10" kbd={bankA} value={s.bankA} onChange={(v) => patch({ bankA: v })} />
            <SwitchRow label="Items 11–20" kbd={bankB} value={s.bankB} onChange={(v) => patch({ bankB: v })} />
          </Section>

          {isTauri && <HistorySettings />}
          {isTauri && <PrivacySettings />}
          {isTauri && <NativeSettings />}

          <Section icon={Info} title="About this build">
            <div className="flex items-center justify-between">
              <span className="font-medium">AntiqueBoard</span>
              <span className="rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)] px-2.5 py-0.5 text-[11px] font-semibold text-white">v{__APP_VERSION__}</span>
            </div>
            {!isTauri && <p className="text-[11px] text-[var(--muted)]">Browser preview with sample data.</p>}
          </Section>
        </div>
      </PortalContainer.Provider>
    </motion.div>
  );
}

/* ---------- building blocks ---------- */

function Section({ icon: Icon, title, children }: { icon: typeof Palette; title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 shadow-[0_1px_0_rgba(255,255,255,.04)_inset]">
      <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.08em] text-[var(--muted)]">
        <span className="grid h-5.5 w-5.5 place-items-center rounded-md bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-[var(--accent)]"><Icon size={13} /></span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function SliderRow({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="mb-0.5 flex items-center justify-between">
        <span className="font-medium">{label}</span>
        <span className="rounded-md bg-[var(--kbd-bg)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--kbd-fg)] ring-1 ring-inset ring-[var(--border)]">{value}{unit}</span>
      </div>
      <Slider value={value} min={min} max={max} onChange={onChange} aria-label={label} />
    </div>
  );
}

function SwitchRow({ label, hint, kbd, value, onChange }: { label: string; hint?: string; kbd?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 font-medium">{label}{kbd && <span className="cz-kbd">{kbd}</span>}</div>
        {hint && <div className="text-[11px] text-[var(--muted)]">{hint}</div>}
      </div>
      <Switch checked={value} onChange={onChange} aria-label={label} />
    </div>
  );
}

function Note({ children, tone }: { children: ReactNode; tone?: "bad" }) {
  return <p className={cn("text-[11px] leading-relaxed", tone === "bad" ? "text-[#f87171]" : "text-[var(--muted)]")}>{children}</p>;
}

/* ---------- native-only sections ---------- */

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
      <Section icon={Keyboard} title="Open shortcut">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("cz-kbd", recording && "animate-pulse border-[var(--accent)] text-[var(--accent)]")} style={{ fontSize: 12.5, padding: "7px 12px" }}>
            {recording ? "Press new keys…" : pretty(accel) || "…"}
          </span>
          <Button variant={recording ? "secondary" : "default"} onClick={() => { setMsg(null); setRecording((r) => !r); }}>
            {recording ? "Cancel" : "Change"}
          </Button>
        </div>
        {msg && <Note>{msg}</Note>}
      </Section>

      {isMac && (
        <Section icon={Command} title="Paste permission">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium">
              <span className={cn("grid h-5 w-5 place-items-center rounded-full text-white", trusted ? "bg-[var(--ok)]" : "bg-[#f87171]")}>
                {trusted ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}
              </span>
              {trusted === null ? "Checking…" : trusted ? "Accessibility granted" : "Accessibility not granted"}
            </span>
            {!trusted && <Button onClick={() => backend.requestAccessibility().then(setTrusted)}>Grant access</Button>}
          </div>
          {!trusted && <Note>Without it, selecting an item only copies it; press ⌘V yourself. In System Settings → Privacy &amp; Security → Accessibility, switch AntiqueBoard on, then reopen this panel.</Note>}
        </Section>
      )}
    </>
  );
}

const ITEM_LIMITS = [100, 250, 500, 1000, 2500, 5000, 10000];
const AGE_LIMITS: { days: number; label: string }[] = [
  { days: 0, label: "Never" }, { days: 1, label: "1 day" }, { days: 7, label: "1 week" },
  { days: 30, label: "30 days" }, { days: 90, label: "90 days" }, { days: 365, label: "1 year" },
];

/** How much history to keep; older items are deleted automatically. Pinned items are never removed. */
function HistorySettings() {
  const [r, setR] = useState<Retention | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => backend.getRetention().then(setR).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!r) return null;

  const save = (maxItems: number, days: number) =>
    backend.setRetention(maxItems, days).then((n) => { setR(n); setErr(null); }).catch((e) => setErr(String(e)));
  const items = ITEM_LIMITS.includes(r.maxItems) ? ITEM_LIMITS : [...ITEM_LIMITS, r.maxItems].sort((a, b) => a - b);
  const ages = AGE_LIMITS.some((a) => a.days === r.days) ? AGE_LIMITS : [...AGE_LIMITS, { days: r.days, label: `${r.days} days` }].sort((a, b) => a.days - b.days);

  return (
    <Section icon={History} title="History">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium">Keep at most</span>
        <Select value={String(r.maxItems)} aria-label="Keep at most" onChange={(v) => save(Number(v), r.days)}
          options={items.map((n) => ({ value: String(n), label: `${n.toLocaleString()} items` }))} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium">Delete older than</span>
        <Select value={String(r.days)} aria-label="Delete older than" onChange={(v) => save(r.maxItems, Number(v))}
          options={ages.map((a) => ({ value: String(a.days), label: a.label }))} />
      </div>
      <div className="flex gap-2">
        <Stat label="Stored" value={r.stored} />
        <Stat label="Pinned" value={r.pinned} />
      </div>
      <Note>The oldest unpinned items are deleted automatically when a limit is reached. Changing a limit applies immediately. Pinned items are never deleted.</Note>
      {err && <Note tone="bad">{err}</Note>}
    </Section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex-1 rounded-xl bg-[var(--kbd-bg)] px-3 py-2 ring-1 ring-inset ring-[var(--border)]">
      <div className="text-base font-semibold tabular-nums leading-tight">{value.toLocaleString()}</div>
      <div className="text-[10.5px] uppercase tracking-wide text-[var(--muted)]">{label}</div>
    </div>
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
    <Section icon={ShieldCheck} title="Privacy">
      <SwitchRow label="Private mode" hint="Don't record anything you copy" value={p.private} onChange={(v) => run(backend.setPrivate(v))} />
      <Note>Existing history stays. Also in the tray menu. Copies that a password manager marks as secret are never saved.</Note>

      {p.sourceDetection ? (
        <>
          <div className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]"><EyeOff size={12} /> Never record copies from</div>
          <div className="space-y-1.5">
            {p.excluded.map((a) => (
              <div key={a.id} className="group flex items-center gap-2 rounded-xl bg-[var(--kbd-bg)] py-1.5 pl-2.5 pr-1.5 ring-1 ring-inset ring-[var(--border)]">
                <AppWindow size={14} className="shrink-0 text-[var(--muted)]" />
                <span className="min-w-0 flex-1 truncate"><span className="font-medium">{a.name}</span> <span className="text-[10.5px] text-[var(--faint)]">{a.bundle}</span></span>
                <button title="Allow recording again" aria-label={`Allow ${a.name}`} onClick={() => a.id != null && run(backend.removeExclusion(a.id))}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[var(--muted)] transition-colors hover:bg-[var(--row-hover)] hover:text-[#f87171]"><X size={13} /></button>
              </div>
            ))}
            {p.excluded.length === 0 && <Note>No apps excluded.</Note>}
          </div>

          {p.recent.length > 0 && (
            <>
              <div className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">Recently copied from — tap to exclude</div>
              <div className="flex flex-wrap gap-1.5">
                {p.recent.map((a) => (
                  <button key={a.bundle} onClick={() => run(backend.addExclusion(a.bundle, a.name))} title={a.bundle}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--kbd-bg)] px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ring-[var(--border)] transition-all hover:bg-[var(--row-sel)] hover:ring-[var(--accent)] active:scale-95">
                    {a.name || a.bundle} <Plus size={11} className="text-[var(--accent)]" />
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="flex gap-1.5 pt-1">
            <input value={bundle} onChange={(e) => setBundle(e.target.value)} placeholder="com.example.App" spellCheck={false}
              onKeyDown={(e) => { if (e.key === "Enter" && bundle.trim()) run(backend.addExclusion(bundle.trim(), "").then(() => setBundle(""))); }}
              className="h-8 min-w-0 flex-1 rounded-lg bg-[var(--kbd-bg)] px-3 text-xs text-[var(--text)] outline-none ring-1 ring-inset ring-[var(--border)] transition-shadow placeholder:text-[var(--faint)] focus:ring-2 focus:ring-[var(--accent)]" />
            <Button onClick={() => bundle.trim() && run(backend.addExclusion(bundle.trim(), "").then(() => setBundle("")))}><Plus size={13} /> Add</Button>
          </div>
          {err && <Note tone="bad">{err}</Note>}
          <Note>Best effort: the app in front when you copy counts as the source.</Note>
        </>
      ) : (
        <Note>Per-app exclusion is available on macOS only for now. Private mode works everywhere.</Note>
      )}
    </Section>
  );
}
