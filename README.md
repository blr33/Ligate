<p align="center">
  <img src="branding/ligate-logo.svg" alt="Ligate" width="320">
</p>

<p align="center"><strong>A free, open-source desktop app for plasmid and DNA sequence design.</strong></p>

Ligate is a molecular cloning workbench: draw plasmid maps, annotate features, find
restriction sites, design primers, and keep a record of how every construct was made.
It is organised the way bench scientists already expect, so there is little to relearn.

## Status

Early. The desktop app runs, with the complete menu bar: eleven menus (File, Edit, View,
Sequence, Enzymes, Features, Primers, Actions, Tools, Window, Help), keyboard shortcuts,
and a searchable command palette (Ctrl+K, or ⌘K on a Mac). Commands that are not built
yet are greyed out, so the shape of the app is visible from the start. Sequence reading
and maps with enzyme sites come next.

## What version 0.1 will do

- Read and write FASTA and GenBank files; read SnapGene `.dna` files
- Circular and linear maps drawn to scale, with features as arrows and non-colliding labels
- Sequence view with all reading frames translated, selection synced to the map
- Restriction site display from REBASE, filtered by unique cutters or by supplier
- Feature editing by hand, plus auto-annotation against an open feature set
- Primer entry with melting temperature and binding-site checking
- Restriction cloning end to end, recorded in a readable history
- Command palette, light and dark themes, macOS and Windows installers

Later milestones: Gibson and Golden Gate assembly, alignment and chromatograms,
gel simulation, batch operations.

## Stack

TypeScript throughout. React with Vite and Tailwind for the interface, Tauri for the
desktop shell, Vitest for unit tests and Playwright for end-to-end tests. The sequence
logic lives in its own package with no interface dependencies.

## Development

```sh
npm install
npm run dev        # the app in a browser, with an in-window menu bar
npm run desktop    # the desktop app (needs Rust and the Tauri prerequisites)
npm run typecheck && npm test
npm run build && node e2e/smoke.mjs "$(which google-chrome)" /tmp/shots
```

Layout: `packages/core` holds the sequence logic, with no interface code.
`apps/app` is the React interface. `apps/desktop` is the Tauri shell.
The whole menu bar is defined once, in `apps/app/src/menus.ts`; the native menu, the
in-window menu, shortcuts and the command palette are all built from it. A command
becomes active when the app registers a handler for its id in `App.tsx`.

## Relationship to other software

Ligate is an independent project. It is not affiliated with, endorsed by, or derived
from any commercial sequence-editing product. It contains none of their code, artwork,
help text, or bundled databases. Enzyme data comes from [REBASE](http://rebase.neb.com/)
and feature annotations from open data sets.

## License

MIT. See [LICENSE](LICENSE).
