# Ligate file format, version 1

A workspace is a directory. Copy the directory intact to move everything, including links, shared primers, alignments and version history. A project is a named top-level directory in that workspace. Ordinary folders can also sit at the top level or inside a project.

## Reading one record

Open the file as UTF-8 JSON. Current writers use two-space indentation and a final newline. Parsing does not depend on field order or whitespace. Records carry their own content. For example, this is a complete empty linear sequence.

```json
{
  "format": "ligate.record",
  "version": 1,
  "kind": "dna",
  "id": "seq_example",
  "name": "Example",
  "seq": "",
  "topology": "linear",
  "features": [],
  "primers": [],
  "history": []
}
```

| Extension | Kind | Content |
| --- | --- | --- |
| .ligate | dna | Sequence in `seq`, topology, optional molecule subtype, features, attached primers and provenance |
| .ligate | protein | Sequence in `seq`, features, provenance and optional `translatedFrom` source link |
| .ligatenote | notebook | Ordered blocks, linked record IDs, creation and modification timestamps, optional attachment |

A nucleotide record can identify an RNA molecule with `molecule: "rna"`. Legacy nucleotide files can omit `kind`. A feature's start is zero-based and its end is exclusive. Strand is 1 or -1. A feature crossing the origin can have `wraps` and an end beyond the sequence length. Protein positions count residues. The editor displays positions starting at 1. The optional `translationDeleted` flag suppresses the derived translation without removing the feature.

Notebook blocks have a stable ID and a kind of text, date, image or table. Text blocks keep plain text and optionally HTML. Sanitize HTML before display. Images use data URLs. A file attachment contains its original name and base64 data. Treat imported content as untrusted. Standalone notes include their own blocks and attachments. Linked records stay external.

This example lists current records without opening Ligate or installing dependencies.

```python
import json
from pathlib import Path

root = Path("my-workspace").resolve()
index = json.loads((root / "Ligate.project.json").read_text(encoding="utf-8"))
if index.get("version") != 1:
    raise ValueError("Unknown workspace version")
for entry in index["records"]:
    path = (root / entry["path"]).resolve()
    if not path.is_relative_to(root):
        raise ValueError("Invalid path")
    record = json.loads(path.read_text(encoding="utf-8"))
    if record.get("version", 1) != 1 or record["id"] != entry["id"]:
        raise ValueError("Incompatible record")
    print(record.get("kind", "dna"), record["name"], entry["path"])
```

## Workspace index

`Ligate.project.json` has format `ligate.workspace` and version 1. Paths are relative to the workspace root and use forward slashes. IDs are opaque strings. Names can change.

- `records` pairs each record ID with its relative path.
- `folders` stores IDs, names and parent IDs. A null parent means the workspace root. A top-level folder with `project: true` is a project.
- `folderOf` maps record IDs to folder IDs. A missing entry means the root.
- `oligos` and `alignments` contain shared workspace data.
- `versions` lists record ID, name, ISO timestamp, save mode and token. Read the snapshot from `Ligate versions/<token>.ligate`. The snapshot's kind determines how to read it, including for notebook entries. Multiple save events can reference the same immutable snapshot. The record's own `history` describes provenance, separate from saved versions.

Use File Explorer for moves and renames so the index stays consistent. A standalone record can be opened independently, but related records and earlier versions require the workspace. Browser recovery and IndexedDB are local conveniences. Choose a workspace directory before transferring data.

## Compatibility

The reader accepts earlier records without format or version fields and earlier version-1 workspace indexes without a format field. Unchanged legacy files keep their original bytes. Readers should preserve unknown optional fields. Stop before writing when the format or version is unsupported. Introduce a new version for incompatible changes and keep a migration path for old files.

See [record definitions](src/core/types.ts), [record serialization](src/core/recordFile.ts) and [workspace I/O](src/ui/projectFiles.ts).
