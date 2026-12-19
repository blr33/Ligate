// Keyboard accelerators in Tauri's format, e.g. "CmdOrCtrl+Shift+S".

import type { Platform } from "./menus";

interface Parsed {
  primary: boolean; // ⌘ on a Mac, Ctrl elsewhere
  ctrl: boolean; // the Control key itself, on every platform
  shift: boolean;
  alt: boolean;
  key: string; // lower case
}

export function parseAccel(accel: string): Parsed {
  const parts = accel.split("+");
  // "CmdOrCtrl+=" and "CmdOrCtrl+-" end in the key itself; "CmdOrCtrl++" would too.
  let key = parts.pop() ?? "";
  if (key === "" && parts[parts.length - 1] === "") {
    parts.pop();
    key = "+";
  }
  const mods = new Set(parts.map((p) => p.toLowerCase()));
  return {
    primary: mods.has("cmdorctrl") || mods.has("commandorcontrol"),
    ctrl: mods.has("ctrl") || mods.has("control"),
    shift: mods.has("shift"),
    alt: mods.has("alt") || mods.has("option"),
    key: key.toLowerCase(),
  };
}

const KEY_ALIASES: Record<string, string> = { "+": "=", plus: "=" };

/** Whether a key press matches an accelerator on the given platform. */
export function matchesAccel(e: Pick<KeyboardEvent, "key" | "code" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">, accel: string, platform: Platform): boolean {
  const a = parseAccel(accel);
  const wantMeta = platform === "mac" && a.primary;
  const wantCtrl = a.ctrl || (platform !== "mac" && a.primary);
  if (e.metaKey !== wantMeta || e.ctrlKey !== wantCtrl || e.altKey !== a.alt || e.shiftKey !== a.shift) return false;
  // With Alt or Shift held, e.key can be a different character, so fall back to e.code.
  const fromCode = e.code.startsWith("Key") ? e.code.slice(3).toLowerCase() : e.code.startsWith("Digit") ? e.code.slice(5) : undefined;
  const pressed = e.key.toLowerCase();
  const want = KEY_ALIASES[a.key] ?? a.key;
  return pressed === want || fromCode === want || (KEY_ALIASES[pressed] ?? pressed) === want;
}

const MAC_SYMBOLS = { ctrl: "⌃", alt: "⌥", shift: "⇧", primary: "⌘" };

/** How a shortcut is written in menus: "⇧⌘S" on a Mac, "Ctrl+Shift+S" elsewhere. */
export function formatAccel(accel: string, platform: Platform): string {
  const a = parseAccel(accel);
  const key = a.key === "tab" ? "Tab" : a.key.length === 1 ? a.key.toUpperCase() : a.key[0].toUpperCase() + a.key.slice(1);
  if (platform === "mac") {
    return (a.ctrl ? MAC_SYMBOLS.ctrl : "") + (a.alt ? MAC_SYMBOLS.alt : "") + (a.shift ? MAC_SYMBOLS.shift : "") + (a.primary ? MAC_SYMBOLS.primary : "") + (key === "Tab" ? "⇥" : key);
  }
  return [a.ctrl || a.primary ? "Ctrl" : "", a.alt ? "Alt" : "", a.shift ? "Shift" : "", key].filter(Boolean).join("+");
}

export function detectPlatform(): Platform {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const p = (nav as { userAgentData?: { platform?: string } } | undefined)?.userAgentData?.platform ?? nav?.platform ?? "";
  return /mac/i.test(p) ? "mac" : "other";
}
