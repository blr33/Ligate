import { useMemo, useState } from 'react';
import type { CutSite } from '../core/enzymes';
import { groupByEnzyme, overhangKind } from '../core/enzymes';
import {meltingTemp} from '../core/primers';
import {displaySites,type DisplaySite} from './primerSites';
import { gcContent, subsequence } from '../core/sequence';
import type { DnaSequence } from '../core/types';
import { featureColor } from '../core/types';
import type { Selection } from '../state/store';
import { CODING_TYPES } from './SequenceView';
import { formatBases } from './geometry';

const th = 'px-3 py-1.5 text-left font-medium opacity-60 border-b border-current/15';
const td = 'px-3 py-1.5 border-b border-current/10';

interface Common {
  doc: DnaSequence;
  onSelect: (selection: Selection | null, extend?: boolean) => void;
}

export function EnzymesTable({ doc, cutSites, onlyUniqueCutters, onSelect }: Common & {
  cutSites: CutSite[];
  onlyUniqueCutters: boolean;
}) {
  const rows = useMemo(() => {
    const grouped = [...groupByEnzyme(cutSites).entries()]
      .filter(([, list]) => !onlyUniqueCutters || list.length === 1)
      .sort(([a], [b]) => a.localeCompare(b));
    return grouped;
  }, [cutSites, onlyUniqueCutters]);

  if (rows.length === 0) {
    return <Empty>No enzyme sites to show. Try turning off “unique cutters only”.</Empty>;
  }

  return (
    <Scroll>
      <table className="w-full text-[12px]">
        <thead>
          <tr>
            <th className={th}>Enzyme</th>
            <th className={th}>Site</th>
            <th className={th}>Ends</th>
            <th className={th}>Cuts</th>
            <th className={th}>Positions</th>
            <th className={th}>Suppliers</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, list]) => {
            const first = list[0] as CutSite;
            return (
              <tr key={name} className="hover:bg-current/5">
                <td className={`${td} font-medium`}>{name}</td>
                <td className={`${td} seq-mono`}>{first.enzyme.site}</td>
                <td className={td}>{overhangKind(first.enzyme)}</td>
                <td className={td}>{list.length}</td>
                <td className={td}>
                  {list.slice(0, 6).map((site) => (
                    <button
                      key={site.topCut}
                      className="mr-2 underline decoration-dotted underline-offset-2 hover:text-teal"
                      onClick={e => onSelect({ start: site.siteStart, end: Math.min(doc.seq.length, site.siteStart + site.enzyme.size), strand: site.strand }, e.shiftKey)}
                    >
                      {formatBases(site.topCut + 1)}
                    </button>
                  ))}
                  {list.length > 6 ? `+${list.length - 6} more` : null}
                </td>
                <td className={`${td} opacity-60`} title={first.enzyme.suppliers.join(', ')}>
                  {first.enzyme.suppliers.length}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Note>{`${rows.length} enzyme${rows.length === 1 ? '' : 's'} shown. Supplier counts come from REBASE.`}</Note>
    </Scroll>
  );
}

export function FeaturesTable({ doc, onSelect, onRemove, hidden, toggleHidden }: Common & { hidden:Set<string>; toggleHidden:(id:string)=>void; onRemove: (id: string) => void }) {
  const [query,setQuery] = useState('');
  const [translations,setTranslations] = useState(false);
  const visibilityKey = (id:string) => (translations?'translation/':'')+doc.id+'/'+id;
  const [filter,setFilter] = useState('');
  const available = translations ? doc.features.filter(f=>!f.translationDeleted && CODING_TYPES.has(f.type)) : doc.features;
  const types = [...new Set(available.map(f=>f.type))].sort();
  const active = types.includes(filter) ? filter : '';
  if (doc.features.length === 0) return <Empty>No annotations yet. Select bases on the sequence, then Create annotation.</Empty>;
  return (
    <Scroll>
      <div className="flex flex-wrap items-center gap-2 p-2">
        <input type="search" aria-label="Find annotation" className="w-32 flex-1 rounded border border-current/20 px-2 py-1"
          value={query} placeholder="Find by name" onChange={e=>setQuery(e.target.value)}/>
        <button aria-pressed={translations} className="rounded border border-current/20 px-2 py-1 aria-pressed:bg-teal/20"
          onClick={()=>{setTranslations(!translations);setFilter('');}}>Translations</button>
      <select className="max-w-36 rounded border border-current/20 px-2 py-1" aria-label="Annotation type filter"
        value={active} onChange={e=>setFilter(e.target.value)}>
        <option value="">All annotations</option>
        {types.map(t=><option key={t} value={t}>{t==='rep_origin'?'Origin (rep_origin)':t}</option>)}
      </select>
      </div>
      <table className="w-full text-[12px]">
        <thead>
          <tr>
            <th className={th}>Name</th>
            <th className={th}>Type</th>
            <th className={th}>Range</th>
            <th className={th}>Visible</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody>
          {available.filter(f=>(!active || f.type===active)
            && f.name.toLowerCase().includes(query.trim().toLowerCase())).map((f) => (
            <tr
              key={f.id}
              data-translation-row={translations ? f.id : undefined}
              className="cursor-pointer hover:bg-current/5"
              onClick={e => onSelect({ start: f.start, end: f.end, strand: f.strand }, e.shiftKey)}
            >
              <td className={td}>
                <span className="mr-2 inline-block h-2 w-2 rounded-full align-middle" style={{ background: featureColor(f) }} />
                {f.name}
              </td>
              <td className={`${td} opacity-70`}>{f.type}</td>
              <td className={td} title={formatBases(f.end-f.start+(f.end<f.start?doc.seq.length:0))+' bp'}>
                {formatBases(f.start+1)}–{formatBases(f.end)} {f.strand===1?'→':'←'}
              </td>
              <td className={td} aria-label="Visibility">
                <input aria-label={'Show '+f.name} type="checkbox" disabled={translations && hidden.has(doc.id+'/'+f.id)}
                  checked={!hidden.has(visibilityKey(f.id)) && !hidden.has(doc.id+'/'+f.id)}
                  onClick={e=>e.stopPropagation()} onChange={()=>toggleHidden(visibilityKey(f.id))}/>
              </td>
              <td className={td}>
                {!translations && <button
                  className="opacity-50 hover:text-coral hover:opacity-100"
                  onClick={(e) => { e.stopPropagation(); onRemove(f.id); }}
                >
                  Delete
                </button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Scroll>
  );
}

export function PrimersTable({ doc, onSelect, onRemove, onDesign }: Common & {
  onRemove: (id: string) => void;
  /** Leave out when the panel's own Create button offers primer design. */
  onDesign?: () => void;
}) {
  const bindings = useMemo(() => displaySites(doc), [doc]);
  if (doc.primers.length === 0) {
    return (
      <Empty>
        <p>No primers yet.</p>
        <p className="mt-1">Select bases on the sequence, then Create › Forward primer or Reverse primer.</p>
        {onDesign && (
          <button
            className="mt-3 rounded bg-navy px-3 py-1.5 text-white dark:bg-teal dark:text-navy"
            onClick={onDesign}
          >
            Design primers…
          </button>
        )}
      </Empty>
    );
  }
  return (
    <Scroll>
      <div className="flex items-center justify-between px-3 py-2">
        <span className="opacity-60">{`${doc.primers.length} primer${doc.primers.length === 1 ? '' : 's'}`}</span>
        {onDesign && (
          <button
            className="rounded bg-navy px-2.5 py-1 text-[12px] text-white dark:bg-teal dark:text-navy"
            onClick={onDesign}
          >
            Design primers…
          </button>
        )}
      </div>
      <table className="w-full text-[12px]">
        <thead>
          <tr>
            <th className={th}>Name</th>
            <th className={th}>Sequence</th>
            <th className={th}>Length</th>
            <th className={th}>GC</th>
            <th className={th}>Tm</th>
            <th className={th}>Binds</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody>
          {doc.primers.map((p) => {
            const hits = bindings.filter((b) => b.primerId === p.id);
            const first = hits[0];
            return (
              <tr key={p.id} data-attached-primer={p.id} className="hover:bg-current/5">
                <td className={td}>
                  {first ? (
                    <button id={`primer-row-${p.id}`} className="cursor-pointer whitespace-nowrap text-left hover:underline focus:bg-teal/20"
                      title={hits.length === 1 ? describeBinding(first) : 'Select first site. Use Binds to choose another.'}
                      onClick={e => onSelect({ start: first.start, end: first.end, strand: first.strand }, e.shiftKey)}>
                      {p.name}
                    </button>
                  ) : p.name}
                </td>
                <td className={`${td} seq-mono`}>{p.sequence}</td>
                <td className={td}>{p.sequence.length} nt</td>
                <td className={td}>{(gcContent(p.sequence) * 100).toFixed(0)}%</td>
                <td className={td}>{meltingTemp(p.sequence).toFixed(1)} °C</td>
                <td className={td}>
                  {hits.length === 0 ? (
                    <span className="opacity-50">no site</span>
                  ) : (
                    hits.map((b, i) => (
                      <button
                        key={i}
                        className="mr-2 underline decoration-dotted underline-offset-2 hover:text-teal"
                        title={describeBinding(b)}
                        onClick={e => onSelect({ start: b.start, end: b.end, strand: b.strand }, e.shiftKey)}
                      >
                        {`${formatBases(b.start + 1)} ${b.strand === 1 ? '→' : '←'}`}
                        {b.mismatches > 0 && <span className="ml-1 text-amber">{`${b.mismatches}✕`}</span>}
                      </button>
                    ))
                  )}
                </td>
                <td className={td}>
                  <button className="opacity-50 hover:text-coral hover:opacity-100" onClick={() => onRemove(p.id)}>
                    Detach
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Note>
        Melting temperatures use nearest-neighbour thermodynamics at 50 mM salt. A number beside a
        site counts differences from the template. Manually placed annotations show the selected coordinates.
      </Note>
    </Scroll>
  );
}

export function HistoryList({ doc }: { doc: DnaSequence }) {
  if (doc.history.length === 0) {
    return <Empty>Nothing recorded yet. Cloning steps appear here with the construct they produced.</Empty>;
  }
  return (
    <Scroll>
      <ol className="p-4">
        {doc.history.map((step, i) => (
          <li key={step.id} className="relative mb-4 border-l border-current/20 pl-5">
            <span className="absolute top-1 -left-[5px] h-2.5 w-2.5 rounded-full bg-teal" />
            <div className="text-[11px] uppercase tracking-wide opacity-50">{step.kind.replace(/-/g, ' ')}</div>
            <div className="mt-0.5">{step.description}</div>
            <div className="mt-0.5 text-[11px] opacity-45">
              {new Date(step.at).toLocaleString()} {i === doc.history.length - 1 ? '· most recent' : ''}
            </div>
          </li>
        ))}
      </ol>
    </Scroll>
  );
}

/**
 * The bar along the bottom, as Benchling draws it: the length of the whole
 * sequence, then the start, end, length, GC and melting temperature of what is
 * selected. With nothing selected it shows where the cursor sits.
 */
export function SelectionBar({ doc, selection, cursor, onReveal }: {
  onReveal: () => void;
  doc: DnaSequence;
  selection: Selection | null;
  cursor?: number | null;
}) {
  const fields: Array<[string, string]> = [['Bases', formatBases(doc.seq.length)]];

  if (selection) {
    const length = selection.end - selection.start;
    const region = subsequence(doc, selection.start, selection.end);
    fields.push(
      ['Start', formatBases(selection.start + 1)],
      ['End', formatBases(selection.end)],
      ['Length', formatBases(length)],
      ['GC', `${(gcContent(region) * 100).toFixed(2)}%`],
      ['Melting temp', `${meltingTemp(region).toFixed(1)} \u00B0C`],
    );
  } else {
    fields.push(
      ['Position', cursor === null || cursor === undefined ? '\u2014' : formatBases(Math.min(cursor, doc.seq.length) + 1)],
      ['Topology', doc.topology],
      ['GC', `${(gcContent(doc.seq) * 100).toFixed(2)}%`],
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-5 gap-y-0.5">
      {fields.map(([label, value]) => (
        selection && (label === 'Start' || label === 'End') ? (
          <button key={label} className="cursor-pointer hover:underline" title="Show selection in sequence" onClick={onReveal}>
            <span className="mr-1.5 text-[10px] font-medium uppercase tracking-[0.07em] opacity-50">{label}</span>
            <span className="tabular-nums">{value}</span>
          </button>
        ) : <span key={label}>
          <span className="mr-1.5 text-[10px] font-medium uppercase tracking-[0.07em] opacity-50">{label}</span>
          <span className="tabular-nums">{value}</span>
        </span>
      ))}
    </span>
  );
}

function Scroll({ children }: { children: React.ReactNode }) {
  return <div className="h-full overflow-auto">{children}</div>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="p-6 text-sm opacity-60">{children}</div>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-2 text-[11px] opacity-45">{children}</p>;
}

/** A sentence describing how a primer sits on the template. */
export function describeBinding(b: DisplaySite): string {
  if ('marks' in b) return `Selected site ${b.start+1}–${b.end} · ${b.strand===1?'forward':'reverse'} · ${b.mismatches} mismatch${b.mismatches===1?'':'es'}`;
  const where = `${b.matchLength} bases match from ${formatBases(b.start + 1)} on the ${b.strand === 1 ? 'forward' : 'reverse'} strand`;
  const parts = [where];
  if (b.mismatches > 0) parts.push(`${b.mismatches} of the ${b.tail.length} bases in the 5′ tail (${b.tail}) do not match`);
  else if (b.tail.length > 0) parts.push(`its 5′ tail (${b.tail}) matches too`);
  if (b.overhang > 0) parts.push(`${b.overhang} bases hang off the end`);
  return `${parts.join('; ')}.`;
}
