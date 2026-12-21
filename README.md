<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/ligate-logo-dark.svg">
    <img src="branding/ligate-logo.svg" alt="Ligate" width="300">
  </picture>

  <p><strong>An open-source sequence editor and lab notebook for Mac and Windows.</strong><br/>
  Save your work in a local folder. Browse projects, maps and notebook entries in one window.</p>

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

## A one-minute tour

[![One-minute Ligate tour showing local storage, File Explorer, linked maps and the notebook](assets/Ligate-tour.gif)](docs/media/Ligate-demo.mp4)

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/media/map.png"><img src="docs/media/map.png" width="100%" alt="The pDemo plasmid map beside its project folders"></a><br>
      <strong>File Explorer and plasmid map</strong>
    </td>
    <td width="50%" align="center">
      <a href="docs/media/notebook.png"><img src="docs/media/notebook.png" width="100%" alt="A Western blot pasted into a dated notebook entry"></a><br>
      <strong>Lab notebook with a Western blot</strong>
    </td>
  </tr>
</table>

[Full-resolution MP4](docs/media/Ligate-demo.mp4) · [User guide](docs/guide.md) · [File format](FILE_FORMAT.md)

<details>
<summary>Tour chapters</summary>

| Time | In the demo |
| --- | --- |
| 0:04 | Choose a local workspace and create a folder. |
| 0:18 | Browse the project tree and search for an annotated feature. |
| 0:28 | Select a region in the plasmid map and follow it in the sequence. |
| 0:35 | Paste a Western blot into a notebook entry and resize it. |
| 0:43 | Open a previous version as a separate copy. |
| 0:49 | Find the global primer repository and its CSV file. |

</details>

## Start with a local folder

1. On [first launch](assets/screenshots/setup.png), click **Choose folder** and select a dedicated, empty folder on your computer. If you choose **Set up later**, use **File Explorer → Set path**.
2. Choose **Create new → Project**. Right-click the project to add subfolders, then create a record or drop an export onto **Import ZIP or folder**.
3. Wait for **Saved**. Reopen the workspace later by selecting the same folder.

**Saved locally** means browser-profile recovery only. Clearing that profile can erase the recovery copy. Choose a folder for durable files. To back up or move a workspace, close Ligate and copy the entire folder, including its index and history.

| On disk | Contents |
| --- | --- |
| `.ligate` and `.ligatenote` | One readable JSON file per sequence, protein or notebook entry. Images are embedded in notes. |
| `Primers.csv` | A spreadsheet copy of each nonempty repository. Global lives at the workspace root. |
| `Ligate.project.json` | Record IDs, paths, links, primer records and alignments. |
| `Ligate versions/` | Previous record snapshots. Use **Version history → Open copy** to inspect one without replacing the current file. |

## Built-in file browser

Use **File Explorer** to rename, duplicate, move or copy records. Closing a tab leaves its file in the project. Open **Search** and expand **All files** to choose a project, folder or individual record. Switch between **Files**, **Features** and **Bases** without retyping the query.

[View the search picker](assets/screenshots/browser.png)

## Explore a sequence

**Split** keeps the map and sequence selections in sync. Click a feature to see its span, click a residue to select its codon, or zoom into a map to read individual bases.

[![A selected feature highlighted on the circular map and in the sequence](assets/screenshots/split.png)](assets/screenshots/split.png)

[Full sequence view](assets/screenshots/sequence.png) · [Map controls and shortcuts](docs/guide.md#selecting-translations-and-map-regions)

## Notebook and primer repository

- **Notebook**. Paste an image with **Cmd+V** or **Ctrl+V**, drag the lower-right corner to resize it and add a caption. Print the note or a selection. Save a copy as HTML, Word or PDF through the print preview.
- **Primer repository**. Open the book icon in the left sidebar to [browse saved primers](assets/screenshots/primers.png). **Global** is shared by projects in the current workspace. Right-click a project and choose **Primer directory** to assign another folder. **Bulk upload** accepts two spreadsheet columns, Name and Sequence.
- **History**. Right-click a tab to [browse saved versions](assets/screenshots/history.png). Configure autosave in Settings.

The demonstration uses the pDemo example and a [Western blot photograph by Gep2424](https://commons.wikimedia.org/wiki/File:Western_Blot.jpg) from Wikimedia Commons, released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The photograph illustrates notebook formatting and is unrelated to pDemo.

## Formats and tools

Open SnapGene (`.dna`, `.prot`), GenBank, ApE, FASTA, EMBL, GFF3, Serial Cloner and plain sequence files. Import [Benchling export archives](docs/guide.md#importing-a-benchling-export) from disk. Export GenBank, FASTA and primer CSVs for use in other applications.

Ligate also includes annotation tools, restriction maps, assembly planning, Sanger trace review, read alignment and gel simulation. See the [user guide](docs/guide.md) for workflows and limitations.

## Installing

| Computer | Download | First time you open it |
| :--- | :--- | :--- |
| **Mac** (Apple Silicon and Intel) | [**Ligate-macOS.dmg**](https://github.com/blr33/Ligate/releases/latest/download/Ligate-macOS.dmg) | Open the disk image and drag Ligate to Applications. Because the app is not yet signed by Apple, right-click Ligate and choose **Open** the first time, or go to **System Settings → Privacy & Security → Open Anyway**. |
| **Windows** 10 and 11 | [**Ligate-Windows-Setup.exe**](https://github.com/blr33/Ligate/releases/latest/download/Ligate-Windows-Setup.exe) | Run the installer. If Windows SmartScreen warns you, choose **More info → Run anyway**. |

Every release includes a `SHA256SUMS.txt` file, so you can confirm a download is intact with `shasum -a 256 -c SHA256SUMS.txt`.

## For developers

```sh
npm ci
npm run dev         # the interface in a browser
npm test            # unit tests for the sequence core
npm run e2e         # end-to-end tests
npm run tauri dev   # the desktop app (needs the Rust toolchain)
```

The sequence logic lives in `src/core` and has no interface dependencies, so it can be tested on its own. Melting temperatures are checked against Biopython to two decimal places, and restriction cut positions are checked on both strands and across the origin of a circular plasmid.

Built with TypeScript, React, Vite and Tailwind for the interface, and Tauri for the desktop app. Each change merged to `main` builds fresh Mac and Windows installers and publishes them as the latest release.

## Credits and license

Ligate is independent of Benchling and SnapGene. Enzyme data comes from [REBASE](http://rebase.neb.com/) via [Biopython](https://biopython.org/). The SnapGene, Serial Cloner and GFF3 readers are adapted from [pStash](https://github.com/jameshyojaelee/pStash). See [NOTICE.md](NOTICE.md) for credits.

[MIT license](LICENSE). Ligate is research software and is not intended for clinical use.
