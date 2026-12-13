import { useCallback, useEffect, useState } from "react";
import type { ClipItem } from "../types";
import { backend } from "../services/backend";

/** Clipboard history owned by the Rust engine; the UI only mirrors it. */
export function useBackendStore() {
  const [items, setItems] = useState<ClipItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const l = await backend.list();
      setItems(l.items);
      setActiveId(l.activeId);
    } catch (e) {
      console.error("list_items failed", e);
    }
  }, []);

  useEffect(() => {
    refresh();
    const subs = [backend.on("clipboard-changed", refresh), backend.on("popup-opened", refresh)];
    return () => { subs.forEach((p) => p.then((off) => off())); };
  }, [refresh]);

  const togglePin = useCallback(async (id: string) => { await backend.togglePin(id); refresh(); }, [refresh]);
  const remove = useCallback(async (id: string) => { await backend.remove(id); refresh(); }, [refresh]);
  const clear = useCallback(async () => { await backend.clear(); refresh(); }, [refresh]);

  return { items, activeId, togglePin, remove, clear, refresh };
}
