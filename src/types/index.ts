export type Kind = "text" | "url" | "email" | "code" | "image" | "screenshot";
export type Category = "all" | "text" | "images" | "screenshots" | "pinned";

export interface ClipItem {
  id: string;
  kind: Kind;
  text?: string;
  image?: string;
  width?: number;
  height?: number;
  bytes: number;
  createdAt: number;
  pinned: boolean;
  uses: number;
}

export interface Settings {
  theme: "dark" | "light" | "system";
  width: number;
  height: number;
  opacity: number;
  radius: number;
  compact: boolean;
  animations: boolean;
  bankA: boolean;
  bankB: boolean;
}

export const LIMITS = { minW: 340, minH: 360, maxW: 900, maxH: 900 };

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  width: 440,
  height: 580,
  opacity: 0.92,
  radius: 18,
  compact: false,
  animations: true,
  bankA: true,
  bankB: true,
};
