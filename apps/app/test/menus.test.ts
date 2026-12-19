import { describe, expect, it } from "vitest";
import { formatAccel, matchesAccel } from "../src/keys";
import { flattenCommands, forPlatform, MENUS, menusFor, mnemonicOf, stripMnemonic, type MenuEntry, type Platform } from "../src/menus";

const key = (k: string, code: string, mods: Partial<Record<"metaKey" | "ctrlKey" | "shiftKey" | "altKey", boolean>> = {}) => ({
  key: k,
  code,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
});

describe("menu bar", () => {
  it("has the eleven top-level menus from the brief, in order", () => {
    expect(MENUS.map((m) => stripMnemonic(m.label))).toEqual([
      "File", "Edit", "View", "Sequence", "Enzymes", "Features", "Primers", "Actions", "Tools", "Window", "Help",
    ]);
  });

  it("gives each top-level menu its own keyboard mnemonic", () => {
    const letters = MENUS.map((m) => mnemonicOf(m.label));
    expect(letters.every(Boolean)).toBe(true);
    expect(new Set(letters).size).toBe(letters.length);
  });

  for (const platform of ["mac", "other"] as Platform[]) {
    for (const native of [true, false]) {
      describe(`${platform}, ${native ? "desktop" : "browser"}`, () => {
        const cmds = flattenCommands(menusFor(platform, native)).map((c) => c.cmd);

        it("uses each command id once", () => {
          const ids = cmds.map((c) => c.id);
          expect(ids.length).toBe(new Set(ids).size);
        });

        it("uses each shortcut once", () => {
          const accels = cmds.flatMap((c) => (c.accel ? [formatAccel(c.accel, platform)] : []));
          expect(accels.length).toBe(new Set(accels).size);
        });

        it("keeps Settings and About reachable", () => {
          const ids = cmds.map((c) => c.id);
          expect(ids).toContain("app.settings");
          expect(ids).toContain("app.about");
        });
      });
    }
  }

  it("puts the application menu first only in the Mac desktop app", () => {
    expect(menusFor("mac", true)[0].id).toBe("app");
    expect(menusFor("mac", false)[0].id).toBe("file");
    expect(menusFor("other", true)[0].id).toBe("file");
  });

  it("drops platform-only items and tidies separators", () => {
    const items: MenuEntry[] = ["-", { id: "a", label: "A" }, "-", { id: "b", label: "B", only: "mac" }, "-", "-", { id: "c", label: "C" }, "-"];
    expect(forPlatform(items, "other")).toEqual([{ id: "a", label: "A" }, "-", { id: "c", label: "C" }]);
  });
});

describe("shortcuts", () => {
  it("maps CmdOrCtrl to Command on a Mac and Control elsewhere", () => {
    expect(matchesAccel(key("n", "KeyN", { metaKey: true }), "CmdOrCtrl+N", "mac")).toBe(true);
    expect(matchesAccel(key("n", "KeyN", { ctrlKey: true }), "CmdOrCtrl+N", "mac")).toBe(false);
    expect(matchesAccel(key("n", "KeyN", { ctrlKey: true }), "CmdOrCtrl+N", "other")).toBe(true);
  });

  it("requires the exact modifiers", () => {
    expect(matchesAccel(key("S", "KeyS", { ctrlKey: true, shiftKey: true }), "CmdOrCtrl+S", "other")).toBe(false);
    expect(matchesAccel(key("S", "KeyS", { ctrlKey: true, shiftKey: true }), "CmdOrCtrl+Shift+S", "other")).toBe(true);
  });

  it("reads the key code when Alt changes the character", () => {
    expect(matchesAccel(key("ß", "KeyS", { metaKey: true, altKey: true }), "CmdOrCtrl+Alt+S", "mac")).toBe(true);
  });

  it("handles digits, punctuation and Tab", () => {
    expect(matchesAccel(key("1", "Digit1", { ctrlKey: true }), "CmdOrCtrl+1", "other")).toBe(true);
    expect(matchesAccel(key("=", "Equal", { ctrlKey: true }), "CmdOrCtrl+=", "other")).toBe(true);
    expect(matchesAccel(key("-", "Minus", { ctrlKey: true }), "CmdOrCtrl+-", "other")).toBe(true);
    expect(matchesAccel(key("Tab", "Tab", { ctrlKey: true, shiftKey: true }), "Ctrl+Shift+Tab", "mac")).toBe(true);
  });

  it("writes shortcuts the way each platform does", () => {
    expect(formatAccel("CmdOrCtrl+Shift+S", "mac")).toBe("⇧⌘S");
    expect(formatAccel("CmdOrCtrl+Shift+S", "other")).toBe("Ctrl+Shift+S");
    expect(formatAccel("CmdOrCtrl+-", "other")).toBe("Ctrl+-");
    expect(formatAccel("Ctrl+Tab", "mac")).toBe("⌃⇥");
  });
});
