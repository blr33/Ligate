<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/ligate-logo-dark.svg">
    <img src="branding/ligate-logo.svg" alt="Ligate" width="320">
  </picture>
</p>

<p align="center"><strong>A free, open-source desktop app for plasmid and DNA sequence design.</strong></p>

Ligate is a molecular cloning workbench: draw plasmid maps, annotate features, find
restriction sites, design primers, and keep a record of how every construct was made.
It is organised the way bench scientists already expect, so there is little to relearn.

## Status

Version 0.1 is being built. The sequence core and the interface are in place; the
desktop installers are produced by CI and have not been published yet.

### Working now

- Circular and linear maps, drawn to scale, with features as arrows on non-overlapping
  rings and labels placed so they do not collide
- Sequence view with both strands, selectable by dragging, and each coding feature
  translated in its own reading frame
- Restriction sites from REBASE: 612 commercially available enzymes, with a
  unique-cutter filter and a searchable enzyme-set chooser
- Features and primers, with melting temperature and binding sites, including primers
  whose 5' end does not anneal
- Restriction cloning end to end, with the step recorded in a readable history
- FASTA and GenBank reading and writing
- The full menu bar, with commands that are not built yet greyed out, plus a command
  palette that searches all of them

### Not built yet

Undo, editing bases in place, Gibson and Golden Gate assembly, PCR, mutagenesis,
alignment, chromatograms, gel simulation, auto-annotation and batch operations. Each
has a menu entry already, so the shape of the application is visible from the start.

## Developing

```sh
npm install
npm run dev      # the interface in a browser
npm test         # unit tests for the sequence core
npm run e2e      # end-to-end tests
npm run tauri dev  # the desktop app (needs the Rust toolchain)
```

The sequence logic lives in `src/core` and has no interface dependencies, so it can be
tested on its own. Melting temperatures are checked against Biopython to two decimal
places; restriction cut geometry is checked on both strands and across a circular origin.

## Stack

TypeScript throughout. React with Vite and Tailwind for the interface, Tauri for the
desktop shell, Vitest for unit tests and Playwright for end-to-end tests.

## Relationship to other software

Ligate is an independent project. It is not affiliated with, endorsed by, or derived
from any commercial sequence-editing product. It contains none of their code, artwork,
help text, or bundled databases. Enzyme data comes from [REBASE](http://rebase.neb.com/),
by way of the table generated for [Biopython](https://biopython.org/).

## License

MIT. See [LICENSE](LICENSE).
