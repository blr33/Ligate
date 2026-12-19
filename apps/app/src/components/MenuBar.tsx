import { useEffect, useRef, useState } from "react";
import { formatAccel } from "../keys";
import { isSubmenu, stripMnemonic, type MenuDef, type MenuEntry, type Platform } from "../menus";

interface Props {
  menus: MenuDef[];
  platform: Platform;
  enabled: (id: string) => boolean;
  checked: (id: string) => boolean;
  run: (id: string) => void;
}

/** The menu bar drawn inside the window, used when the app runs in a browser. */
export function MenuBar({ menus, platform, enabled, checked, run }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !bar.current?.contains(e.target as Node) && setOpen(null);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const pick = (id: string) => {
    setOpen(null);
    run(id);
  };

  return (
    <div className="menubar" role="menubar" ref={bar}>
      {menus.map((m) => (
        <div key={m.id} className={"menu-top" + (open === m.id ? " open" : "")}>
          <button
            role="menuitem"
            aria-haspopup="true"
            aria-expanded={open === m.id}
            data-menu={m.id}
            onMouseDown={(e) => {
              e.preventDefault();
              setOpen(open === m.id ? null : m.id);
            }}
            onMouseEnter={() => open && setOpen(m.id)}
          >
            {stripMnemonic(m.label)}
          </button>
          {open === m.id && <MenuList items={m.items} platform={platform} enabled={enabled} checked={checked} pick={pick} />}
        </div>
      ))}
    </div>
  );
}

function MenuList(props: { items: MenuEntry[]; platform: Platform; enabled: (id: string) => boolean; checked: (id: string) => boolean; pick: (id: string) => void }) {
  const { items, platform, enabled, checked, pick } = props;
  return (
    <ul className="menu-list" role="menu">
      {items.map((e, i) => {
        if (e === "-") return <li key={i} className="menu-sep" role="separator" />;
        if (isSubmenu(e)) {
          return (
            <li key={i} className="menu-item has-sub" role="menuitem" aria-haspopup="true">
              <span className="menu-check" />
              <span className="menu-label">{stripMnemonic(e.label)}</span>
              <span className="menu-arrow">›</span>
              <MenuList {...props} items={e.items} />
            </li>
          );
        }
        const on = enabled(e.id);
        return (
          <li
            key={i}
            className={"menu-item" + (on ? "" : " disabled")}
            role={e.checkable ? "menuitemcheckbox" : "menuitem"}
            aria-checked={e.checkable ? checked(e.id) : undefined}
            aria-disabled={!on}
            data-command={e.id}
            onMouseDown={(ev) => {
              ev.preventDefault();
              if (on) pick(e.id);
            }}
          >
            <span className="menu-check">{e.checkable && checked(e.id) ? "✓" : ""}</span>
            <span className="menu-label">{stripMnemonic(e.label)}</span>
            {e.accel && <span className="menu-accel">{formatAccel(e.accel, platform)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
