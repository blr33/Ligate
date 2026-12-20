import { NoteOutput } from './NotePrint';
import { RichText } from './RichText';
import { saveNote } from './noteFile';
import { useMemo, useState, useRef, useEffect } from 'react';
import {
  AMINO_ACIDS, composition, extinctionCoefficient, hydrophobicFraction, isoelectricPoint,
  molecularWeight, normalizeProtein, RESIDUE_CLASS_COLORS, residueCount,
} from '../core/protein';
import { asForm, type SequenceForm } from '../core/edit';
import { normalizeSeq, subsequence, translate } from '../core/sequence';
import { findOrfs } from '../core/orf';
import {
  isDna, isNotebook, isProtein, MOLECULE_LABELS, moleculeOf,
  type DnaSequence, type Item, type MoleculeType, type NoteBlock, type NotebookEntry,
  type ProteinSequence, type Strand,
} from '../core/types';
import type { Selection } from '../state/store';
import { formatBases } from './geometry';
import Modal, { buttonClass, inputClass, primaryButtonClass } from './Modal';

/** What a "New" can make. Notebook entries first, as in a lab notebook app. */
export type NewItemKind = 'notebook' | MoleculeType | 'protein';

const NEW_ITEM_CHOICES: Array<{ kind: NewItemKind; label: string; note: string }> = [
  { kind: 'notebook', label: 'Notebook entry', note: 'Dated free text, linked to the sequences it is about.' },
  { kind: 'plasmid', label: 'Plasmid', note: 'Circular double-stranded DNA.' },
  { kind: 'linear', label: 'Linear DNA', note: 'A fragment, insert or PCR product.' },
  { kind: 'oligo', label: 'Oligo', note: 'A short single strand, such as a primer.' },
  { kind: 'protein', label: 'Protein', note: 'An amino acid sequence.' },
];

export function NewItemDialog({ onClose, onCreate }: {
  onClose: () => void;
  onCreate: (kind: NewItemKind, name: string, text: string) => void;
}) {
  const [kind, setKind] = useState<NewItemKind>('plasmid');
  const [name, setName] = useState('');
  const [text, setText] = useState('');

  const isNote = kind === 'notebook';
  const cleaned = isNote ? text : kind === 'protein' ? normalizeProtein(text) : normalizeSeq(text);
  const placeholderName = isNote ? 'Untitled entry' : kind === 'protein' ? 'Untitled protein' : 'Untitled';

  return (
    <Modal
      title="New"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            onClick={() => { onCreate(kind, name.trim() === '' ? placeholderName : name.trim(), cleaned); onClose(); }}
          >
            Create
          </button>
        </>
      }
    >
      <ul className="mb-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {NEW_ITEM_CHOICES.map((choice) => (
          <li key={choice.kind}>
            <button
              className={[
                'w-full rounded border px-3 py-2 text-left',
                kind === choice.kind ? 'border-teal bg-teal/10' : 'border-current/15 hover:bg-current/5',
              ].join(' ')}
              aria-pressed={kind === choice.kind}
              onClick={() => setKind(choice.kind)}
            >
              <span className="block font-medium">{choice.label}</span>
              <span className="block opacity-60">{choice.note}</span>
            </button>
          </li>
        ))}
      </ul>

      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Name</span>
        <input className={inputClass} value={name} autoFocus placeholder={placeholderName}
               onChange={(e) => setName(e.target.value)} />
      </label>

      <label className="block">
        <span className="mb-1 block opacity-65">
          {isNote ? 'First lines (optional)' : kind === 'protein' ? 'Residues (optional)' : 'Bases (optional)'}
        </span>
        <textarea
          className={`${inputClass} h-28 ${isNote ? '' : 'font-mono'}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={isNote ? 'What you did, and why.' : 'Paste a sequence, or leave this empty and type it later.'}
        />
      </label>
      {!isNote && cleaned.length > 0 && (
        <p className="mt-1 opacity-60">
          {kind === 'protein'
            ? `${residueCount(cleaned)} residues.`
            : `${formatBases(cleaned.length)} bases.`}
        </p>
      )}
    </Modal>
  );
}

/** Translate a stretch of DNA into a protein item of its own. */
export function TranslateDialog({ doc, selection, onClose, onCreate }: {
  doc: DnaSequence;
  selection: Selection | null;
  onClose: () => void;
  onCreate: (protein: {
    name: string;
    seq: string;
    translatedFrom: { documentId: string; documentName: string; start: number; end: number; strand: Strand };
  }) => void;
}) {
  const orfs = useMemo(() => findOrfs(doc, { minAminoAcids: 30 }).slice(0, 40), [doc]);
  const [source, setSource] = useState<string>(selection ? 'selection' : orfs.length > 0 ? 'orf0' : 'whole');
  const [frame, setFrame] = useState(0);
  const [stopAtStop, setStopAtStop] = useState(true);
  const [name, setName] = useState('');

  const region = useMemo(() => {
    if (source === 'selection' && selection) {
      return { start: selection.start, end: selection.end, strand: selection.strand, label: 'the selection' };
    }
    if (source === 'whole') {
      return { start: 0, end: doc.seq.length, strand: 1 as Strand, label: 'the whole sequence' };
    }
    const orf = source.startsWith('orf') ? orfs[Number(source.slice(3))] : undefined;
    if (orf) return { start: orf.start, end: orf.end, strand: orf.strand, label: `ORF at ${orf.start + 1}` };
    return { start: 0, end: doc.seq.length, strand: 1 as Strand, label: 'the whole sequence' };
  }, [source, selection, doc, orfs]);

  const dna = useMemo(() => {
    const bases = subsequence(doc, region.start, region.end);
    const oriented = region.strand === 1 ? bases : reverseComplementText(bases);
    return oriented.slice(frame);
  }, [doc, region, frame]);

  const protein = useMemo(() => {
    const full = translate(dna);
    if (!stopAtStop) return full;
    const stop = full.indexOf('*');
    return stop === -1 ? full : full.slice(0, stop);
  }, [dna, stopAtStop]);

  const suggested = `${doc.name} protein`;

  return (
    <Modal
      title="Translate"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={protein.length === 0}
            onClick={() => {
              onCreate({
                name: name.trim() === '' ? suggested : name.trim(),
                seq: protein,
                translatedFrom: {
                  documentId: doc.id, documentName: doc.name,
                  start: region.start, end: region.end, strand: region.strand,
                },
              });
              onClose();
            }}
          >
            Create protein
          </button>
        </>
      }
    >
      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Translate</span>
        <select className={inputClass} value={source} onChange={(e) => setSource(e.target.value)}>
          {selection && (
            <option value="selection">
              {`The selection, bases ${selection.start + 1}\u2013${selection.end}`}
            </option>
          )}
          <option value="whole">{`The whole sequence, ${formatBases(doc.seq.length)} bases`}</option>
          {orfs.map((orf, i) => (
            <option key={`orf${i}`} value={`orf${i}`}>
              {`Open reading frame, bases ${orf.start + 1}\u2013${orf.end} on the ${orf.strand === 1 ? 'forward' : 'reverse'} strand`}
            </option>
          ))}
        </select>
      </label>

      <div className="mb-3 flex items-center gap-4">
        <label className="flex items-center gap-2">
          <span className="opacity-65">Start at base</span>
          <select className="rounded border border-current/20 bg-transparent px-2 py-1"
                  value={frame} onChange={(e) => setFrame(Number(e.target.value))}>
            <option value={0}>1</option>
            <option value={1}>2</option>
            <option value={2}>3</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={stopAtStop} onChange={(e) => setStopAtStop(e.target.checked)} />
          <span>Stop at the first stop codon</span>
        </label>
      </div>

      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Name</span>
        <input className={inputClass} value={name} placeholder={suggested} onChange={(e) => setName(e.target.value)} />
      </label>

      <p className="mb-1 opacity-65">
        {protein.length === 0
          ? `Nothing to translate from ${region.label}.`
          : `${protein.length} residues from ${region.label}, ${formatBases(dna.length)} bases read in frame.`}
      </p>
      <pre className="max-h-32 overflow-auto rounded border border-current/10 bg-current/3 p-2 font-mono text-[11px] whitespace-pre-wrap break-all">
        {protein || '\u2014'}
      </pre>
    </Modal>
  );
}

function reverseComplementText(seq: string): string {
  const pair: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };
  let out = '';
  for (let i = seq.length - 1; i >= 0; i--) out += pair[seq[i] as string] ?? 'N';
  return out;
}

const RESIDUES_PER_BLOCK = 10;
const BLOCKS_PER_LINE = 6;

/** The protein itself: residues in blocks of ten, with the numbers down the side. */
export function ProteinView({ protein, colored }: { protein: ProteinSequence; colored: boolean }) {
  const perLine = RESIDUES_PER_BLOCK * BLOCKS_PER_LINE;
  const seq = protein.seq;
  const lines: number[] = [];
  for (let i = 0; i < Math.max(seq.length, 1); i += perLine) lines.push(i);

  const stats = useMemo(() => ({
    residues: residueCount(seq),
    mass: molecularWeight(seq),
    pi: isoelectricPoint(seq),
    extinction: extinctionCoefficient(seq),
    hydrophobic: hydrophobicFraction(seq),
  }), [seq]);

  return (
    <div className="flex h-full flex-col">
      <dl className="flex flex-wrap gap-x-6 gap-y-1 border-b border-current/10 px-4 py-2 text-[11px]">
        <Stat label="Residues" value={stats.residues.toLocaleString()} />
        <Stat label="Mass" value={`${(stats.mass / 1000).toFixed(2)} kDa`} />
        <Stat label="Isoelectric point" value={`pH ${stats.pi.toFixed(2)}`} />
        <Stat label="ε at 280 nm" value={`${stats.extinction.reduced.toLocaleString()} M⁻¹cm⁻¹`} />
        <Stat label="Hydrophobic" value={`${Math.round(stats.hydrophobic * 100)}%`} />
      </dl>
      {protein.translatedFrom && (
        <p className="border-b border-current/10 px-4 py-1.5 text-[11px] opacity-65">
          {`Translated from ${protein.translatedFrom.documentName}, bases ${protein.translatedFrom.start + 1}\u2013${protein.translatedFrom.end} on the ${protein.translatedFrom.strand === 1 ? 'forward' : 'reverse'} strand.`}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-auto px-4 py-3 font-mono text-[12px]">
        {seq.length === 0 && <p className="font-sans opacity-60">This protein has no residues yet.</p>}
        {lines.map((start) => (
          <div key={start} className="flex gap-3 leading-6">
            <span className="w-12 shrink-0 text-right opacity-40">{start + 1}</span>
            <span>
              {chunk(seq.slice(start, start + perLine), RESIDUES_PER_BLOCK).map((block, i) => (
                <span key={i} className="mr-2">
                  {[...block].map((ch, j) => (
                    <span
                      key={j}
                      style={colored && AMINO_ACIDS[ch]
                        ? { color: RESIDUE_CLASS_COLORS[AMINO_ACIDS[ch]!.class] }
                        : undefined}
                      className={ch === '*' ? 'text-coral' : undefined}
                    >
                      {ch}
                    </span>
                  ))}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** How often each residue occurs, and what kind of side chain it has. */
export function CompositionView({ protein }: { protein: ProteinSequence }) {
  const rows = useMemo(() => composition(protein.seq), [protein.seq]);
  const most = rows[0]?.count ?? 1;
  if (rows.length === 0) return <p className="p-4 text-[12px] opacity-60">No residues to count.</p>;
  return (
    <div className="h-full overflow-auto px-4 py-3 text-[12px]">
      <table className="w-full max-w-xl">
        <thead className="text-left opacity-55">
          <tr><th className="py-1">Residue</th><th>Side chain</th><th className="text-right">Count</th><th className="text-right">Share</th><th className="w-40" /></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.code} className="border-t border-current/8">
              <td className="py-1"><span className="font-mono">{row.code}</span> <span className="opacity-60">{row.name}</span></td>
              <td className="capitalize opacity-70">{row.class}</td>
              <td className="text-right tabular-nums">{row.count}</td>
              <td className="text-right tabular-nums">{(row.fraction * 100).toFixed(1)}%</td>
              <td>
                <span className="block h-2 rounded-sm" style={{
                  width: `${(row.count / most) * 100}%`,
                  background: RESIDUE_CLASS_COLORS[row.class],
                }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A notebook entry: when it was written, what was done, and what it is about. */
export function NotebookView({ entry, items, onChange, onOpen }: {
  entry: NotebookEntry;
  items: Item[];
  onChange: (change: (n: NotebookEntry) => NotebookEntry) => void;
  onOpen: (id: string) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  const [checked,setChecked] = useState<string[]>([]);
  const [output,setOutput] = useState<{blocks:NoteBlock[]; partial:boolean; fragment?:string} | null>(null);
  const [notice,setNotice] = useState('');
  function preview(partial: boolean) {
    setNotice('');
    if (!partial) return setOutput({blocks:entry.blocks,partial});
    const selection = window.getSelection();
    if (selection?.rangeCount && !selection.isCollapsed) {
      const range = selection.getRangeAt(0);
      const parent = range.commonAncestorContainer;
      const box = (parent instanceof Element ? parent : parent.parentElement)?.closest('.note-text');
      if (box && area.current?.contains(box)) {
        const fragment = document.createElement('div');
        // cloneContents omits formatting inherited from a shared ancestor.
        let content: Node = range.cloneContents();
        let ancestor = parent instanceof Element ? parent : parent.parentElement;
        while (ancestor && ancestor !== box) {
          const wrapper = ancestor.cloneNode(false);
          wrapper.appendChild(content);
          content = wrapper;
          ancestor = ancestor.parentElement;
        }
        fragment.append(content);
        return setOutput({blocks:[],partial,fragment:fragment.innerHTML});
      }
    }
    const blocks = entry.blocks.filter(b=>checked.includes(b.id));
    if (blocks.length) setOutput({blocks,partial});
    else setNotice('Highlight text within one text block or check the blocks to print.');
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || output) return;
      if (e.key.toLowerCase()==='p') { e.preventDefault(); preview(e.shiftKey); }
      if (e.key.toLowerCase()==='s' && !e.defaultPrevented) { e.preventDefault(); saveNote(entry); }
    }
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  });
  const linkable = items.filter((i) => !isNotebook(i));
  const linked = entry.links
    .map((id) => linkable.find((i) => i.id === id))
    .filter((i) => i !== undefined);

  const setBlocks = (change: (blocks: NoteBlock[]) => NoteBlock[]) =>
    onChange((n) => ({ ...n, blocks: change(n.blocks) }));

  const addBlock = (block: NoteBlock) => setBlocks((blocks) => [...blocks, block]);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-current/10 px-4 py-2">
        <input
          className="w-full bg-transparent text-[15px] font-semibold outline-none"
          value={entry.name}
          aria-label="Entry title"
          onChange={(e) => onChange((n) => ({ ...n, name: e.target.value }))}
        />
        <p className="mt-0.5 text-[11px] opacity-55">
          {`Started ${formatWhen(entry.createdAt)} \u00b7 last changed ${formatWhen(entry.updatedAt)}`}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-current/10 px-4 py-2 text-[11px]">
        <span className="opacity-55">About</span>
        {linked.map((item) => (
          <span key={item.id} className="flex items-center gap-1 rounded-full border border-current/15 py-0.5 pr-1 pl-2">
            <button className="hover:underline" onClick={() => onOpen(item.id)}>{item.name}</button>
            <button
              className="px-1 opacity-50 hover:opacity-100"
              aria-label={`Unlink ${item.name}`}
              onClick={() => onChange((n) => ({ ...n, links: n.links.filter((id) => id !== item.id) }))}
            >
              ×
            </button>
          </span>
        ))}
        <select
          className="rounded border border-current/15 bg-transparent px-1.5 py-0.5"
          value=""
          aria-label="Link a sequence"
          onChange={(e) => {
            const id = e.target.value;
            if (id !== '') onChange((n) => ({ ...n, links: n.links.includes(id) ? n.links : [...n.links, id] }));
          }}
        >
          <option value="">Link a sequence…</option>
          {linkable.filter((i) => !entry.links.includes(i.id)).map((i) => (
            <option key={i.id} value={i.id}>{i.name}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-current/10 px-4 py-2">
        <button className={primaryButtonClass} onClick={()=>saveNote(entry)}>Save note</button>
        <button className={buttonClass} onClick={()=>preview(false)}>Print note</button>
        <button className={buttonClass} onMouseDown={e=>e.preventDefault()} onClick={()=>preview(true)}>Print selection{checked.length ? ' ('+checked.length+')' : ''}</button>
        <span className="text-xs opacity-65">Save HTML from print preview</span>
      </div>
      {notice && <p role="status" className="px-4 pt-2 text-xs">{notice}</p>}
      {output && <NoteOutput entry={{...entry,blocks:output.blocks}} links={linked.map(l=>l.name)}
        fragment={output.fragment} partial={output.partial} close={()=>setOutput(null)}/>}
      <div ref={area} className="min-h-0 flex-1 overflow-auto px-4 py-3">
        {entry.blocks.map((block, index) => (
          <div key={block.id} className="flex items-start gap-2">
          <input type="checkbox" className="mt-2 accent-teal" aria-label={'Select block '+(index+1)}
            checked={checked.includes(block.id)} onChange={e=>setChecked(e.target.checked ? [...checked,block.id] : checked.filter(id=>id!==block.id))}/>
          <BlockEditor
            block={block}
            onChange={(next) => setBlocks((blocks) => blocks.map((b) => (b.id === block.id ? next : b)))}
            onRemove={entry.blocks.length > 1
              ? () => { setChecked(checked.filter(id=>id!==block.id)); setBlocks((blocks) => blocks.filter((b) => b.id !== block.id)); }
              : undefined}
            onMoveUp={index > 0 ? () => setBlocks((blocks) => swap(blocks, index, index - 1)) : undefined}
          />
          </div>
        ))}
        <div className="flex flex-wrap gap-2 pt-1">
          <button className={buttonClass} onClick={()=>{
            const now = new Date();
            addBlock({id:newBlockId(),kind:'date',date:new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)});
          }}>Add date</button>
          <label className={buttonClass}>Add image
            <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
              const file=e.target.files?.[0];
              e.target.value='';
              if (!file) return;
              if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)) return setNotice('Choose a PNG, JPEG, GIF or WebP image.');
              const reader=new FileReader();
              reader.onload=()=>addBlock({kind:'image',id:newBlockId(),src:String(reader.result),caption:file.name});
              reader.onerror=()=>setNotice('Could not read image.');
              reader.readAsDataURL(file);
            }}/>
          </label>
          <button className={buttonClass} onClick={() => addBlock({ id: newBlockId(), kind: 'text', text: '' })}>
            Add text
          </button>
          <button className={buttonClass} onClick={() => addBlock(emptyTable())}>Add table</button>
        </div>
      </div>
    </div>
  );
}

function swap<T>(list: T[], a: number, b: number): T[] {
  const out = [...list];
  const first = out[a] as T;
  out[a] = out[b] as T;
  out[b] = first;
  return out;
}

let blockCounter = 0;
function newBlockId(): string {
  blockCounter += 1;
  return `block_${Date.now().toString(36)}_${blockCounter.toString(36)}`;
}

function emptyTable(): NoteBlock {
  return {
    id: newBlockId(),
    kind: 'table',
    caption: 'Results',
    header: ['Sample', 'Reading', 'Notes'],
    rows: [['', '', ''], ['', '', '']],
  };
}

function BlockEditor({ block, onChange, onRemove, onMoveUp }: {
  block: NoteBlock;
  onChange: (block: NoteBlock) => void;
  onRemove?: (() => void) | undefined;
  onMoveUp?: (() => void) | undefined;
}) {
  return (
    <div className="group relative mb-3 min-w-0 flex-1 pr-10">
      <div className="absolute top-0 right-0 flex gap-1 opacity-45 group-hover:opacity-100">
        {onMoveUp && <button className="px-1 text-[11px]" aria-label="Move up" onClick={onMoveUp}>↑</button>}
        {onRemove && <button className="px-1 text-[11px]" aria-label="Remove block" onClick={onRemove}>×</button>}
      </div>
      {block.kind === 'date' ? (
        <div className="border-t border-current/25 bg-current/5 p-3">
          <input aria-label="Section date" className="rounded-full border border-current/25 px-3 py-1 text-xs" type="date"
            value={block.date} onChange={e=>{if(e.target.value) onChange({...block,date:e.target.value});}}/>
        </div>
      ) : block.kind === 'image' ? (
        <figure className="rounded border border-current/15 p-3">
          <input className={inputClass} aria-label="Image caption" value={block.caption} onChange={e=>onChange({...block,caption:e.target.value})}/>
          <img className="mt-2 max-h-96 max-w-full" src={block.src} alt={block.caption}/>
        </figure>
      ) : block.kind === 'text' ? (
        <RichText block={block} onChange={onChange}/>
      ) : (
        <TableBlock block={block} onChange={onChange} />
      )}
    </div>
  );
}

const cellClass = 'w-full bg-transparent px-2 py-1 text-[12px] outline-none focus:bg-teal/10';

function TableBlock({ block, onChange }: {
  block: Extract<NoteBlock, { kind: 'table' }>;
  onChange: (block: NoteBlock) => void;
}) {
  const setCell = (row: number, column: number, value: string) =>
    onChange({
      ...block,
      rows: block.rows.map((r, i) => (i === row ? r.map((c, j) => (j === column ? value : c)) : r)),
    });

  const addRow = () => onChange({ ...block, rows: [...block.rows, block.header.map(() => '')] });
  const addColumn = () => onChange({
    ...block,
    header: [...block.header, `Column ${block.header.length + 1}`],
    rows: block.rows.map((r) => [...r, '']),
  });
  const removeRow = (index: number) => onChange({ ...block, rows: block.rows.filter((_, i) => i !== index) });
  const removeColumn = (index: number) => onChange({
    ...block,
    header: block.header.filter((_, i) => i !== index),
    rows: block.rows.map((r) => r.filter((_, i) => i !== index)),
  });

  return (
    <figure className="rounded border border-current/15">
      <input
        className="w-full border-b border-current/10 bg-transparent px-2 py-1 text-[12px] font-medium outline-none"
        aria-label="Table caption"
        value={block.caption}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
      />
      <table className="w-full table-fixed">
        <thead>
          <tr className="bg-current/5">
            {block.header.map((cell, column) => (
              <th key={column} className="border-r border-current/10 p-0 text-left last:border-r-0">
                <span className="flex items-center">
                  <input
                    className={`${cellClass} font-medium`}
                    aria-label={`Column ${column + 1} heading`}
                    value={cell}
                    onChange={(e) => onChange({
                      ...block,
                      header: block.header.map((h, i) => (i === column ? e.target.value : h)),
                    })}
                  />
                  {block.header.length > 1 && (
                    <button className="px-1 opacity-30 hover:opacity-100"
                            aria-label={`Remove column ${column + 1}`}
                            onClick={() => removeColumn(column)}>×</button>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-current/10">
              {row.map((cell, column) => (
                <td key={column} className="border-r border-current/10 p-0 last:border-r-0">
                  <span className="flex items-center">
                    <input
                      className={cellClass}
                      aria-label={`Row ${rowIndex + 1}, ${block.header[column] ?? `column ${column + 1}`}`}
                      value={cell}
                      onChange={(e) => setCell(rowIndex, column, e.target.value)}
                    />
                    {column === row.length - 1 && block.rows.length > 1 && (
                      <button className="px-1 opacity-30 hover:opacity-100"
                              aria-label={`Remove row ${rowIndex + 1}`}
                              onClick={() => removeRow(rowIndex)}>×</button>
                    )}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="flex gap-2 border-t border-current/10 px-2 py-1 text-[11px]">
        <button className="opacity-65 hover:opacity-100" onClick={addRow}>Add row</button>
        <button className="opacity-65 hover:opacity-100" onClick={addColumn}>Add column</button>
      </figcaption>
    </figure>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="opacity-55">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function chunk(text: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}

function formatWhen(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return 'at an unknown time';
  return when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** The one-line description of an item, used in the sidebar. */
export function describeItem(item: Item): string {
  if (isProtein(item)) return `${residueCount(item.seq)} aa`;
  if (isNotebook(item)) return 'Entry';
  if (isDna(item)) return `${formatBases(item.seq.length)} bp`;
  return '';
}

export function itemTypeLabel(item: Item): string {
  if (isProtein(item)) return 'Protein';
  if (isNotebook(item)) return 'Notebook entry';
  return MOLECULE_LABELS[moleculeOf(item as DnaSequence)];
}

/**
 * Put bases into a sequence: paste them in as they are, or converted first.
 * This is the one dialog behind Insert Bases, Replace Selection and Paste
 * Special, because all three are the same edit with a different range.
 */
export function PasteBasesDialog({ mode, selection, onClose, onApply }: {
  mode: 'insert' | 'replace';
  selection: Selection | null;
  onClose: () => void;
  onApply: (bases: string, start: number, end: number) => void;
}) {
  const [text, setText] = useState('');
  const [form, setForm] = useState<SequenceForm>('bases');
  const [at, setAt] = useState(String((selection?.start ?? 0) + 1));

  const bases = useMemo(() => asForm(normalizeSeq(text), form === 'protein' ? 'bases' : form), [text, form]);
  const replacing = mode === 'replace' && selection !== null;
  const position = Math.max(0, Math.min(Number(at) - 1 || 0, Number.MAX_SAFE_INTEGER));

  return (
    <Modal
      title={replacing ? 'Replace selection' : 'Insert bases'}
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={bases.length === 0}
            onClick={() => {
              if (replacing && selection) onApply(bases, selection.start, selection.end);
              else onApply(bases, position, position);
              onClose();
            }}
          >
            {replacing ? 'Replace' : 'Insert'}
          </button>
        </>
      }
    >
      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Bases</span>
        <textarea
          className={`${inputClass} h-28 font-mono`}
          aria-label="Bases to insert"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste a sequence here."
        />
      </label>
      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Treat what I pasted as</span>
        <select className={inputClass} value={form} onChange={(e) => setForm(e.target.value as SequenceForm)}>
          <option value="bases">DNA, as written</option>
          <option value="reverseComplement">DNA, and insert its reverse complement</option>
          <option value="complement">DNA, and insert its complement</option>
          <option value="cdna">RNA, and insert the cDNA</option>
        </select>
      </label>
      {!replacing && (
        <label className="mb-3 block">
          <span className="mb-1 block opacity-65">Insert before base</span>
          <input className={inputClass} value={at} inputMode="numeric" onChange={(e) => setAt(e.target.value)} />
        </label>
      )}
      <p className="opacity-65">
        {bases.length === 0
          ? 'Nothing to insert yet.'
          : replacing && selection
            ? `${formatBases(bases.length)} bases in place of bases ${selection.start + 1}\u2013${selection.end}.`
            : `${formatBases(bases.length)} bases before base ${position + 1}.`}
      </p>
      {bases.length > 0 && (
        <pre className="mt-1 max-h-24 overflow-auto rounded border border-current/10 bg-current/3 p-2 font-mono text-[11px] break-all whitespace-pre-wrap">
          {bases}
        </pre>
      )}
    </Modal>
  );
}

/** Paste in whole sequences: FASTA, GenBank, or bare bases. */
export function ImportDialog({ onClose, onImport }: {
  onClose: () => void;
  onImport: (name: string, text: string) => number;
}) {
  const [text, setText] = useState('');
  const [name, setName] = useState('');

  return (
    <Modal
      title="Import sequences"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={text.trim() === ''}
            onClick={() => { onImport(name.trim() === '' ? 'Imported' : name.trim(), text); onClose(); }}
          >
            Import
          </button>
        </>
      }
    >
      <p className="mb-3 opacity-65">
        Paste one or more sequences. FASTA and GenBank are read as they are; anything else is
        taken as bare bases. You can also drop files onto the file list.
      </p>
      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Name, if the text does not carry one</span>
        <input className={inputClass} value={name} placeholder="Imported" onChange={(e) => setName(e.target.value)} />
      </label>
      <textarea
        className={`${inputClass} h-48 font-mono`}
        aria-label="Sequences to import"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'>my insert\nATGAGCAAAGGAGAAGAACTTTTC…'}
      />
    </Modal>
  );
}
