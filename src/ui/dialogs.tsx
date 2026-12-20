import { useEffect, useMemo, useState } from 'react';
import { BUILTIN_PARTS, type AnnotationHit, detectParts, libraryFromDocuments } from '../core/annotate';
import { COMMON_ENZYMES, ENZYMES, type Enzyme, enzymeByName } from '../core/enzymes';
import { restrictionClone } from '../core/cloning';
import { findOrfs, type Orf } from '../core/orf';
import { designPrimerPair, type PrimerCandidate } from '../core/primers';
import { subsequence } from '../core/sequence';
import type { DnaSequence, Feature, Strand } from '../core/types';
import type { Selection } from '../state/store';
import { formatBases } from './geometry';
import Modal, { buttonClass, inputClass, primaryButtonClass } from './Modal';

export function AddFeatureDialog({ selection, onAdd, onClose }: {
  selection: Selection;
  onAdd: (name: string, type: string, strand: Strand) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState('misc_feature');
  const [strand, setStrand] = useState<Strand>(selection.strand);

  return (
    <Modal
      title="Add feature"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={name.trim() === ''}
            onClick={() => { onAdd(name.trim(), type, strand); onClose(); }}
          >
            Add
          </button>
        </>
      }
    >
      <p className="mb-3 opacity-65">
        {`Bases ${selection.start + 1}–${selection.end} (${selection.end - selection.start} bp).`}
      </p>
      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Name</span>
        <input className={inputClass} value={name} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Type</span>
        <select className={inputClass} value={type} onChange={(e) => setType(e.target.value)}>
          {['CDS', 'gene', 'promoter', 'terminator', 'rep_origin', 'RBS', 'primer_bind', 'protein_bind', 'misc_feature']
            .map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block opacity-65">Strand</span>
        <select className={inputClass} value={strand} onChange={(e) => setStrand(Number(e.target.value) as Strand)}>
          <option value={1}>forward</option>
          <option value={-1}>reverse</option>
        </select>
      </label>
    </Modal>
  );
}

export function AddPrimerDialog({ doc, selection, onAdd, onClose }: {
  doc: DnaSequence;
  selection: Selection;
  onAdd: (name: string, sequence: string) => void;
  onClose: () => void;
}) {
  const region = subsequence(doc, selection.start, selection.end);
  const [name, setName] = useState('');
  const [sequence, setSequence] = useState(region);

  return (
    <Modal
      title="Add primer"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={name.trim() === '' || sequence.trim() === ''}
            onClick={() => { onAdd(name.trim(), sequence.trim()); onClose(); }}
          >
            Add
          </button>
        </>
      }
    >
      <label className="mb-3 block">
        <span className="mb-1 block opacity-65">Name</span>
        <input className={inputClass} value={name} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1 block opacity-65">Sequence</span>
        <textarea
          className={`${inputClass} seq-mono h-24`}
          value={sequence}
          onChange={(e) => setSequence(e.target.value.toUpperCase())}
        />
      </label>
    </Modal>
  );
}

export function DesignPrimersDialog({ doc, selection, onAdd, onClose }: {
  doc: DnaSequence;
  selection: Selection | null;
  onAdd: (primers: Array<{ name: string; sequence: string }>) => void;
  onClose: () => void;
}) {
  // With nothing selected, offer to amplify the whole sequence.
  const region = selection ?? { start: 0, end: doc.seq.length, strand: 1 as Strand };
  const [targetTm, setTargetTm] = useState(60);
  const [minLength, setMinLength] = useState(18);
  const [maxLength, setMaxLength] = useState(30);
  const [prefix, setPrefix] = useState(doc.name.replace(/\s+/g, '_'));

  const pair = useMemo(
    () => designPrimerPair(doc, region.start, region.end, { targetTm, minLength, maxLength }),
    [doc, region.start, region.end, targetTm, minLength, maxLength],
  );

  const rows: Array<[string, PrimerCandidate]> = pair ? [['Forward', pair.forward], ['Reverse', pair.reverse]] : [];

  return (
    <Modal
      title="Design primers"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={!pair}
            onClick={() => {
              if (!pair) return;
              onAdd([
                { name: `${prefix}_F`, sequence: pair.forward.sequence },
                { name: `${prefix}_R`, sequence: pair.reverse.sequence },
              ]);
              onClose();
            }}
          >
            Add both primers
          </button>
        </>
      }
    >
      <p className="mb-3 opacity-65">
        {selection
          ? `A pair that amplifies bases ${formatBases(region.start + 1)}–${formatBases(region.end)} (${formatBases(region.end - region.start)} bp).`
          : `Nothing is selected, so this amplifies the whole of ${doc.name} (${formatBases(doc.seq.length)} bp). Select a region first to amplify part of it.`}
      </p>

      <div className="mb-3 grid grid-cols-3 gap-3">
        <label className="block">
          <span className="mb-1 block opacity-65">Melting temperature</span>
          <input
            className={inputClass}
            type="number"
            min={45}
            max={75}
            value={targetTm}
            onChange={(e) => setTargetTm(clamp(Number(e.target.value), 45, 75))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block opacity-65">Shortest</span>
          <input
            className={inputClass}
            type="number"
            min={15}
            max={maxLength}
            value={minLength}
            onChange={(e) => setMinLength(clamp(Number(e.target.value), 15, maxLength))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block opacity-65">Longest</span>
          <input
            className={inputClass}
            type="number"
            min={minLength}
            max={45}
            value={maxLength}
            onChange={(e) => setMaxLength(clamp(Number(e.target.value), minLength, 45))}
          />
        </label>
      </div>

      {pair ? (
        <>
          <table className="mb-3 w-full text-left">
            <thead>
              <tr className="opacity-65">
                <th className="py-1 pr-2 font-normal">Primer</th>
                <th className="py-1 pr-2 font-normal">Sequence (5′ to 3′)</th>
                <th className="py-1 pr-2 font-normal">Length</th>
                <th className="py-1 pr-2 font-normal">GC</th>
                <th className="py-1 font-normal">Tm</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, c]) => (
                <tr key={label} className="border-t border-current/10">
                  <td className="py-1 pr-2">{label}</td>
                  <td className="seq-mono py-1 pr-2 break-all">{c.sequence}</td>
                  <td className="py-1 pr-2">{c.length} nt</td>
                  <td className="py-1 pr-2">{(c.gc * 100).toFixed(0)}%</td>
                  <td className="py-1">{c.tm.toFixed(1)} °C</td>
                </tr>
              ))}
            </tbody>
          </table>

          <label className="mb-3 block">
            <span className="mb-1 block opacity-65">Name them</span>
            <input className={inputClass} value={prefix} onChange={(e) => setPrefix(e.target.value)} />
            <span className="mt-1 block text-[11px] opacity-55">{`Saved as ${prefix}_F and ${prefix}_R.`}</span>
          </label>

          {pair.warnings.length > 0 && (
            <ul className="list-disc pl-5 text-[11px] text-amber">
              {pair.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}
        </>
      ) : (
        <p className="text-coral">
          This region is too short, or has too many ambiguous bases, to design a pair for. Select at least
          {` ${minLength * 2} `}
          clear bases.
        </p>
      )}
    </Modal>
  );
}

const clamp = (value: number, low: number, high: number) =>
  Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value))) : low;

export function DetectFeaturesDialog({ doc, documents, onAdd, onClose }: {
  doc: DnaSequence;
  documents: DnaSequence[];
  onAdd: (features: Array<Omit<Feature, 'id'>>) => void;
  onClose: () => void;
}) {
  const [useOpenFiles, setUseOpenFiles] = useState(true);

  const hits = useMemo(() => {
    const library = useOpenFiles
      ? [...BUILTIN_PARTS, ...libraryFromDocuments(documents, doc.id)]
      : BUILTIN_PARTS;
    return detectParts(doc, library);
  }, [doc, documents, useOpenFiles]);

  const fresh = useMemo(() => hits.filter((h) => !h.alreadyPresent), [hits]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const keyOf = (h: AnnotationHit) => `${h.name}:${h.start}:${h.end}:${h.strand}`;

  // Everything newly found starts ticked, so the common case is one click.
  useEffect(() => setPicked(new Set(fresh.map(keyOf))), [fresh]);

  const toggle = (key: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const otherFiles = documents.filter((d) => d.id !== doc.id).length;

  return (
    <Modal
      title="Detect common features"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={picked.size === 0}
            onClick={() => {
              onAdd(
                fresh
                  .filter((h) => picked.has(keyOf(h)))
                  .map((h) => ({ name: h.name, type: h.type, start: h.start, end: h.end, strand: h.strand })),
              );
              onClose();
            }}
          >
            {`Add ${picked.size} feature${picked.size === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <p className="mb-3 opacity-65">
        Ligate knows standard promoters, recombinase sites and peptide tags. Peptide tags are matched
        by the amino acids they encode, so any choice of codons is found.
      </p>

      <label className="mb-3 flex items-center gap-2">
        <input type="checkbox" checked={useOpenFiles} onChange={() => setUseOpenFiles((v) => !v)} />
        <span>
          {otherFiles > 0
            ? `Also match against the features of the other ${otherFiles} open sequence${otherFiles === 1 ? '' : 's'}`
            : 'Also match against other open sequences (none are open)'}
        </span>
      </label>

      {hits.length === 0 ? (
        <p className="opacity-65">Nothing recognised in {doc.name}.</p>
      ) : (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="opacity-65">
                <th className="py-1 pr-2 font-normal" />
                <th className="py-1 pr-2 font-normal">Feature</th>
                <th className="py-1 pr-2 font-normal">Position</th>
                <th className="py-1 font-normal">Recognised as</th>
              </tr>
            </thead>
            <tbody>
              {hits.map((h) => {
                const key = keyOf(h);
                return (
                  <tr key={key} className="border-t border-current/10">
                    <td className="py-1 pr-2">
                      <input
                        type="checkbox"
                        checked={picked.has(key)}
                        disabled={h.alreadyPresent}
                        onChange={() => toggle(key)}
                      />
                    </td>
                    <td className="py-1 pr-2">
                      {h.name}
                      <span className="ml-1 opacity-50">{h.type}</span>
                    </td>
                    <td className="py-1 pr-2 whitespace-nowrap">
                      {`${formatBases(h.start + 1)}–${formatBases(h.end)} ${h.strand === 1 ? '→' : '←'}`}
                    </td>
                    <td className="py-1 opacity-60">
                      {h.alreadyPresent ? 'already annotated' : h.source}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

export function OrfDialog({ doc, onAdd, onSelect, onClose }: {
  doc: DnaSequence;
  onAdd: (features: Array<Omit<Feature, 'id'>>) => void;
  onSelect: (selection: Selection) => void;
  onClose: () => void;
}) {
  const [minAminoAcids, setMinAminoAcids] = useState(50);
  const [requireStart, setRequireStart] = useState(true);
  const orfs = useMemo(
    () => findOrfs(doc, { minAminoAcids, requireStart }),
    [doc, minAminoAcids, requireStart],
  );
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const keyOf = (o: Orf) => `${o.start}:${o.end}:${o.strand}`;

  const toggle = (key: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <Modal
      title="Open reading frames"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Close</button>
          <button
            className={primaryButtonClass}
            disabled={picked.size === 0}
            onClick={() => {
              onAdd(
                orfs
                  .filter((o) => picked.has(keyOf(o)))
                  .map((o, i) => ({
                    name: `ORF ${i + 1}`,
                    type: 'CDS',
                    start: o.start,
                    end: o.end,
                    strand: o.strand,
                  })),
              );
              onClose();
            }}
          >
            {`Add ${picked.size} as feature${picked.size === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <div className="mb-3 flex items-end gap-4">
        <label className="block">
          <span className="mb-1 block opacity-65">Shortest, in amino acids</span>
          <input
            className={inputClass}
            type="number"
            min={10}
            max={1000}
            value={minAminoAcids}
            onChange={(e) => setMinAminoAcids(Math.max(10, Math.round(Number(e.target.value)) || 10))}
          />
        </label>
        <label className="mb-2 flex items-center gap-2">
          <input type="checkbox" checked={requireStart} onChange={() => setRequireStart((v) => !v)} />
          <span>Must begin with ATG</span>
        </label>
      </div>

      {orfs.length === 0 ? (
        <p className="opacity-65">
          {`No reading frame of ${minAminoAcids} amino acids or more${requireStart ? ' beginning with ATG' : ''}.`}
        </p>
      ) : (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="opacity-65">
                <th className="py-1 pr-2 font-normal" />
                <th className="py-1 pr-2 font-normal">Position</th>
                <th className="py-1 pr-2 font-normal">Strand</th>
                <th className="py-1 pr-2 font-normal">Length</th>
                <th className="py-1 font-normal">Protein</th>
              </tr>
            </thead>
            <tbody>
              {orfs.map((o) => {
                const key = keyOf(o);
                return (
                  <tr key={key} className="border-t border-current/10">
                    <td className="py-1 pr-2">
                      <input type="checkbox" checked={picked.has(key)} onChange={() => toggle(key)} />
                    </td>
                    <td className="py-1 pr-2 whitespace-nowrap">
                      <button
                        className="underline decoration-dotted underline-offset-2 hover:text-teal"
                        onClick={() => onSelect({ start: o.start, end: o.end, strand: o.strand })}
                      >
                        {`${formatBases(o.start + 1)}–${formatBases(o.end)}`}
                      </button>
                    </td>
                    <td className="py-1 pr-2">{o.strand === 1 ? 'forward' : 'reverse'}</td>
                    <td className="py-1 pr-2 whitespace-nowrap">{`${formatBases(o.protein.replace('*', '').length)} aa`}</td>
                    <td className="seq-mono py-1 text-[11px] opacity-70">
                      {o.protein.length > 24 ? `${o.protein.slice(0, 24)}…` : o.protein}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

export function EnzymeSetDialog({ current, onChoose, onClose }: {
  current: Enzyme[];
  onChoose: (enzymes: Enzyme[]) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const chosen = useMemo(() => new Set(current.map((e) => e.name)), [current]);
  const [picked, setPicked] = useState<Set<string>>(chosen);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q ? ENZYMES.filter((e) => e.name.toLowerCase().includes(q) || e.site.includes(q.toUpperCase())) : ENZYMES;
    return pool.slice(0, 300);
  }, [query]);

  const toggle = (name: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <Modal
      title="Choose enzyme set"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={() => setPicked(new Set(COMMON_ENZYMES.map((e) => e.name)))}>
            Common cutters
          </button>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            onClick={() => {
              onChoose(ENZYMES.filter((e) => picked.has(e.name)));
              onClose();
            }}
          >
            {`Use ${picked.size} enzyme${picked.size === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <input
        className={`${inputClass} mb-3`}
        placeholder="Search by name or recognition site"
        value={query}
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="grid grid-cols-2 gap-x-4">
        {matches.map((e) => (
          <li key={e.name}>
            <label className="flex cursor-pointer items-center gap-2 py-0.5">
              <input type="checkbox" checked={picked.has(e.name)} onChange={() => toggle(e.name)} />
              <span className="font-medium">{e.name}</span>
              <span className="seq-mono opacity-55">{e.site}</span>
            </label>
          </li>
        ))}
      </ul>
      {matches.length === 300 && <p className="mt-2 opacity-45">Showing the first 300 matches.</p>}
    </Modal>
  );
}

export function RestrictionCloneDialog({ documents, activeId, onDone, onClose }: {
  documents: DnaSequence[];
  activeId: string;
  onDone: (result: DnaSequence, note: string) => void;
  onClose: () => void;
}) {
  const [vectorId, setVectorId] = useState(activeId);
  const [insertId, setInsertId] = useState(documents.find((d) => d.id !== activeId)?.id ?? '');
  const [first, setFirst] = useState('EcoRI');
  const [second, setSecond] = useState('BamHI');
  const [name, setName] = useState('pProduct');
  const [error, setError] = useState<string | null>(null);

  const vector = documents.find((d) => d.id === vectorId);
  const insert = documents.find((d) => d.id === insertId);
  const enzymes = [enzymeByName(first), enzymeByName(second)].filter((e): e is Enzyme => e !== undefined);
  const ready = vector !== undefined && insert !== undefined && enzymes.length > 0 && vector.id !== insert.id;

  const run = () => {
    if (!vector || !insert) return;
    const outcome = restrictionClone(vector, insert, enzymes, name.trim() || 'pProduct');
    if (!outcome) {
      setError('No insert fragment has ends that fit the vector. Check that both enzymes cut each sequence.');
      return;
    }
    onDone(outcome.result, outcome.note);
    onClose();
  };

  return (
    <Modal
      title="Restriction cloning"
      onClose={onClose}
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button className={primaryButtonClass} disabled={!ready} onClick={run}>Clone</button>
        </>
      }
    >
      <p className="mb-3 opacity-65">
        Both sequences are cut with the chosen enzymes. The largest vector piece becomes the backbone, and the
        insert is placed in whichever orientation its ends allow.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block opacity-65">Vector</span>
          <select className={inputClass} value={vectorId} onChange={(e) => setVectorId(e.target.value)}>
            {documents.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block opacity-65">Insert</span>
          <select className={inputClass} value={insertId} onChange={(e) => setInsertId(e.target.value)}>
            <option value="">Choose a sequence</option>
            {documents.filter((d) => d.id !== vectorId).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block opacity-65">First enzyme</span>
          <input className={inputClass} value={first} onChange={(e) => setFirst(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block opacity-65">Second enzyme</span>
          <input className={inputClass} value={second} onChange={(e) => setSecond(e.target.value)} />
        </label>
      </div>
      <label className="mt-3 block">
        <span className="mb-1 block opacity-65">Name for the product</span>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {documents.length < 2 && (
        <p className="mt-3 text-coral">Open a second sequence to use as the insert.</p>
      )}
      {error && <p className="mt-3 text-coral">{error}</p>}
    </Modal>
  );
}
