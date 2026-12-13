import type { ClipItem } from "../types";

const svg = (w: number, h: number, a: string, b: string, label: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>` +
      `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs>` +
      `<rect width='100%' height='100%' fill='url(#g)'/>` +
      `<rect x='${w * 0.08}' y='${h * 0.14}' width='${w * 0.84}' height='${h * 0.1}' rx='8' fill='rgba(255,255,255,.22)'/>` +
      `<rect x='${w * 0.08}' y='${h * 0.32}' width='${w * 0.5}' height='${h * 0.5}' rx='10' fill='rgba(255,255,255,.16)'/>` +
      `<rect x='${w * 0.64}' y='${h * 0.32}' width='${w * 0.28}' height='${h * 0.22}' rx='10' fill='rgba(255,255,255,.28)'/>` +
      `<text x='${w * 0.08}' y='${h * 0.93}' font-family='sans-serif' font-size='${h * 0.07}' fill='white' opacity='.8'>${label}</text></svg>`
  );

const MIN = 60_000;
const t = (m: number) => Date.now() - m * MIN;
let n = 0;
const id = () => `c${++n}`;

const text = (s: string, ago: number, extra: Partial<ClipItem> = {}): ClipItem => ({
  id: id(), kind: "text", text: s, bytes: new Blob([s]).size, createdAt: t(ago), pinned: false, uses: 1, ...extra,
});

export const seedItems = (): ClipItem[] => [
  text("Hello World", 0.5),
  text("Welcome to AntiqueBoard — copy once, paste anywhere, as many times as you like.", 2),
  { id: id(), kind: "screenshot", image: svg(1440, 900, "#6366f1", "#0ea5e9", "Screenshot 01"), width: 2880, height: 1800, bytes: 1_840_000, createdAt: t(4), pinned: false, uses: 1 },
  text("SELECT id, email, created_at FROM users WHERE active = 1 ORDER BY created_at DESC LIMIT 50;", 7, { kind: "code" }),
  { id: id(), kind: "screenshot", image: svg(1280, 720, "#f43f5e", "#f59e0b", "Screenshot 02"), width: 2560, height: 1440, bytes: 2_210_000, createdAt: t(11), pinned: false, uses: 2 },
  text("example@email.com", 15, { kind: "email" }),
  text("Route::get('/users/{user}', [UserController::class, 'show'])->name('users.show');", 22, { kind: "code", pinned: true }),
  { id: id(), kind: "screenshot", image: svg(1200, 800, "#10b981", "#0891b2", "Screenshot 03"), width: 2400, height: 1600, bytes: 1_320_000, createdAt: t(35), pinned: false, uses: 1 },
  text("https://example.com/docs/getting-started?ref=antiqueboard", 48, { kind: "url" }),
  text("Another copied text", 60),
  text("Clipboard item 11 — meeting notes: ship the quick-select bank before Friday.", 75),
  text("npm run build && npm run test", 90, { kind: "code" }),
  { id: id(), kind: "image", image: svg(900, 900, "#a855f7", "#ec4899", "logo.png"), width: 900, height: 900, bytes: 96_000, createdAt: t(120), pinned: true, uses: 4 },
  text("support@antiqueboard.app", 180, { kind: "email" }),
  text("Dear team,\n\nPlease find the weekly report attached. Let me know if anything looks off.\n\nBest,\nAlex", 240),
  text("https://github.com/antiqueboard/antiqueboard", 300, { kind: "url" }),
  text("const [state, setState] = useState<ClipItem[]>([]);", 360, { kind: "code" }),
  { id: id(), kind: "image", image: svg(1600, 900, "#0ea5e9", "#22c55e", "hero.jpg"), width: 1600, height: 900, bytes: 312_000, createdAt: t(480), pinned: false, uses: 1 },
  text("Clipboard item 20 — last one with a shortcut", 600),
  text("Item 21 — reachable by scrolling or search", 900),
  text("Invoice #4821 — due 30 Dec 2026", 1500),
  text("+91 98765 43210", 1700),
  text("#6366f1", 2000, { kind: "code" }),
  text("TODO: remember to rotate the API keys", 3000),
  text("https://tauri.app/start/", 4000, { kind: "url" }),
];
