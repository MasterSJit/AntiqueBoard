import { useCallback, useState } from "react";
import type { ClipItem, Kind } from "../types";
import { seedItems } from "../services/mockData";

export function useClipboardStore() {
  const [items, setItems] = useState<ClipItem[]>(seedItems);
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id ?? null);

  const copyNew = useCallback((text: string, kind: Kind = "text") => {
    const item: ClipItem = {
      id: crypto.randomUUID(), kind, text, bytes: new Blob([text]).size,
      createdAt: Date.now(), pinned: false, uses: 1,
    };
    setItems((p) => [item, ...p.filter((x) => x.text !== text || x.pinned)]);
    setActiveId(item.id); // a new external copy replaces the active selection
  }, []);

  const select = useCallback((item: ClipItem) => {
    setActiveId(item.id);
    setItems((p) => p.map((x) => (x.id === item.id ? { ...x, uses: x.uses + 1 } : x)));
  }, []);

  const togglePin = useCallback((id: string) => setItems((p) => p.map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x))), []);
  const remove = useCallback((id: string) => setItems((p) => p.filter((x) => x.id !== id)), []);
  const clear = useCallback(() => setItems((p) => p.filter((x) => x.pinned)), []);

  return { items, activeId, copyNew, select, togglePin, remove, clear };
}
