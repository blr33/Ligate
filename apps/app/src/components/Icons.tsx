// Ligate's own toolbar icons: 16-pixel line drawings on a 24-unit grid.

const PATHS: Record<string, string> = {
  new: "M6 3h8l4 4v14H6z M14 3v4h4 M12 11v6 M9 14h6",
  open: "M3 7h6l2 2h10v10H3z",
  save: "M5 4h11l3 3v13H5z M8 4v5h7V4 M8 20v-6h8v6",
  undo: "M9 14L4 9l5-5 M4 9h11a5 5 0 0 1 0 10h-4",
  redo: "M15 14l5-5-5-5 M20 9H9a5 5 0 0 0 0 10h4",
  zoomIn: "M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13z M15.5 15.5L20 20 M10.5 8v5 M8 10.5h5",
  zoomOut: "M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13z M15.5 15.5L20 20 M8 10.5h5",
  enzymes: "M12 3v18 M6 8l6 4 6-4 M6 16l6-4 6 4",
  feature: "M3 9h12l4 3-4 3H3z",
  primer: "M3 15h14 M13 11l4 4-4 4",
  clone: "M3 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0z M13 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0z",
  search: "M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13z M15.5 15.5L20 20",
  sidebar: "M3 5h18v14H3z M9 5v14",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export type IconName = keyof typeof PATHS;
