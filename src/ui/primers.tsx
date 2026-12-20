import {RepositoryDestination} from './RepositoryContext';
import { useMemo, useState } from 'react';
import { COMMON_ENZYMES, enzymeByName } from '../core/enzymes';
import { oligosToCsv, oligosToPrimers, parseOligoTable } from '../core/oligos';
import { designPrimerPair, findBindings, meltingTemp, type PrimerCandidate } from '../core/primers';
import { gcContent, normalizeSeq } from '../core/sequence';
import { sortByName } from '../core/sort';
import type { DnaSequence, Primer, Strand } from '../core/types';
import type { Selection } from '../state/store';
import { formatBases } from './geometry';
import Modal, { buttonClass, inputClass, primaryButtonClass } from './Modal';

/** A 5' tail added in front of the part of the primer that anneals. */
interface Tail {
  /** A restriction site to add, by enzyme name, or '' for none. */
  enzyme: string;
  /** Extra bases in front of the site, so the enzyme has somewhere to sit. */
  spacer: string;
  /** Anything else the person wants in front, such as an overhang. */
  extra: string;
}

const EMPTY_TAIL: Tail = { enzyme: '', spacer: 'AAAA', extra: '' };

function tailBases(tail: Tail): string {
  const site = tail.enzyme === '' ? '' : enzymeByName(tail.enzyme)?.site ?? '';
  return `${tail.extra}${tail.enzyme === '' ? '' : tail.spacer}${site}`.toUpperCase().replace(/[^ACGTRYSWKMBDHVN]/g, '');
}

type Step = 'region' | 'conditions' | 'review';

const STEP_TITLES: Record<Step, string> = {
  region: '1. What to amplify',
  conditions: '2. Conditions and tails',
  review: '3. Review and save',
};

/**
 * The guided way to make a primer pair: pick the region, set the conditions
 * and any 5' tails, then look at what you are about to order before saving it.
 */
export function PrimerWizard({ doc, selection, onClose, onAdd }: {
  doc: DnaSequence;
  selection: Selection | null;
  onClose: () => void;
  onAdd: (primers: Array<{ name: string; sequence: string; notes?: string }>, alsoToLibrary: boolean) => void;
}) {
  const [step, setStep] = useState<Step>('region');
  const [source, setSource] = useState<string>(selection ? 'selection' : 'whole');
  const [targetTm, setTargetTm] = useState(60);
  const [minLength, setMinLength] = useState(18);
  const [maxLength, setMaxLength] = useState(30);
  const [forwardTail, setForwardTail] = useState<Tail>(EMPTY_TAIL);
  const [reverseTail, setReverseTail] = useState<Tail>(EMPTY_TAIL);
  const [prefix, setPrefix] = useState(doc.name.replace(/\s+/g, '_'));
  const [toLibrary, setToLibrary] = useState(true);

  const region = useMemo(() => {
    if (source === 'selection' && selection) return { start: selection.start, end: selection.end };
    if (source.startsWith('feature:')) {
      const feature = doc.features.find((f) => f.id === source.slice('feature:'.length));
      if (feature) return { start: feature.start, end: feature.end };
    }
    return { start: 0, end: doc.seq.length };
  }, [source, selection, doc]);

  const pair = useMemo(
    () => designPrimerPair(doc, region.start, region.end, { targetTm, minLength, maxLength }),
    [doc, region.start, region.end, targetTm, minLength, maxLength],
  );

  const forward = pair ? `${tailBases(forwardTail)}${pair.forward.sequence}` : '';
  const reverse = pair ? `${tailBases(reverseTail)}${pair.reverse.sequence}` : '';

  const next: Record<Step, Step | null> = { region: 'conditions', conditions: 'review', review: null };
  const back: Record<Step, Step | null> = { region: null, conditions: 'region', review: 'conditions' };

  return (
    <Modal
      title={`Primer wizard \u2014 ${STEP_TITLES[step]}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          {back[step] && (
            <button className={buttonClass} onClick={() => setStep(back[step] as Step)}>Back</button>
          )}
          {next[step] ? (
            <button className={primaryButtonClass} onClick={() => setStep(next[step] as Step)}>Next</button>
          ) : (
            <button
              className={primaryButtonClass}
              disabled={!pair}
              onClick={() => {
                if (!pair) return;
                const note = `Amplifies ${doc.name} ${region.start + 1}\u2013${region.end}.`;
                onAdd([
                  { name: `${prefix}_F`, sequence: forward, notes: note },
                  { name: `${prefix}_R`, sequence: reverse, notes: note },
                ], toLibrary);
                onClose();
              }}
            >
              Save both primers
            </button>
          )}
        </>
      }
    >
      {step === 'region' && (
        <>
          <label className="mb-3 block">
            <span className="mb-1 block opacity-65">Amplify</span>
            <select className={inputClass} value={source} onChange={(e) => setSource(e.target.value)}>
              {selection && (
                <option value="selection">
                  {`The selection, bases ${selection.start + 1}\u2013${selection.end}`}
                </option>
              )}
              <option value="whole">{`The whole of ${doc.name}, ${formatBases(doc.seq.length)} bp`}</option>
              {doc.features.map((f) => (
                <option key={f.id} value={`feature:${f.id}`}>
                  {`${f.name}, bases ${f.start + 1}\u2013${f.end}`}
                </option>
              ))}
            </select>
          </label>
          <p className="opacity-65">
            {`The product will be ${formatBases(region.end - region.start)} bp, from base ${region.start + 1} to base ${region.end}.`}
          </p>
        </>
      )}

      {step === 'conditions' && (
        <>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <Number label="Melting temperature" value={targetTm} min={45} max={75} onChange={setTargetTm} />
            <Number label="Shortest" value={minLength} min={15} max={maxLength} onChange={setMinLength} />
            <Number label="Longest" value={maxLength} min={minLength} max={45} onChange={setMaxLength} />
          </div>
          <TailFields label="Forward primer 5′ tail" tail={forwardTail} onChange={setForwardTail} />
          <TailFields label="Reverse primer 5′ tail" tail={reverseTail} onChange={setReverseTail} />
          <p className="opacity-60">
            A tail is added in front of the bases that anneal, so it does not change where the primer binds.
            The spacer sits outside the site, because most enzymes cut poorly at the very end of a fragment.
          </p>
        </>
      )}

      {step === 'review' && (
        pair ? (
          <>
            <table className="mb-3 w-full text-left">
              <thead>
                <tr className="opacity-65">
                  <th className="py-1 pr-2 font-normal">Primer</th>
                  <th className="py-1 pr-2 font-normal">Sequence (5′ to 3′)</th>
                  <th className="py-1 pr-2 font-normal">Length</th>
                  <th className="py-1 pr-2 font-normal">GC</th>
                  <th className="py-1 font-normal">Tm of the annealing part</th>
                </tr>
              </thead>
              <tbody>
                {([['Forward', forward, pair.forward], ['Reverse', reverse, pair.reverse]] as Array<[string, string, PrimerCandidate]>)
                  .map(([label, full, candidate]) => (
                    <tr key={label} className="border-t border-current/10">
                      <td className="py-1 pr-2">{label}</td>
                      <td className="seq-mono py-1 pr-2 break-all">
                        {full.length > candidate.sequence.length && (
                          <span className="text-amber">{full.slice(0, full.length - candidate.sequence.length)}</span>
                        )}
                        {candidate.sequence}
                      </td>
                      <td className="py-1 pr-2">{full.length} nt</td>
                      <td className="py-1 pr-2">{(gcContent(full) * 100).toFixed(0)}%</td>
                      <td className="py-1">{candidate.tm.toFixed(1)} °C</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="mb-3 opacity-65">
              {`Product ${formatBases(pair.productLength)} bp. The tails add ${forward.length - pair.forward.sequence.length + reverse.length - pair.reverse.sequence.length} bases to the ends.`}
            </p>
            <label className="mb-3 block">
              <span className="mb-1 block opacity-65">Name them</span>
              <input className={inputClass} value={prefix} onChange={(e) => setPrefix(e.target.value)} />
              <span className="mt-1 block text-[11px] opacity-55">{`Saved as ${prefix}_F and ${prefix}_R.`}</span>
            </label>
            <label className="mb-3 flex items-center gap-2">
              <input type="checkbox" checked={toLibrary} onChange={(e) => setToLibrary(e.target.checked)} />
              <span>Also keep them in the primer repository</span>
            </label>
            <RepositoryDestination enabled={toLibrary}/>
            {pair.warnings.length > 0 && (
              <ul className="list-disc pl-5 text-[11px] text-amber">
                {pair.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
          </>
        ) : (
          <p className="text-coral">
            {`This region is too short, or has too many ambiguous bases, to design a pair for. Choose at least ${minLength * 2} clear bases.`}
          </p>
        )
      )}
    </Modal>
  );
}

function Number({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (n: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block opacity-65">{label}</span>
      <input
        className={inputClass}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, globalThis.Number(e.target.value))))}
      />
    </label>
  );
}

function TailFields({ label, tail, onChange }: { label: string; tail: Tail; onChange: (t: Tail) => void }) {
  const bases = tailBases(tail);
  return (
    <fieldset className="mb-3 rounded border border-current/15 p-3">
      <legend className="px-1 opacity-65">{label}</legend>
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="mb-1 block opacity-65">Restriction site</span>
          <select className={inputClass} value={tail.enzyme} onChange={(e) => onChange({ ...tail, enzyme: e.target.value })}>
            <option value="">None</option>
            {COMMON_ENZYMES.map((enzyme) => (
              <option key={enzyme.name} value={enzyme.name}>{`${enzyme.name} (${enzyme.site})`}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block opacity-65">Spacer</span>
          <input className={`${inputClass} font-mono`} value={tail.spacer}
                 onChange={(e) => onChange({ ...tail, spacer: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block opacity-65">Anything else in front</span>
          <input className={`${inputClass} font-mono`} value={tail.extra}
                 onChange={(e) => onChange({ ...tail, extra: e.target.value })} />
        </label>
      </div>
      <p className="mt-2 opacity-60">{bases === '' ? 'No tail.' : `Tail: ${bases} (${bases.length} bases).`}</p>
    </fieldset>
  );
}

/** Read a pasted or uploaded table of primers into the repository. */
export function ImportOligosDialog({ onClose, onImport }: {
  onClose: () => void;
  onImport: (primers: Primer[]) => void;
}) {
  const [text, setText] = useState('');
  const table = useMemo(() => parseOligoTable(text), [text]);

  return (
    <Modal
      title="Import primers"
      onClose={onClose}
      wide
      footer={
        <>
          <button className={buttonClass} onClick={onClose}>Cancel</button>
          <button
            className={primaryButtonClass}
            disabled={table.rows.length === 0}
            onClick={() => { onImport(oligosToPrimers(table.rows)); onClose(); }}
          >
            {`Import ${table.rows.length} primer${table.rows.length === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <RepositoryDestination/>
      <p className="mb-3 opacity-65">
        Paste a table of primers, or drop a .csv or .tsv file below. Copying cells straight out of
        Excel or Google Sheets works, because a spreadsheet pastes as tab-separated text. A header
        row naming the columns is used when there is one.
      </p>
      <textarea
        className={`${inputClass} h-40 font-mono`}
        aria-label="Primer table"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onDrop={async (e) => {
          const file = e.dataTransfer.files[0];
          if (file) { e.preventDefault(); setText(await file.text()); }
        }}
        placeholder={'Name,Sequence,Notes\nM13 fwd,GTAAAACGACGGCCAGT,sequencing'}
      />
      {text.trim() !== '' && (
        <div className="mt-3">
          {table.columns && (
            <p className="mb-2 opacity-65">
              {`Reading names from ${table.columns.name} and sequences from ${table.columns.sequence}.`}
            </p>
          )}
          {table.rows.length > 0 && (
            <table className="w-full text-left">
              <thead className="opacity-60">
                <tr><th className="py-1 font-normal">Name</th><th className="font-normal">Sequence</th><th className="font-normal">Length</th><th className="font-normal">Tm</th></tr>
              </thead>
              <tbody>
                {table.rows.slice(0, 12).map((row, i) => (
                  <tr key={i} className="border-t border-current/10">
                    <td className="py-1">{row.name}</td>
                    <td className="seq-mono break-all">{row.sequence}</td>
                    <td>{row.sequence.length} nt</td>
                    <td>{meltingTemp(row.sequence).toFixed(1)} °C</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {table.rows.length > 12 && (
            <p className="mt-1 opacity-55">{`…and ${table.rows.length - 12} more.`}</p>
          )}
          {table.problems.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-amber">
              {table.problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}

/**
 * The repository: one table for the whole app, a row per primer. Rows are
 * kept in the order a person reads names, so oBLR215 sits between oBLR214
 * and oBLR216 whenever it was added. A name or a sequence can be corrected
 * here and every map using that primer follows, because it is the same
 * primer rather than a copy. A table of primers can be dropped straight on.
 */
export function PrimerLibrary({ doc, oligos, onUse, onChange, onRemove, onAdd, onImportText, onExport, onSelect }: {
  doc: DnaSequence | null;
  oligos: Primer[];
  onUse: (oligoId: string) => void;
  onChange: (id: string, changes: { name?: string; sequence?: string }) => void;
  onRemove: (id: string) => void;
  onAdd: (name: string, sequence: string) => void;
  onImportText: (text: string) => void;
  onExport: () => void;
  onSelect: (selection: Selection) => void;
}) {
  const [query, setQuery] = useState('');
  const [showAdded, setShowAdded] = useState(true);
  const [draftName, setDraftName] = useState('');
  const [draftSequence, setDraftSequence] = useState('');
  const [dropping, setDropping] = useState(false);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matching = oligos.filter(
      (o) => o.name.toLowerCase().includes(needle) || o.sequence.toLowerCase().includes(needle),
    );
    return sortByName(matching, (o) => o.name);
  }, [oligos, query]);

  const bindings = useMemo(() => (doc ? findBindings(doc, shown) : []), [doc, shown]);
  const cleanDraft = normalizeSeq(draftSequence).replace(/U/g, 'T');

  const add = () => {
    if (cleanDraft === '') return;
    onAdd(draftName.trim() === '' ? `Oligo ${oligos.length + 1}` : draftName.trim(), cleanDraft);
    setDraftName('');
    setDraftSequence('');
  };

  return (
    <section
      className={`border-t border-current/10 ${dropping ? 'bg-teal/10' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={() => setDropping(false)}
      onDrop={async (e) => {
        const file = e.dataTransfer.files[0];
        setDropping(false);
        if (!file) return;
        e.preventDefault();
        e.stopPropagation();
        onImportText(await file.text());
      }}
    >
      <header className="flex flex-wrap items-center gap-2 px-3 py-2">
        <h2 className="font-medium">Primer repository</h2>
        <span className="opacity-55">{`${oligos.length} kept`}</span>
        <input
          className="ml-auto w-40 rounded border border-current/15 bg-transparent px-2 py-1 text-[12px] outline-none focus:border-teal"
          placeholder="Search primers"
          aria-label="Search primers"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          className="rounded border border-current/20 px-2 py-1 text-[12px] hover:bg-current/10"
          onClick={() => setShowAdded((on) => !on)}
        >
          {showAdded ? 'Hide dates' : 'Show dates'}
        </button>
        <button
          className="rounded border border-current/20 px-2 py-1 text-[12px] hover:bg-current/10 disabled:opacity-40"
          disabled={oligos.length === 0}
          onClick={onExport}
        >
          Export CSV
        </button>
      </header>

      <table className="w-full text-[12px]">
        <thead>
          <tr className="opacity-60">
            <th className="px-3 py-1 text-left font-medium">Name</th>
            <th className="px-3 py-1 text-left font-medium">Sequence</th>
            <th className="px-3 py-1 text-left font-medium">Length</th>
            <th className="px-3 py-1 text-left font-medium">Tm</th>
            {showAdded && <th className="px-3 py-1 text-left font-medium">Added</th>}
            <th className="px-3 py-1 text-left font-medium">On this sequence</th>
            <th className="px-3 py-1" />
          </tr>
        </thead>
        <tbody>
          {shown.map((primer) => {
            const hits = bindings.filter((b) => b.primerId === primer.id);
            const already = doc?.primers.some((p) => p.oligoId === primer.id || p.sequence === primer.sequence) ?? false;
            return (
              <tr key={primer.id} className="border-t border-current/10 hover:bg-current/5">
                <td className="px-1 py-1">
                  <input
                    className="w-full bg-transparent px-2 py-0.5 outline-none focus:bg-teal/10"
                    aria-label={`Name of ${primer.name}`}
                    value={primer.name}
                    onChange={(e) => onChange(primer.id, { name: e.target.value })}
                  />
                </td>
                <td className="px-1 py-1">
                  <input
                    className="seq-mono w-full bg-transparent px-2 py-0.5 outline-none focus:bg-teal/10"
                    aria-label={`Sequence of ${primer.name}`}
                    value={primer.sequence}
                    onChange={(e) => onChange(primer.id, { sequence: normalizeSeq(e.target.value).replace(/U/g, 'T') })}
                  />
                </td>
                <td className="px-3 py-1 whitespace-nowrap">{primer.sequence.length} nt</td>
                <td className="px-3 py-1 whitespace-nowrap">{meltingTemp(primer.sequence).toFixed(1)} °C</td>
                {showAdded && (
                  <td className="px-3 py-1 whitespace-nowrap opacity-70">{formatAdded(primer.addedAt)}</td>
                )}
                <td className="px-3 py-1">
                  {hits.length === 0 ? (
                    <span className="opacity-50">no site</span>
                  ) : (
                    hits.map((b, i) => (
                      <button
                        key={i}
                        className="mr-2 underline decoration-dotted underline-offset-2 hover:text-teal"
                        onClick={() => onSelect({ start: b.start, end: b.end, strand: b.strand as Strand })}
                      >
                        {`${formatBases(b.start + 1)} ${b.strand === 1 ? '\u2192' : '\u2190'}`}
                      </button>
                    ))
                  )}
                </td>
                <td className="px-3 py-1 text-right whitespace-nowrap">
                  <button
                    className="mr-2 underline decoration-dotted underline-offset-2 hover:text-teal disabled:no-underline disabled:opacity-40"
                    disabled={doc === null || already}
                    onClick={() => onUse(primer.id)}
                  >
                    {already ? 'on the sequence' : 'add to sequence'}
                  </button>
                  <button className="opacity-45 hover:opacity-100" aria-label={`Remove ${primer.name}`}
                          onClick={() => onRemove(primer.id)}>
                    ×
                  </button>
                </td>
              </tr>
            );
          })}

          <tr className="border-t border-current/10">
            <td className="px-1 py-1">
              <input
                className="w-full bg-transparent px-2 py-0.5 outline-none focus:bg-teal/10"
                placeholder="New primer name"
                aria-label="New primer name"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
              />
            </td>
            <td className="px-1 py-1">
              <input
                className="seq-mono w-full bg-transparent px-2 py-0.5 outline-none focus:bg-teal/10"
                placeholder="Paste its bases"
                aria-label="New primer sequence"
                value={draftSequence}
                onChange={(e) => setDraftSequence(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
              />
            </td>
            <td className="px-3 py-1 opacity-55">{cleanDraft.length > 0 ? `${cleanDraft.length} nt` : ''}</td>
            <td className="px-3 py-1 opacity-55">
              {cleanDraft.length > 7 ? `${meltingTemp(cleanDraft).toFixed(1)} °C` : ''}
            </td>
            {showAdded && <td />}
            <td />
            <td className="px-3 py-1 text-right">
              <button
                className="underline decoration-dotted underline-offset-2 hover:text-teal disabled:no-underline disabled:opacity-40"
                disabled={cleanDraft === ''}
                onClick={add}
              >
                add
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      {oligos.length === 0 && (
        <p className="px-3 py-2 opacity-60">
          Type a primer into the last row, or drop a .csv or .tsv file of names and sequences anywhere on this table.
          Columns are worked out from the header, or from which one holds bases.
        </p>
      )}
    </section>
  );
}

function formatAdded(iso: string | undefined): string {
  if (iso === undefined) return '\u2014';
  const when = new Date(iso);
  return globalThis.Number.isNaN(when.getTime()) ? '\u2014' : when.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export { oligosToCsv };
