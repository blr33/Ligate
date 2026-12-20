<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/ligate-logo-dark.svg">
    <img src="branding/ligate-logo.svg" alt="Ligate" width="300">
  </picture>

  <p><strong>A free, open-source desktop app for plasmid and DNA sequence design.</strong><br/>
  Draw maps, design primers, plan cloning and check sequencing results, all on your own computer.</p>

  <p>
    <a href="https://github.com/blr33/Ligate/releases/latest/download/Ligate-macOS.dmg"><img src="assets/btn-download-mac.svg" alt="Download Ligate for Mac" height="46"></a>&nbsp;
    <a href="https://github.com/blr33/Ligate/releases/latest/download/Ligate-Windows-Setup.exe"><img src="assets/btn-download-windows.svg" alt="Download Ligate for Windows" height="46"></a>
  </p>

  <p>
    <a href="https://github.com/blr33/Ligate/releases/latest"><img src="https://img.shields.io/github/v/release/blr33/Ligate?include_prereleases&label=latest%20build&color=16213E" alt="Latest build"></a>
    <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows-22C3A6" alt="macOS and Windows">
    <img src="https://img.shields.io/badge/license-MIT-FFB627" alt="MIT license">
    <img src="https://img.shields.io/badge/files-SnapGene%20%7C%20GenBank%20%7C%20FASTA%20%7C%20.ab1-FF6B57" alt="SnapGene, GenBank, FASTA and .ab1 files">
  </p>

  <a href="https://github.com/blr33/Ligate/releases">All releases</a>
</div>

---

<table>
  <tr>
    <td width="50%" align="center">
      <img src="assets/screenshots/map.png" alt="Circular plasmid map with features and restriction sites" width="100%"><br/>
      <sub><strong>Plasmid map</strong>: features drawn to scale, restriction sites labelled with their positions</sub>
    </td>
    <td width="50%" align="center">
      <img src="assets/screenshots/sequence.png" alt="Sequence map" width="100%"><br/>
      <sub><strong>Sequence map</strong>: both strands, amino acids and feature bars, full window width</sub>
    </td>
  </tr>
</table>

## What it does

| | |
| :--- | :--- |
| **Maps and sequence** | Circular and linear maps drawn to scale. A full-width sequence view with both strands, each coding feature translated, and all six reading frames on demand. |
| **Annotation** | Automatic detection of common parts (promoters, resistance genes, origins, tags). An open reading frame (ORF) finder. Feature bars and directional primer outlines aligned with the bases. |
| **Restriction enzymes** | 612 commercially available enzymes from REBASE, with a unique-cutter filter and searchable enzyme sets. Restriction cloning end to end. |
| **Primers** | A primer design wizard with melting temperature, binding sites, 5' tails and mismatches drawn on the sequence. One primer library shared by every file; paste primers straight from a spreadsheet. |
| **Assembly** | Gibson and Golden Gate planning, with plain explanations when an assembly will not work. |
| **Sequencing results** | Drop in Sanger `.ab1` files to see the trace and align reads to your plasmid. Several reads are kept together as a named, dated alignment, with every disagreement in red. |
| **More tools** | Codon optimisation, CRISPR guide design, a simulated agarose gel. |
| **Everyday work** | Undo for every change, search across all files by pasted bases as well as by name, folders that record where each construct came from, notebook entries, and a command palette. |

Your files stay on your computer. Ligate opens SnapGene files (`.dna`, `.prot`), GenBank and ApE, FASTA, EMBL, GFF3, Serial Cloner (`.xdna`), plain sequence text, and zip archives of any of these, such as a Benchling export. It saves GenBank and FASTA, so you can move sequences in and out of other tools.

## Installing

| Computer | Download | First time you open it |
| :--- | :--- | :--- |
| **Mac** (Apple Silicon and Intel) | [**Ligate-macOS.dmg**](https://github.com/blr33/Ligate/releases/latest/download/Ligate-macOS.dmg) | Open the disk image and drag Ligate to Applications. Because the app is not yet signed by Apple, right-click Ligate and choose **Open** the first time, or go to **System Settings → Privacy & Security → Open Anyway**. |
| **Windows** 10 and 11 | [**Ligate-Windows-Setup.exe**](https://github.com/blr33/Ligate/releases/latest/download/Ligate-Windows-Setup.exe) | Run the installer. If Windows SmartScreen warns you, choose **More info → Run anyway**. |

Every release includes a `SHA256SUMS.txt` file, so you can confirm a download is intact with `shasum -a 256 -c SHA256SUMS.txt`.

## For developers

```sh
npm install
npm run dev         # the interface in a browser
npm test            # unit tests for the sequence core
npm run e2e         # end-to-end tests
npm run tauri dev   # the desktop app (needs the Rust toolchain)
```

The sequence logic lives in `src/core` and has no interface dependencies, so it can be tested on its own. Melting temperatures are checked against Biopython to two decimal places, and restriction cut positions are checked on both strands and across the origin of a circular plasmid.

Built with TypeScript, React, Vite and Tailwind for the interface, and Tauri for the desktop app. Each change merged to `main` builds fresh Mac and Windows installers and publishes them as the latest release.

## Relationship to other software

Ligate is an independent project. It is not affiliated with, endorsed by, or derived from any commercial sequence-editing product, and contains none of their code, artwork, help text or bundled databases. Enzyme data comes from [REBASE](http://rebase.neb.com/), by way of the table generated for [Biopython](https://biopython.org/). The SnapGene, Serial Cloner and GFF3 readers are adapted from the open-source [pStash](https://github.com/jameshyojaelee/pStash) project (MIT licence); see [NOTICE.md](NOTICE.md). Ligate is research software and is not intended for clinical use.

## License

MIT. See [LICENSE](LICENSE).

### Project storage

Choose **File Explorer → Set path** and select a dedicated empty directory. Browsers display the directory name. The desktop picker can show its full path. **Create new → Project** creates a named top-level folder with a briefcase icon. Right-click a project to add subfolders or choose where new files go. Right-click a file to rename, duplicate, move, copy, download or open version history. See the [portable file format](FILE_FORMAT.md) for examples and compatibility rules.

Ligate creates real subfolders, one editable `.ligate` file per sequence or protein, one `.ligatenote` per notebook entry, and a `Ligate.project.json` index containing the project structure, primer repository and alignments. Select the same folder to reopen it later. Browser folder access requires desktop Chrome or Edge and user permission. The desktop app uses a native picker.

Changes autosave after a half second of inactivity. Wait for **Saved** before quitting. **Saved locally** means a recovery copy exists only in this browser profile, subject to its storage limits. It is restored when you open the same app again. Local recovery can contain sensitive data. Choose a project folder for durable storage.

Use the sidebar to rename folders and drag records between them. Rename and move files through Ligate so the index stays consistent. If a file has changed externally, save your workspace to a fresh empty directory to preserve both versions. Closing a tab leaves its record in the sidebar. Right-click a tab for **Duplicate** or **Copy to…**.

### Notebook files and printing

Choose **Save note** (Ctrl/Cmd+S) to download an editable `.ligatenote` file. Use File → Open to restore it. Use **Insert** for text, tables, images, dates and sequence links. Images are embedded. Links refer to open record IDs and do not include the sequence files.

**Print note** opens a preview with title, date and time, page numbers, table coordinates, images and linked record options. **Print selection** uses highlighted text within one block or the checked blocks in document order. Highlighted text takes priority. In the preview, choose **Save as** for HTML, Word (.docx), or PDF. PDF opens the computer’s print dialog. Choose **Save as PDF** there. **Print** opens the same dialog to choose a printer. Pagination depends on the print engine.

Hover over a toolbar icon for 0.3 seconds to see its shortcut. Change the delay under Settings. In note text, use Cmd/Ctrl with B, I, U or K for bold, italic, underline or links. Add Shift with period or comma to enlarge or shrink text. Cmd/Ctrl+Shift+7, 8 and 9 create numbered lists, bullets and checklists. Tab and Shift+Tab indent and outdent, as do Cmd/Ctrl+] and Cmd/Ctrl+[. Cmd/Ctrl+P previews the note. Add Shift for a selection.

Use **Split** to see the map and sequence together. Ctrl/Cmd+K accepts a one-based position, an exact base string, an open filename or a command. The PCR tab in the cloning window opens the existing primer design tool. Switching methods resets the form.

### Selecting translations and map regions

- Click a colored amino acid to select its three bases. Either half of a wrapped codon selects the same three bases. In the six-frame display, click the amino acid letter.
- Click the translation name at the left of a row or double-click a colored amino acid to select its entire feature. Right-click the name or a residue to open the sequence menu for that range.
- Click a map label or drag along a backbone. Split view reveals the selected region. Click Start or End in the status bar to return to the selection.
- Map selections use a single continuous interval between coordinates. They cannot wrap across the circular origin.

Shift-click another residue in the same translation or reading frame to select a range of whole codons. The first residue stays fixed until a new selection starts. Right-click a translated residue to toggle numbering, copy the full region as amino acids or coding-strand bases, or open the Translate dialog for the whole feature. Ordinary Copy acts on the current selection.

The **Visibility** menu controls sequence tracks, map labels and annotations. In Split view, choose a linear or circular map. Cut site visibility applies across both panes. Display settings last for the current session.

The **Create** dropdown contains annotation, primer, translation and new record commands. Right-click a selection for Copy and Copy special. Right-click a primer in the editor, linear map or Primers panel to detach it from the active record. Repository entries are retained. Primer letters outside the outlined runs indicate unpaired ends or differences. In the creation preview, matches have a blue background, mismatches are red and the overhang is gray. A selection pins the annotation to its 3′ coordinate. An annotation records the chosen position and does not validate binding. Selecting the entire record and replacing it with a shorter sequence invokes the automatic site search unless you set Overhang manually.

Click a primer name in the Primers panel to select its first binding site. For multiple sites, choose a position in **Binds**. Right-click an arrow and choose **Show primer** to focus its entry. Shift-click a second primer, annotation or map label to select both regions and the bases between them. Further Shift-clicks keep the first region fixed.

### Reviewing saved primers and exporting files

Open **Primers → Attach from Primer Sheet** or **Attach from sheet** in the Primers panel. The picker combines the repository and open documents, with one row per distinct sequence. Choose an open notebook table, paste spreadsheet cells, or open a CSV or TSV file. Use Name and Sequence column headings. Only checked new rows are attached. Matching repository entries keep their saved names and links.

Expand a result to compare the two strings. The review compares the whole entry against both strands, counts substitutions and individual gap characters separately, and shows the first best match per strand with a count of tied starts. Limits range from 0 to 8 each and last for the session. Ambiguity codes are compared literally. Sheet review leaves automatic map arrows under Ligate’s existing exact 3′ match rule. A review match may have no arrow, and a primer with a tail can have an arrow without a full-length match.

Open **Export files** in the right sidebar to download GenBank, FASTA or a CSV of attached primers. GenBank includes hidden annotations. Use the repository's CSV export for the whole library. Save these files before closing the app.

### Notebook tables

Drag or Shift-click to extend a range. Copy and paste rectangular ranges, or use **Fill down** and **Fill right** to repeat the first row or column. **Full screen** expands a table. The disclosure arrow collapses it without removing it from printouts. Print preview supports Letter, A4 and Legal paper in either orientation.

The **Translations** filter in Annotations lets you hide individual translations while keeping their annotation bars. Switch back to annotations to hide the feature in both views. Visibility changes leave the saved record intact.

Use **Copy to…** to name a copy and choose its destination. Use the zoom buttons on a plasmid map and click the percentage to fit the whole map. The notebook's **Align** control applies to the selected cells and carries over to saved notes and print.


### Importing a Benchling export

Choose **File Explorer → Set path** before a large import. Drop a project ZIP on **Import ZIP or folder** in File Explorer, or click to browse. A folder picker also accepts an extracted directory. Inspect the paths and warnings, choose a parent and name the new folder. The import creates the folder tree in one undoable action. Supported sequences become editable records. Other files, including PDF and HTML exports, are preserved as downloadable attachments inside notebook entries. Empty folders are omitted. The importer reads up to 1,000 ZIP entries and 200 MB per batch. It does not sign in or synchronize.

### Saved versions and Undo

Right-click a tab and choose **Version history**, or open the sequence History panel. **Open copy** restores a snapshot to a separate tab. Changed records are versioned on autosave. **File → Save** also records a manual version. Project snapshots use the **Ligate versions** folder and the project index. Local history uses IndexedDB in this browser profile. Snapshots can contain sensitive data and consume storage as they accumulate. History starts when this build saves a record. Keep the whole project folder together when backing it up.

Undo and Redo in the top bar cover edits, selections, display options, zoom, rotation and navigation within the current session. They cannot recall downloads, print jobs or previously written version files.

### Navigation and files

- Use the sidebar **+** or **Create new** and type to search commands. **Create → New AA sequence** opens a forward or reverse translation.
- Sequence rulers mark every twentieth base. Drag an amber selection by either triangular endpoint. Click a translation line to select its full range, or click a residue to select its codon. Right-click a line, residue, position, label or Translations panel row and choose **Delete translation** to remove the translation while keeping the coding feature, DNA and linked protein files. Undo restores it.
- Each map has its own zoom slider, buttons and pinch support. Click the percentage to reset. Scroll to rotate a plasmid. At 200% the circle becomes an arc centered on the selected range. Zoom further to see individual bases. Scroll through the arc to move across the origin. Shift-scroll to pan a zoomed view.
- Hover over a primer to see details. Click to pin its card, then click its name to open the panel. **Attach from sheet** shows the source, destination, and a searchable grid. Extra spreadsheet columns are for review only.
- Under **Alignments → Create alignment**, drop files or browse. Compare sequences can combine imported files and project records.

### Moving a workspace

Wait for **Saved** and close Ligate before moving the workspace. Keep its index and versions directory with it. Choose the new location in File Explorer. If you reorganized individual files externally, Ligate checks missing paths against record IDs on reopen. It stops if a record is missing or ambiguous. For details see [moving and renaming](FILE_FORMAT.md#moving-and-renaming).

### Navigating and editing a workspace

- In File Explorer, use arrow keys to navigate, Enter to open, and the crosshair to reveal the active file. **Benchling import help** walks through export, conversion, and where records will be saved.
- **Option+F** opens search. Choose the workspace, a project, a folder or the current file. Use Files for names, Features for annotations and attached primer names, or Bases for DNA and RNA. Bases accepts short queries.
- Zoom in on either map to see bases. Click between letters and move with Left and Right. Shift extends the selection. In Sequence Map, right-click a cursor to insert bases or a DNA file, or change the numbering origin on a circular record. Inserting a file copies its bases only.
- Option+C, Option+X and Option+V are sequence clipboard shortcuts. The standard Command and Ctrl shortcuts remain available.
- Open the book icon for global and project primer repositories. See [storage details](FILE_FORMAT.md#primer-repositories).
- **Settings → Autosave** controls the timer. With autosave off, use Save before closing. Browser-only recovery follows the same setting.

### Repository spreadsheet and settings

Global is the default for every project in a workspace. Right-click a project and choose **Primer directory** to open its repository or assign a folder. Choose **This project** for a project-specific collection, or choose the same folder for multiple projects to share a collection. Assignments follow folder IDs through renames. Changing the default leaves existing primers in place.

Use **Set path** in File Explorer to connect a local workspace. On save, Global writes `Primers.csv` at its root and other nonempty repositories write `Primers.csv` in their respective folders. Keep the workspace index with the CSVs and back up the workspace. Browser-only storage can be cleared.

Open the book in the left rail, choose a repository, then use the diagonal arrow to expand the spreadsheet. Edit names, sequences, notes and imported columns directly. Up and Down move between rows. Paste copied cells from Excel or Google Sheets, drop a CSV or TSV, or choose **Bulk upload**. Paste Name and Sequence as two columns, with or without headers. Use headers for additional columns. Check the preview before importing. Duplicate sequences in the chosen repository are skipped. The ••• menu offers **Export CSV**, which includes the additional columns. For an Excel workbook, copy the cells or save the sheet as CSV first.

The gear opens General, Sequence, Maps, Search and Shortcuts. Dark mode, icon hover delay, copy previews, track visibility and search defaults are saved locally on this device. The linear map accepts Left and Right at overview and base resolution. Click the backbone or a gap between letters to focus it. Hold Shift to extend the selection.
