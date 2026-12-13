import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS, type Settings } from "../types";

const KEY = "antiqueboard.settings.v1";

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(settings)), [settings]);
  const patch = (p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p }));
  const reset = () => setSettings(DEFAULT_SETTINGS);
  return { settings, patch, reset };
}
