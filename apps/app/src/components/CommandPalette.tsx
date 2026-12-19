import { useEffect, useMemo, useRef, useState } from "react";
import { formatAccel } from "../keys";
import { stripMnemonic, type CommandDef, type Platform } from "../menus";

interface Props {
  commands: { cmd: CommandDef; path: string[] }[];
  platform: Platform;
  enabled: (id: string) => boolean;
  run: (id: string) => void;
  onClose: () => void;
}

/** Ctrl/⌘+K, then type: every menu command, searchable by name or by menu. */
export function CommandPalette({ commands, platform, enabled, run, onClose }: Props) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const seen = new Set<string>();
    return commands
      .filter(({ cmd }) => !seen.has(cmd.id) && seen.add(cmd.id) && !cmd.native)
      .filter(({ cmd, path }) => words.every((w) => (cmd.label + " " + path.join(" ")).toLowerCase().includes(w)))
      // Commands that work now come first.
      .sort((a, b) => Number(enabled(b.cmd.id)) - Number(enabled(a.cmd.id)))
      .slice(0, 14);
  }, [q, commands, enabled]);

  const pick = (k: number) => {
    const c = list[k];
    if (!c || !enabled(c.cmd.id)) return;
    onClose();
    run(c.cmd.id);
  };

  return (
    <div className="modal-backdrop top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette-box" role="dialog" aria-label="Search commands">
        <input
          ref={input}
          placeholder="Search commands, e.g. “new”, “enzymes”, “dark”"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setI(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setI((v) => Math.min(list.length - 1, v + 1));
            else if (e.key === "ArrowUp") setI((v) => Math.max(0, v - 1));
            else if (e.key === "Enter") pick(i);
            else if (e.key === "Escape") onClose();
          }}
        />
        <ul>
          {list.map(({ cmd, path }, k) => (
            <li
              key={cmd.id}
              className={(k === i ? "on" : "") + (enabled(cmd.id) ? "" : " disabled")}
              onMouseEnter={() => setI(k)}
              onMouseDown={() => pick(k)}
            >
              <span>{stripMnemonic(cmd.label)}</span>
              <em>{enabled(cmd.id) ? path.join(" › ") : "Coming in a later version"}</em>
              {cmd.accel && <kbd>{formatAccel(cmd.accel, platform)}</kbd>}
            </li>
          ))}
          {!list.length && <li className="empty">Nothing matches.</li>}
        </ul>
      </div>
    </div>
  );
}
