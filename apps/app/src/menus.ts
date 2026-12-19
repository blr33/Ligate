// The whole menu bar, written once. The native menu (Tauri), the in-window menu bar
// (browser builds), keyboard shortcuts and the command palette are all built from it.
//
// A command is enabled only when the app registers a handler for its id, so commands
// that are not built yet appear greyed out and the full shape of the app is visible.
//
// Accelerators use Tauri's format ("CmdOrCtrl+Shift+S"). A "&" before a letter in a
// menu label is the Windows and Linux keyboard mnemonic; macOS ignores it.

/** Standard items the operating system provides in the native menu. */
export type NativeRole =
  | "cut" | "copy" | "paste" | "selectAll"
  | "minimize" | "fullscreen" | "hide" | "hideOthers" | "showAll" | "services" | "quit";

export interface CommandDef {
  id: string;
  label: string;
  accel?: string;
  /** In the desktop app, the operating system handles this item itself. */
  native?: NativeRole;
  /** Shown only on this platform. */
  only?: "mac" | "other";
  /** Shown with a check mark when the app reports it as on. */
  checkable?: boolean;
}

export interface SubmenuDef {
  label: string;
  items: MenuEntry[];
  only?: "mac" | "other";
}

export type MenuEntry = CommandDef | SubmenuDef | "-";

export interface MenuDef {
  id: string;
  label: string;
  items: MenuEntry[];
}

export const isSubmenu = (e: MenuEntry): e is SubmenuDef => typeof e === "object" && "items" in e;
export const isCommand = (e: MenuEntry): e is CommandDef => typeof e === "object" && "id" in e;

export const VIEWS = ["map", "sequence", "enzymes", "features", "primers", "history"] as const;
export type ViewId = (typeof VIEWS)[number];
export const VIEW_LABELS: Record<ViewId, string> = {
  map: "Map",
  sequence: "Sequence",
  enzymes: "Enzymes",
  features: "Features",
  primers: "Primers",
  history: "History",
};

export const MENUS: MenuDef[] = [
  {
    id: "file",
    label: "&File",
    items: [
      { id: "file.new", label: "New DNA File", accel: "CmdOrCtrl+N" },
      { id: "file.open", label: "Open…", accel: "CmdOrCtrl+O" },
      { label: "Open Recent", items: [{ id: "file.recent.none", label: "No Recent Files" }] },
      {
        label: "Import",
        items: [
          { id: "file.import.genbank", label: "GenBank File…" },
          { id: "file.import.fasta", label: "FASTA File…" },
          { id: "file.import.snapgene", label: "SnapGene .dna File (read-only)…" },
          "-",
          { id: "file.import.paste", label: "Sequence from Clipboard" },
        ],
      },
      "-",
      { id: "file.close", label: "Close Tab", accel: "CmdOrCtrl+W" },
      { id: "file.save", label: "Save", accel: "CmdOrCtrl+S" },
      { id: "file.saveAs", label: "Save As…", accel: "CmdOrCtrl+Shift+S" },
      {
        label: "Export",
        items: [
          { id: "file.export.genbank", label: "GenBank File…" },
          { id: "file.export.fasta", label: "FASTA File…" },
          "-",
          { id: "file.export.svg", label: "Map as SVG…" },
          { id: "file.export.png", label: "Map as PNG…" },
          { id: "file.export.pdf", label: "Map as PDF…" },
        ],
      },
      "-",
      { id: "file.print", label: "Print…", accel: "CmdOrCtrl+P" },
      { id: "file.quit", label: "E&xit", native: "quit", only: "other" },
    ],
  },
  {
    id: "edit",
    label: "&Edit",
    items: [
      { id: "edit.undo", label: "Undo", accel: "CmdOrCtrl+Z" },
      { id: "edit.redo", label: "Redo", accel: "CmdOrCtrl+Shift+Z" },
      "-",
      { id: "edit.cut", label: "Cut", accel: "CmdOrCtrl+X", native: "cut" },
      { id: "edit.copy", label: "Copy", accel: "CmdOrCtrl+C", native: "copy" },
      { id: "edit.paste", label: "Paste", accel: "CmdOrCtrl+V", native: "paste" },
      {
        label: "Copy Special",
        items: [
          { id: "edit.copy.top", label: "Top Strand" },
          { id: "edit.copy.bottom", label: "Bottom Strand (3′ to 5′)" },
          { id: "edit.copy.revcomp", label: "Reverse Complement" },
          { id: "edit.copy.rna", label: "As RNA" },
          { id: "edit.copy.protein", label: "Translation" },
          "-",
          { id: "edit.copy.fasta", label: "As FASTA" },
          { id: "edit.copy.image", label: "Map as Image" },
        ],
      },
      "-",
      { id: "edit.selectAll", label: "Select All", accel: "CmdOrCtrl+A", native: "selectAll" },
      { id: "edit.selectRange", label: "Select Range…", accel: "CmdOrCtrl+Shift+A" },
      "-",
      { id: "edit.find", label: "Find…", accel: "CmdOrCtrl+F" },
      { id: "edit.findNext", label: "Find Next", accel: "CmdOrCtrl+G" },
      { id: "edit.goTo", label: "Go to Position…", accel: "CmdOrCtrl+L" },
      { id: "app.settings", label: "Settings…", accel: "CmdOrCtrl+,", only: "other" },
    ],
  },
  {
    id: "view",
    label: "&View",
    items: [
      { id: "view.map", label: "Map", accel: "CmdOrCtrl+1" },
      { id: "view.sequence", label: "Sequence", accel: "CmdOrCtrl+2" },
      { id: "view.enzymes", label: "Enzymes", accel: "CmdOrCtrl+3" },
      { id: "view.features", label: "Features", accel: "CmdOrCtrl+4" },
      { id: "view.primers", label: "Primers", accel: "CmdOrCtrl+5" },
      { id: "view.history", label: "History", accel: "CmdOrCtrl+6" },
      "-",
      { id: "view.zoomIn", label: "Zoom In", accel: "CmdOrCtrl+=" },
      { id: "view.zoomOut", label: "Zoom Out", accel: "CmdOrCtrl+-" },
      { id: "view.zoomFit", label: "Fit to Window", accel: "CmdOrCtrl+0" },
      "-",
      {
        label: "Show on Map",
        items: [
          { id: "view.show.enzymes", label: "Enzyme Sites" },
          { id: "view.show.features", label: "Features" },
          { id: "view.show.primers", label: "Primers" },
          { id: "view.show.orfs", label: "Open Reading Frames" },
        ],
      },
      { id: "view.translations", label: "Show Translations" },
      "-",
      { id: "view.sidebar", label: "Toggle Sidebar", accel: "CmdOrCtrl+Alt+S" },
      {
        label: "Theme",
        items: [
          { id: "view.theme.system", checkable: true, label: "Match System" },
          { id: "view.theme.light", checkable: true, label: "Light" },
          { id: "view.theme.dark", checkable: true, label: "Dark" },
        ],
      },
      { id: "view.palette", label: "Command Palette…", accel: "CmdOrCtrl+K" },
      { id: "view.fullscreen", label: "Enter Full Screen", native: "fullscreen", only: "mac" },
    ],
  },
  {
    id: "sequence",
    label: "&Sequence",
    items: [
      { id: "seq.revcomp", label: "Reverse Complement Entire Sequence" },
      { id: "seq.setOrigin", label: "Set Origin…" },
      {
        label: "Topology",
        items: [
          { id: "seq.circular", label: "Circular" },
          { id: "seq.linear", label: "Linear" },
        ],
      },
      "-",
      { id: "seq.insert", label: "Insert Bases…" },
      { id: "seq.delete", label: "Delete Selection" },
      { id: "seq.replace", label: "Replace Selection…" },
      "-",
      { id: "seq.translate", label: "Translate Selection" },
      { id: "seq.rename", label: "Rename…" },
      { id: "seq.properties", label: "Properties…", accel: "CmdOrCtrl+I" },
    ],
  },
  {
    id: "enzymes",
    label: "E&nzymes",
    items: [
      { id: "enz.choose", label: "Choose Enzymes…", accel: "CmdOrCtrl+E" },
      {
        label: "Show",
        items: [
          { id: "enz.set.unique", label: "Unique Cutters" },
          { id: "enz.set.uniqueDual", label: "Unique and Dual Cutters" },
          { id: "enz.set.commercial", label: "Commercially Available" },
          { id: "enz.set.custom", label: "Saved Enzyme List…" },
        ],
      },
      { id: "enz.supplier", label: "Filter by Supplier…" },
      "-",
      { id: "enz.find", label: "Find Sites for Enzyme…" },
      { id: "enz.nonCutters", label: "List Enzymes That Do Not Cut" },
      "-",
      { id: "enz.lists", label: "Manage Enzyme Lists…" },
    ],
  },
  {
    id: "features",
    label: "Fea&tures",
    items: [
      { id: "feat.add", label: "Add Feature…", accel: "CmdOrCtrl+Shift+E" },
      { id: "feat.edit", label: "Edit Feature…" },
      { id: "feat.delete", label: "Delete Feature" },
      "-",
      { id: "feat.annotate", label: "Detect Common Features…" },
      { id: "feat.import", label: "Import Feature Set…" },
      { id: "feat.manage", label: "Manage Feature Sets…" },
      "-",
      { id: "feat.list", label: "Show Feature List" },
    ],
  },
  {
    id: "primers",
    label: "&Primers",
    items: [
      { id: "primer.add", label: "Add Primer…", accel: "CmdOrCtrl+Shift+P" },
      { id: "primer.design", label: "Design Primers for Selection…" },
      { id: "primer.delete", label: "Delete Primer" },
      "-",
      { id: "primer.binding", label: "Find Binding Sites…" },
      { id: "primer.tm", label: "Melting Temperature Settings…" },
      "-",
      { id: "primer.order", label: "Export Primer Order List…" },
    ],
  },
  {
    id: "actions",
    label: "&Actions",
    items: [
      { id: "act.restriction", label: "Restriction Cloning…" },
      { id: "act.insertFragment", label: "Insert Fragment…" },
      "-",
      { id: "act.gibson", label: "Gibson Assembly…" },
      { id: "act.goldenGate", label: "Golden Gate Assembly…" },
      { id: "act.infusion", label: "In-Fusion Cloning…" },
      { id: "act.recombination", label: "Recombination Cloning…" },
      "-",
      { id: "act.pcr", label: "PCR…" },
      { id: "act.mutagenesis", label: "Site-Directed Mutagenesis…" },
      "-",
      { id: "act.gel", label: "Simulate Agarose Gel…" },
    ],
  },
  {
    id: "tools",
    label: "T&ools",
    items: [
      { id: "tool.align", label: "Align Sequences…" },
      { id: "tool.alignRef", label: "Align to Reference…" },
      { id: "tool.chromatogram", label: "Import Chromatogram…" },
      "-",
      { id: "tool.orfs", label: "Find Open Reading Frames…" },
      { id: "tool.codonUsage", label: "Codon Usage…" },
      { id: "tool.codonOptimize", label: "Codon Optimization…" },
      { id: "tool.stats", label: "Sequence Statistics…" },
      "-",
      { id: "tool.batch", label: "Batch Operations…" },
    ],
  },
  {
    id: "window",
    label: "&Window",
    items: [
      { id: "win.minimize", label: "Minimize", accel: "CmdOrCtrl+M", native: "minimize" },
      "-",
      { id: "win.nextTab", label: "Next Tab", accel: "Ctrl+Tab" },
      { id: "win.prevTab", label: "Previous Tab", accel: "Ctrl+Shift+Tab" },
    ],
  },
  {
    id: "help",
    label: "&Help",
    items: [
      { id: "help.docs", label: "Ligate Help" },
      { id: "help.releases", label: "Release Notes" },
      { id: "help.issue", label: "Report a Problem…" },
      { id: "app.about", label: "About Ligate", only: "other" },
    ],
  },
];

/** The macOS application menu, placed before File in the desktop app on a Mac. */
export const MAC_APP_MENU: MenuDef = {
  id: "app",
  label: "Ligate",
  items: [
    { id: "app.about", label: "About Ligate" },
    "-",
    { id: "app.settings", label: "Settings…", accel: "CmdOrCtrl+," },
    "-",
    { id: "app.services", label: "Services", native: "services" },
    "-",
    { id: "app.hide", label: "Hide Ligate", accel: "CmdOrCtrl+H", native: "hide" },
    { id: "app.hideOthers", label: "Hide Others", accel: "CmdOrCtrl+Alt+H", native: "hideOthers" },
    { id: "app.showAll", label: "Show All", native: "showAll" },
    "-",
    { id: "app.quit", label: "Quit Ligate", accel: "CmdOrCtrl+Q", native: "quit" },
  ],
};

export type Platform = "mac" | "other";

/** Drops entries meant for the other platform, and separators left doubled or dangling. */
export function forPlatform(items: MenuEntry[], platform: Platform): MenuEntry[] {
  const kept: MenuEntry[] = [];
  for (const e of items) {
    if (e === "-") {
      if (kept.length && kept[kept.length - 1] !== "-") kept.push(e);
    } else if (!e.only || e.only === platform) {
      kept.push(isSubmenu(e) ? { ...e, items: forPlatform(e.items, platform) } : e);
    }
  }
  while (kept[kept.length - 1] === "-") kept.pop();
  return kept;
}

/**
 * The menus to show. The Mac desktop app gets the macOS layout, with the application
 * menu first. Everything else, including a browser on a Mac, gets the Windows layout,
 * which keeps Settings and About inside the menu bar.
 */
export function menusFor(platform: Platform, desktop: boolean): MenuDef[] {
  const mac = platform === "mac" && desktop;
  const all = mac ? [MAC_APP_MENU, ...MENUS] : MENUS;
  return all.map((m) => ({ ...m, items: forPlatform(m.items, mac ? "mac" : "other") }));
}

/** Every command in a set of menus, with the path of menus that leads to it. */
export function flattenCommands(menus: MenuDef[]): { cmd: CommandDef; path: string[] }[] {
  const out: { cmd: CommandDef; path: string[] }[] = [];
  const walk = (items: MenuEntry[], path: string[]) => {
    for (const e of items) {
      if (isSubmenu(e)) walk(e.items, [...path, stripMnemonic(e.label)]);
      else if (isCommand(e)) out.push({ cmd: e, path });
    }
  };
  for (const m of menus) walk(m.items, [stripMnemonic(m.label)]);
  return out;
}

export const stripMnemonic = (label: string) => label.replace(/&(.)/g, "$1");

/** The letter after "&" in a label, if any. */
export const mnemonicOf = (label: string) => /&(.)/.exec(label)?.[1].toLowerCase();
