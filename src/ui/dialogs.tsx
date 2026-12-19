import { useMemo, useState } from 'react';
import { COMMON_ENZYMES, ENZYMES, type Enzyme, enzymeByName } from '../core/enzymes';
import { restrictionClone } from '../core/cloning';
import { subsequence } from '../core/sequence';
import type { DnaSequence, Strand } from '../core/types';
import type { Selection } from '../state/store';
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
