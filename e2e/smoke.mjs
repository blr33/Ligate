// End-to-end smoke test: drives the built app in Chrome and saves screenshots.
// Usage: npm run build && node e2e/smoke.mjs <chrome-path> <out-dir>
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const chromePath = process.argv[2] ?? "/usr/bin/google-chrome";
const out = process.argv[3] ?? "/tmp/ligate-shots";
mkdirSync(out, { recursive: true });
const server = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], { cwd: "apps/app", stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: chromePath, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const check = (cond, msg) => {
  if (!cond) throw new Error("FAILED: " + msg);
  console.log("ok  " + msg);
};
try {
  await page.goto("http://localhost:4173/");
  await page.waitForSelector(".start");
  await page.screenshot({ path: `${out}/1-start.png` });
  const tops = await page.$$eval(".menubar .menu-top > button", (els) => els.map((e) => e.textContent));
  check(tops.join(",") === "File,Edit,View,Sequence,Enzymes,Features,Primers,Actions,Tools,Window,Help", "menu bar shows all eleven menus");

  // Open the File menu: New is enabled, Open is greyed out for now.
  await page.click('[data-menu="file"]');
  check(!(await page.locator('[data-command="file.new"]').getAttribute("class")).includes("disabled"), "File › New DNA File is enabled");
  check((await page.locator('[data-command="file.open"]').getAttribute("class")).includes("disabled"), "File › Open is greyed out until file reading is built");
  await page.hover(".menu-item.has-sub:has-text('Import')");
  await page.screenshot({ path: `${out}/2-file-menu.png` });
  await page.click('[data-command="file.new"]');
  await page.waitForSelector(".map-svg");
  check((await page.locator(".file-tab").count()) === 1, "New DNA File opens a tab with an empty circular map");

  // Keyboard shortcut makes a second file; View menu shortcut switches the canvas.
  await page.keyboard.press("Control+n");
  check((await page.locator(".file-tab").count()) === 2, "Ctrl+N opens a second tab");
  await page.keyboard.press("Control+2");
  check((await page.locator('.placeholder[data-view="sequence"]').count()) === 1, "Ctrl+2 switches to the Sequence view");
  await page.keyboard.press("Control+Shift+Tab");
  check((await page.locator(".file-tab.on").textContent()).includes("Untitled 1"), "Ctrl+Shift+Tab goes to the previous tab");
  check((await page.locator(".map-svg").count()) === 1, "each tab keeps its own view");

  // Disabled menu items do nothing when clicked.
  await page.click('[data-menu="actions"]');
  await page.click('[data-command="act.restriction"]', { force: true });
  check((await page.locator(".menu-list").count()) === 1, "clicking a greyed-out command leaves the menu open and does nothing");
  await page.keyboard.press("Escape");
  check((await page.locator(".menu-list").count()) === 0, "Escape closes the menu");

  // Command palette, then dark theme from it.
  await page.keyboard.press("Control+k");
  await page.fill(".palette-box input", "dark");
  await page.screenshot({ path: `${out}/3-palette.png` });
  await page.keyboard.press("Enter");
  check((await page.getAttribute("html", "data-theme")) === "dark", "the palette switches to the dark theme");
  await page.click('[data-menu="view"]');
  await page.hover(".menu-item.has-sub:has-text('Theme')");
  check((await page.locator(".menu-item[aria-checked=true]").textContent()).includes("Dark"), "the Theme menu ticks Dark");
  await page.screenshot({ path: `${out}/4-dark-view-menu.png` });
  await page.keyboard.press("Escape");

  // Close both tabs: back to the start screen.
  await page.keyboard.press("Control+w");
  await page.keyboard.press("Control+w");
  check((await page.locator(".start").count()) === 1, "Ctrl+W closes tabs and returns to the start screen");

  await page.click('[data-menu="help"]');
  await page.click('[data-command="app.about"]');
  check((await page.locator('.modal[aria-label="About Ligate"]').count()) === 1, "Help › About Ligate opens the about box");
  await page.screenshot({ path: `${out}/5-about.png` });

  check(errors.length === 0, "no console errors" + (errors.length ? ": " + errors.join("; ") : ""));
} finally {
  await browser.close();
  server.kill();
}
