// Builds the operating system's own menu bar from MENUS when running inside the
// Tauri desktop shell. In a plain browser the in-window MenuBar is used instead.

import { CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu } from "@tauri-apps/api/menu";
import type { MenuItemOptions } from "@tauri-apps/api/menu";
import { isSubmenu, stripMnemonic, type MenuDef, type MenuEntry, type NativeRole, type Platform } from "./menus";

export const inDesktopApp = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const PREDEFINED: Record<NativeRole, "Cut" | "Copy" | "Paste" | "SelectAll" | "Minimize" | "Fullscreen" | "Hide" | "HideOthers" | "ShowAll" | "Services" | "Quit"> = {
  cut: "Cut",
  copy: "Copy",
  paste: "Paste",
  selectAll: "SelectAll",
  minimize: "Minimize",
  fullscreen: "Fullscreen",
  hide: "Hide",
  hideOthers: "HideOthers",
  showAll: "ShowAll",
  services: "Services",
  quit: "Quit",
};

export interface NativeMenu {
  /** Greys out or enables items to match the commands the app can run right now. */
  sync(enabled: (id: string) => boolean, checked: (id: string) => boolean): Promise<void>;
}

/**
 * Installs the native menu bar. Clicking an item calls `dispatch` with its id.
 * Cut, Copy, Paste and Select All are the system's own items, so they work in every
 * text field; the sequence views receive them as ordinary copy and paste events.
 */
export async function installNativeMenu(menus: MenuDef[], platform: Platform, dispatch: (id: string) => void): Promise<NativeMenu> {
  const items = new Map<string, (MenuItem | CheckMenuItem)[]>();
  const state = new Map<string, boolean>();
  const checks = new Map<string, CheckMenuItem>();

  const build = async (entry: MenuEntry): Promise<MenuItem | CheckMenuItem | PredefinedMenuItem | Submenu> => {
    if (entry === "-") return PredefinedMenuItem.new({ item: "Separator" });
    if (isSubmenu(entry)) {
      return Submenu.new({ text: entry.label, items: await Promise.all(entry.items.map(build)) });
    }
    if (entry.native) {
      return PredefinedMenuItem.new({ item: PREDEFINED[entry.native], text: stripMnemonic(entry.label) });
    }
    const opts: MenuItemOptions = {
      id: entry.id,
      text: entry.label,
      enabled: false,
      action: () => dispatch(entry.id),
    };
    if (entry.accel) opts.accelerator = entry.accel;
    let item: MenuItem | CheckMenuItem;
    if (entry.checkable) {
      const check = await CheckMenuItem.new({ ...opts, checked: false });
      checks.set(entry.id, check);
      item = check;
    } else {
      item = await MenuItem.new(opts);
    }
    items.set(entry.id, [...(items.get(entry.id) ?? []), item]);
    state.set(entry.id, false);
    return item;
  };

  const submenus = await Promise.all(
    menus.map(async (m) => Submenu.new({ text: m.label, items: await Promise.all(m.items.map(build)) })),
  );
  const bar = await Menu.new({ items: submenus });
  await bar.setAsAppMenu();
  if (platform === "mac") {
    // Lets macOS add its own window list and Help search to these menus.
    await submenus[menus.findIndex((m) => m.id === "window")]?.setAsWindowsMenuForNSApp();
    await submenus[menus.findIndex((m) => m.id === "help")]?.setAsHelpMenuForNSApp();
  }

  return {
    async sync(enabled, checked) {
      const changes: Promise<void>[] = [];
      for (const [id, list] of items) {
        const on = enabled(id);
        if (state.get(id) === on) continue;
        state.set(id, on);
        for (const item of list) changes.push(item.setEnabled(on));
      }
      for (const [id, item] of checks) {
        // The system ticks a check item when clicked, so always restore the app's state.
        const on = checked(id);
        changes.push(item.setChecked(on));
      }
      await Promise.all(changes);
    },
  };
}
