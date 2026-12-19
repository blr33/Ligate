import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { blankDocument, type SequenceDocument } from "@ligate/core";
import brand from "../../../brand.json";
import { CommandPalette } from "./components/CommandPalette";
import { Icon, type IconName } from "./components/Icons";
import { MenuBar } from "./components/MenuBar";
import { Canvas } from "./components/Canvas";
import { detectPlatform, formatAccel, matchesAccel } from "./keys";
import { flattenCommands, menusFor, VIEW_LABELS, VIEWS, type ViewId } from "./menus";
import { inDesktopApp, installNativeMenu, type NativeMenu } from "./nativeMenu";

type Theme = "system" | "light" | "dark";

interface OpenDoc {
  key: number;
  doc: SequenceDocument;
  view: ViewId;
}

const REPO = "https://github.com/blr33/ligate";
const native = inDesktopApp();
const platform = detectPlatform();
const menus = menusFor(platform, native);
const allCommands = flattenCommands(menus);

function loadTheme(): Theme {
  const t = localStorage.getItem("ligate.theme");
  return t === "light" || t === "dark" ? t : "system";
}

async function openLink(url: string) {
  if (native) {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener");
  }
}

export function App() {
  const [docs, setDocs] = useState<OpenDoc[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [sidebar, setSidebar] = useState(true);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [dialog, setDialog] = useState<"palette" | "about" | "settings" | null>(null);
  const counter = useRef(0);

  const current = docs.find((d) => d.key === active) ?? null;

  // Theme: stored choice, or follow the operating system.
  useEffect(() => {
    localStorage.setItem("ligate.theme", theme);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => (document.documentElement.dataset.theme = theme === "system" ? (media.matches ? "dark" : "light") : theme);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  // Window title follows the active file.
  useEffect(() => {
    const title = current ? `${current.doc.name} — ${brand.name}` : brand.name;
    document.title = title;
    if (native) void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => getCurrentWindow().setTitle(title));
  }, [current?.doc.name]);

  const newDoc = useCallback(() => {
    counter.current += 1;
    const key = counter.current;
    setDocs((d) => [...d, { key, doc: blankDocument(`Untitled ${key}`), view: "map" }]);
    setActive(key);
  }, []);

  const closeDoc = useCallback(
    (key: number) => {
      const i = docs.findIndex((d) => d.key === key);
      const rest = docs.filter((d) => d.key !== key);
      setDocs(rest);
      if (active === key) setActive(rest.length ? rest[Math.min(i, rest.length - 1)].key : null);
    },
    [docs, active],
  );

  const setView = useCallback((view: ViewId) => setDocs((ds) => ds.map((d) => (d.key === active ? { ...d, view } : d))), [active]);

  const cycleTab = useCallback(
    (step: number) => {
      const i = docs.findIndex((d) => d.key === active);
      setActive(docs[(i + step + docs.length) % docs.length].key);
    },
    [docs, active],
  );

  // Every command that can run right now. Anything not listed is greyed out.
  const handlers = useMemo(() => {
    const h: Record<string, () => void> = {
      "file.new": newDoc,
      "view.sidebar": () => setSidebar((s) => !s),
      "view.theme.system": () => setTheme("system"),
      "view.theme.light": () => setTheme("light"),
      "view.theme.dark": () => setTheme("dark"),
      "view.palette": () => setDialog("palette"),
      "app.settings": () => setDialog("settings"),
      "app.about": () => setDialog("about"),
      "help.docs": () => void openLink(`${REPO}#readme`),
      "help.releases": () => void openLink(`${REPO}/releases`),
      "help.issue": () => void openLink(`${REPO}/issues/new`),
    };
    if (current) {
      h["file.close"] = () => closeDoc(current.key);
      for (const v of VIEWS) h[`view.${v}`] = () => setView(v);
    }
    if (docs.length > 1) {
      h["win.nextTab"] = () => cycleTab(1);
      h["win.prevTab"] = () => cycleTab(-1);
    }
    if (!native) {
      // The desktop app uses the system's own Cut, Copy and Select All.
      h["edit.cut"] = () => document.execCommand("cut");
      h["edit.copy"] = () => document.execCommand("copy");
      h["edit.selectAll"] = () => document.execCommand("selectAll");
    }
    return h;
  }, [newDoc, current, docs.length, closeDoc, setView, cycleTab]);

  const enabled = useCallback((id: string) => id in handlers, [handlers]);
  const checked = useCallback((id: string) => id === `view.theme.${theme}`, [theme]);
  const run = useCallback((id: string) => handlers[id]?.(), [handlers]);

  // Desktop: the operating system's menu bar. Menu clicks go through a ref so the
  // menu is built once and always calls the latest handlers.
  const runRef = useRef(run);
  runRef.current = run;
  const [nativeMenu, setNativeMenu] = useState<NativeMenu | null>(null);
  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    installNativeMenu(menus, platform, (id) => runRef.current(id)).then((m) => !cancelled && setNativeMenu(m), console.error);
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => void nativeMenu?.sync(enabled, checked), [nativeMenu, enabled, checked]);

  // Browser: keyboard shortcuts. (In the desktop app the native menu handles them.)
  useEffect(() => {
    if (native) return;
    const onKey = (e: KeyboardEvent) => {
      for (const { cmd } of allCommands) {
        // Leave the browser's own clipboard and text shortcuts alone.
        if (cmd.native || !cmd.accel || !handlers[cmd.id]) continue;
        if (matchesAccel(e, cmd.accel, platform)) {
          e.preventDefault();
          handlers[cmd.id]();
          return;
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlers]);

  const tool = (id: string, icon: IconName, label: string) => {
    const cmd = allCommands.find((c) => c.cmd.id === id)?.cmd;
    const tip = cmd?.accel ? `${label} (${formatAccel(cmd.accel, platform)})` : label;
    return (
      <button className="tool" title={enabled(id) ? tip : `${label}: coming in a later version`} aria-label={label} disabled={!enabled(id)} onClick={() => run(id)}>
        <Icon name={icon} />
      </button>
    );
  };

  return (
    <div className="app">
      {!native && <MenuBar menus={menus} platform={platform} enabled={enabled} checked={checked} run={run} />}

      <div className="toolbar">
        {tool("file.new", "new", "New DNA file")}
        {tool("file.open", "open", "Open")}
        {tool("file.save", "save", "Save")}
        <span className="sep" />
        {tool("edit.undo", "undo", "Undo")}
        {tool("edit.redo", "redo", "Redo")}
        <span className="sep" />
        {tool("view.zoomIn", "zoomIn", "Zoom in")}
        {tool("view.zoomOut", "zoomOut", "Zoom out")}
        <span className="sep" />
        {tool("enz.choose", "enzymes", "Choose enzymes")}
        {tool("feat.add", "feature", "Add feature")}
        {tool("primer.add", "primer", "Add primer")}
        {tool("act.restriction", "clone", "Restriction cloning")}
        <span className="spacer" />
        <button className="search" onClick={() => setDialog("palette")}>
          <Icon name="search" /> Search commands <kbd>{formatAccel("CmdOrCtrl+K", platform)}</kbd>
        </button>
      </div>

      {docs.length > 0 && (
        <div className="file-tabs" role="tablist" aria-label="Open files">
          {docs.map((d) => (
            <div key={d.key} role="tab" aria-selected={d.key === active} className={"file-tab" + (d.key === active ? " on" : "")} onMouseDown={() => setActive(d.key)}>
              <span className="file-tab-name">{d.doc.name}</span>
              <button
                className="icon"
                aria-label={`Close ${d.doc.name}`}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => closeDoc(d.key)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="body">
        {sidebar && (
          <aside className="sidebar" aria-label="Project">
            <input className="filter" placeholder="Filter" disabled title="Projects arrive in a later version" />
            <h4>Open files</h4>
            <ul>
              {docs.map((d) => (
                <li key={d.key} className={d.key === active ? "on" : ""} onClick={() => setActive(d.key)}>
                  <span className="dot" /> {d.doc.name}
                </li>
              ))}
              {!docs.length && <li className="empty">No files open</li>}
            </ul>
          </aside>
        )}

        <main className="main">
          {current ? (
            <Canvas doc={current.doc} view={current.view} />
          ) : (
            <div className="start">
              <img src="./favicon.svg" alt="" width="88" height="88" />
              <h1>{brand.name}</h1>
              <p>{brand.tagline}</p>
              <div className="start-actions">
                <button className="primary" onClick={newDoc}>
                  New DNA File <kbd>{formatAccel("CmdOrCtrl+N", platform)}</kbd>
                </button>
                <button disabled title="Opening files arrives in the next version">
                  Open…
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      <div className="view-tabs" role="tablist" aria-label="Views">
        {VIEWS.map((v) => (
          <button key={v} role="tab" aria-selected={current?.view === v} className={current?.view === v ? "on" : ""} disabled={!current} onClick={() => setView(v)}>
            {VIEW_LABELS[v]}
          </button>
        ))}
        <span className="spacer" />
        {current && (
          <span className="status">
            {current.doc.bases.length.toLocaleString()} bp · {current.doc.topology}
          </span>
        )}
      </div>

      {dialog === "palette" && <CommandPalette commands={allCommands} platform={platform} enabled={enabled} run={run} onClose={() => setDialog(null)} />}
      {dialog === "about" && (
        <Modal title={`About ${brand.name}`} onClose={() => setDialog(null)}>
          <div className="about">
            <img src="./favicon.svg" alt="" width="72" height="72" />
            <p>
              <strong>{brand.name}</strong> 0.1.0
              <br />
              {brand.tagline}
            </p>
            <p className="muted">Free and open source under the MIT license.</p>
            <button className="link" onClick={() => void openLink(REPO)}>
              Source code on GitHub
            </button>
          </div>
        </Modal>
      )}
      {dialog === "settings" && (
        <Modal title="Settings" onClose={() => setDialog(null)}>
          <label className="field">
            Theme
            <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
              <option value="system">Match system</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </Modal>
      )}
    </div>
  );
}

function Modal(props: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [props.onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className="modal" role="dialog" aria-label={props.title}>
        <header>
          <h3>{props.title}</h3>
          <button className="icon" aria-label="Close" onClick={props.onClose}>
            ×
          </button>
        </header>
        {props.children}
      </div>
    </div>
  );
}

