import type { Settings } from "../types";

export const isMac =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export const openShortcutLabel = isMac ? "⌘ ⌃ V" : "Ctrl Alt V";

/** Badge text for visible position 0..19, or null when no shortcut applies. */
export function quickLabel(index: number, s: Pick<Settings, "bankA" | "bankB">): string | null {
  if (index < 0 || index > 19) return null;
  const bankA = index < 10;
  if ((bankA && !s.bankA) || (!bankA && !s.bankB)) return null;
  const digit = (index + 1) % 10;
  if (isMac) return `${bankA ? "⌘" : "⌃"}${digit}`;
  return `${bankA ? "Ctrl" : "Alt"}+${digit}`;
}

/** Map a keyboard event to a visible index 0..19, or -1. Bare digits never match. */
export function quickIndexFromEvent(e: KeyboardEvent, s: Pick<Settings, "bankA" | "bankB">): number {
  const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
  if (!m) return -1;
  const d = Number(m[1]);
  const base = d === 0 ? 9 : d - 1;
  const { metaKey: meta, ctrlKey: ctrl, altKey: alt, shiftKey: shift } = e;
  if (shift) return -1;
  const a = isMac ? meta && !ctrl && !alt : ctrl && !alt && !meta;
  const b = isMac ? ctrl && !meta && !alt : alt && !ctrl && !meta;
  if (a && s.bankA) return base;
  if (b && s.bankB) return base + 10;
  return -1;
}

export function timeAgo(ts: number): string {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Yesterday" : `${d}d ago`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
