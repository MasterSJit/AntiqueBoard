import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { ClipItem } from "../types";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export interface AppRef { id: number | null; bundle: string; name: string }
export interface Retention { maxItems: number; days: number; stored: number; pinned: number }
export interface Privacy { private: boolean; excluded: AppRef[]; recent: AppRef[]; sourceDetection: boolean }

interface Listing { items: ClipItem[]; activeId: string | null }

export const backend = {
  list: () => invoke<Listing>("list_items"),
  full: (id: string) => invoke<{ text: string | null; image: string | null }>("get_item_full", { id }),
  paste: (id: string) => invoke<void>("paste_item", { id }),
  togglePin: (id: string) => invoke<void>("toggle_pin", { id }),
  remove: (id: string) => invoke<void>("delete_item", { id }),
  clear: () => invoke<void>("clear_history"),
  hide: () => invoke<void>("hide_popup"),
  setSize: (width: number, height: number) => invoke<void>("set_popup_size", { width, height }),
  setPaused: (paused: boolean) => invoke<void>("set_paused", { paused }),
  setShortcut: (accelerator: string) => invoke<void>("set_global_shortcut", { accelerator }),
  getShortcut: () => invoke<string>("get_global_shortcut"),
  accessibility: () => invoke<boolean>("accessibility_status"),
  requestAccessibility: () => invoke<boolean>("request_accessibility"),
  getRetention: () => invoke<Retention>("get_retention"),
  setRetention: (maxItems: number, days: number) => invoke<Retention>("set_retention", { maxItems, days }),
  getPrivacy: () => invoke<Privacy>("get_privacy"),
  setPrivate: (on: boolean) => invoke<void>("set_private", { on }),
  addExclusion: (bundle: string, name: string) => invoke<void>("add_exclusion", { bundle, name }),
  removeExclusion: (id: number) => invoke<void>("remove_exclusion", { id }),
  on: (event: string, cb: () => void) => listen(event, cb),
};
