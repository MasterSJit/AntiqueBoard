import { memo, type ReactNode } from "react";
import { AtSign, Camera, Code2, Eye, Link2, Pin, Trash2, Type, ImageIcon } from "lucide-react";
import type { ClipItem, Kind } from "../../types";
import { formatBytes, timeAgo } from "../../services/platform";

const ICONS: Record<Kind, typeof Type> = {
  text: Type, url: Link2, email: AtSign, code: Code2, image: ImageIcon, screenshot: Camera,
};
const TINT: Record<Kind, string> = {
  text: "#94a3b8", url: "#60a5fa", email: "#f472b6", code: "#fbbf24", image: "#c084fc", screenshot: "#34d399",
};

function highlight(text: string, q: string): ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="cz-hit">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

interface Props {
  item: ClipItem;
  badge: string | null;
  selected: boolean;
  active: boolean;
  compact: boolean;
  query: string;
  onPick: () => void;
  onHover: () => void;
  onPin: () => void;
  onDelete: () => void;
  onPreview: () => void;
}

function ItemRowBase({ item, badge, selected, active, compact, query, onPick, onHover, onPin, onDelete, onPreview }: Props) {
  const Icon = ICONS[item.kind];
  const isImg = !!item.image;
  const thumb = compact ? 32 : 46;
  const label = isImg
    ? `${item.kind === "screenshot" ? "Screenshot" : "Image"} · ${item.width}×${item.height}`
    : (item.text ?? "");

  return (
    <div
      data-row
      role="option"
      aria-selected={selected}
      onClick={onPick}
      onMouseMove={onHover}
      className="group relative flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 transition-colors"
      style={{
        paddingBlock: compact ? 5 : 8,
        background: selected ? "var(--row-sel)" : undefined,
        boxShadow: selected ? "inset 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent)" : undefined,
      }}
    >
      {active && (
        <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full" style={{ background: "var(--ok)", boxShadow: "0 0 10px var(--ok)" }} />
      )}

      <span className="cz-kbd shrink-0" style={{ opacity: badge ? 1 : 0.0, minWidth: 34 }}>{badge ?? ""}</span>

      {isImg ? (
        <img
          src={item.image}
          alt=""
          draggable={false}
          className="shrink-0 rounded-lg object-cover"
          style={{ width: thumb * 1.35, height: thumb, border: "1px solid var(--border)" }}
        />
      ) : (
        <span
          className="grid shrink-0 place-items-center rounded-lg"
          style={{ width: compact ? 26 : 32, height: compact ? 26 : 32, background: `color-mix(in srgb, ${TINT[item.kind]} 16%, transparent)`, color: TINT[item.kind] }}
        >
          <Icon size={compact ? 13 : 15} />
        </span>
      )}

      <div className="min-w-0 flex-1">
        <div
          className={`truncate leading-snug ${item.kind === "code" ? "font-mono text-[12.5px]" : "text-[13.5px]"}`}
          style={{ color: item.kind === "url" ? "#60a5fa" : "var(--text)" }}
        >
          {isImg ? label : highlight((item.text ?? "").replace(/\s+/g, " "), query)}
        </div>
        {!compact && (
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px]" style={{ color: "var(--muted)" }}>
            <span>{timeAgo(item.createdAt)}</span>
            <span style={{ color: "var(--faint)" }}>•</span>
            <span>{formatBytes(item.bytes)}</span>
            {item.uses > 1 && (<><span style={{ color: "var(--faint)" }}>•</span><span>used {item.uses}×</span></>)}
            {active && <span className="ml-1 rounded-full px-1.5 py-px text-[10px] font-semibold" style={{ background: "color-mix(in srgb, var(--ok) 18%, transparent)", color: "var(--ok)" }}>Active</span>}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {item.pinned && <Pin size={13} className="mr-1 rotate-45" style={{ color: "var(--accent)" }} fill="currentColor" />}
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 gap-0.5 rounded-lg p-0.5 opacity-0 shadow-md transition-opacity group-hover:opacity-100" style={{ background: "var(--surface-2)", border: "1px solid var(--border)", ...(selected ? { opacity: 1 } : {}) }}>
          <IconBtn title="Preview (⇧⏎)" onClick={onPreview}><Eye size={14} /></IconBtn>
          <IconBtn title="Pin" onClick={onPin}><Pin size={14} className={item.pinned ? "rotate-45" : ""} /></IconBtn>
          <IconBtn title="Delete" onClick={onDelete} danger><Trash2 size={14} /></IconBtn>
        </div>
      </div>
    </div>
  );
}

function IconBtn({ children, title, onClick, danger }: { children: ReactNode; title: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      title={title}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="grid h-6 w-6 place-items-center rounded-md transition-colors hover:bg-[var(--kbd-bg)]"
      style={{ color: danger ? "#f87171" : "var(--muted)" }}
    >
      {children}
    </button>
  );
}

export const ItemRow = memo(ItemRowBase);
