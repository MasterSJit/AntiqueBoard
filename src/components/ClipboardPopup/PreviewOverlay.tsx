import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { ClipItem } from "../../types";
import { formatBytes, timeAgo } from "../../services/platform";

export function PreviewOverlay({ item, onClose }: { item: ClipItem; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="absolute inset-0 z-20 flex flex-col"
      style={{ background: "color-mix(in srgb, var(--surface) 96%, transparent)", borderRadius: "inherit" }}
    >
      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid var(--border)" }}>
        <div>
          <div className="text-sm font-semibold capitalize">{item.kind} preview</div>
          <div className="text-[11px]" style={{ color: "var(--muted)" }}>
            {timeAgo(item.createdAt)} · {formatBytes(item.bytes)}
            {item.width ? ` · ${item.width}×${item.height}` : ` · ${(item.text ?? "").length} chars`} · used {item.uses}×
          </div>
        </div>
        <button onClick={onClose} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-[var(--kbd-bg)]" style={{ color: "var(--muted)" }}><X size={16} /></button>
      </div>
      <div className="cz-scroll min-h-0 flex-1 overflow-auto p-4">
        {item.image ? (
          <img src={item.image} alt="" className="w-full rounded-xl" style={{ border: "1px solid var(--border)" }} />
        ) : (
          <pre className={`whitespace-pre-wrap break-words text-[13px] leading-relaxed ${item.kind === "code" ? "font-mono" : ""}`}>{item.text}</pre>
        )}
      </div>
    </motion.div>
  );
}
