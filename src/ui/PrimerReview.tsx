import { useMemo, useState } from 'react';
import type { DnaSequence, NotebookEntry, Primer } from '../core/types';
import { oligosToPrimers, parseOligoTable } from '../core/oligos';
import { findBindings } from '../core/primers';
import { normalizeSeq, reverseComplement } from '../core/sequence';
import Modal, { buttonClass, inputClass, primaryButtonClass } from './Modal';
import { compareText } from './compareText';

type Limits = { errors: number; gaps: number };

let sessionLimits: Limits = {errors:0,gaps:0};
function useLimits() {
  const [value,set] = useState(sessionLimits);
  return [value,(next:Limits)=>{ sessionLimits=next; set(next); }] as const;
}

function LimitsEditor({ value, change }: { value: Limits; change: (v: Limits) => void }) {
  return <div className="my-2 flex flex-wrap items-center gap-3">
    {(['errors','gaps'] as const).map(key => <label key={key}>
      {key === 'errors' ? 'Max mismatches' : 'Max gap bases'}
      <input type="number" min={0} max={8} value={value[key]} className="ml-2 w-14 rounded border border-current/20 px-1 py-1"
        onChange={e => change({...value, [key]: Math.max(0,Math.min(8, Math.floor(Number(e.target.value))))})}/>
    </label>)}
    <span className="opacity-65">Full length · best matches on both strands</span>
  </div>;
}

export function AlignmentPreview({doc, primer, limits}: { doc: DnaSequence; primer: Primer; limits: Limits }) {
  const seq = normalizeSeq(primer.sequence);
  const result = useMemo(() => {
    if (!seq || !doc.seq || seq.length > doc.seq.length + limits.gaps) return [];
    return [seq, reverseComplement(seq)].flatMap((query,i) =>
      compareText(doc.seq, query, limits.errors, limits.gaps, doc.topology === 'circular')
        .map(hit => ({ ...hit, strand: i ? 'Reverse' : 'Forward' })));
  }, [doc.seq,doc.topology,seq,limits]);
  if (!seq) return null;
  if (!result.length) return <span className="opacity-65">No full match within limits</span>;
  return <div className="space-y-1">{result.map(hit =>
    <details key={hit.strand}>
      <summary className="cursor-pointer">{hit.strand} · {hit.start+1}–{hit.end} · {hit.errors} {hit.errors===1?'mismatch':'mismatches'} · {hit.gaps} {hit.gaps===1?'gap':'gaps'}{hit.count>1 ? ' · '+hit.count+' tied sites' : ''}</summary>
      <pre className="overflow-auto rounded bg-current/5 p-2 text-xs">{'File    '+hit.reference+'\n        '+hit.marks+'\nPrimer  '+hit.query}</pre>
    </details>)}</div>;
}

export function DraftPreview({doc, sequence}: { doc: DnaSequence; sequence: string }) {
  const [limits, set] = useLimits();
  const primer = useMemo(()=>({id:'draft', name:'Draft', sequence}),[sequence]);
  const sites = useMemo(()=> sequence.length <= doc.seq.length && sequence.length < 1000
    ? findBindings(doc,[primer]) : [],[doc,primer,sequence]);
  return <div className="mt-2">
    <LimitsEditor value={limits} change={set}/>
    <AlignmentPreview doc={doc} primer={primer} limits={limits}/>
    <p className="mt-1 opacity-65">Map arrows use a separate exact 3′ match of at least 14 bases.
      {sites.length > 0 && ' Map sites: '+sites.slice(0,5).map(b=>(b.start+1)+(b.strand===1?' →':' ←')+' ('+b.mismatches+' mismatches)').join(', ')}
    </p>
  </div>;
}

export function AttachDialog({ doc, documents, saved, notes, close, attach }: {
  doc: DnaSequence; documents: DnaSequence[]; saved: Primer[]; notes: NotebookEntry[]; close: ()=>void; attach: (rows: Primer[])=>void;
}) {
  const [source, setSource] = useState('all');
  const [text,setText] = useState('');
  const [query,setQuery] = useState('');
  const [limits,setLimits] = useLimits();
  const [picked,setPicked] = useState<string[]>([]);
  const sheets = useMemo(()=> notes.flatMap(n=>n.blocks.flatMap(b=>b.kind==='table' ? [{
    label:n.name+' / '+b.caption, text:[b.header,...b.rows].map(row=>row.join('\t')).join('\n'),
  }] : [])),[notes]);
  const table = useMemo(()=>parseOligoTable(text),[text]);
  const existing = useMemo(()=>new Set(doc.primers.map(p=>p.sequence)),[doc]);
  const rows = useMemo(()=>{
    const list = source==='all' ? [...saved,...doc.primers,...documents.flatMap(d=>d.primers)] : oligosToPrimers(table.rows);
    const known = new Map(saved.map(p=>[p.sequence,p]));
    const unique = new Map<string,Primer>();
    for(const row of list) if(row.sequence && !unique.has(row.sequence))
      unique.set(row.sequence,known.get(row.sequence) ?? row);
    return [...unique.values()];
  },[source,saved,doc,documents,table]);
  const shown = rows.filter(p=>(p.name+' '+p.sequence).toLowerCase().includes(query.toLowerCase()));
  const chosen = rows.filter(p=>picked.includes(p.sequence));
  function load(key:string, content:string) {
    setSource(key); setText(content); setPicked([]); setQuery('');
  }
  return <Modal wide title="Attach primers" onClose={close} footer={<>
    <button className={buttonClass} onClick={close}>Cancel</button>
    <button disabled={!chosen.length} className={primaryButtonClass} onClick={()=>{attach(chosen);close();}}>Attach selected ({chosen.length})</button>
  </>}>
    <div className="flex flex-wrap gap-2">
      <select className={buttonClass} aria-label="Primer source" value={source}
        onChange={e=>load(e.target.value,sheets[Number(e.target.value)]?.text ?? '')}>
        <option value="all">All saved and attached primers</option>
        <option value="file">Paste or open sheet</option>
        {sheets.map((s,i)=><option key={i} value={i}>{s.label}</option>)}
      </select>
      <label className={buttonClass}>Open CSV or TSV<input className="sr-only" type="file" accept=".csv,.tsv,.txt"
        onChange={async e=>{const file=e.target.files?.[0]; e.target.value=''; if(file)load('file',await file.text());}}/></label>
      <input type="search" aria-label="Filter primers" placeholder="Filter by name or sequence" className="min-w-0 flex-1 rounded border border-current/20 px-2"
        value={query} onChange={e=>setQuery(e.target.value)}/>
    </div>
    {source==='file' && <textarea aria-label="Paste primer sheet" className={inputClass+' mt-2'} placeholder="Paste Name and Sequence columns" value={text} onChange={e=>load('file',e.target.value)}/>}
    {source!=='all' && text && table.problems.length>0 && <p role="alert">{table.problems.join(' ')}</p>}
    <LimitsEditor value={limits} change={setLimits}/>
    <p className="mb-2 opacity-65">Review against {doc.name}. Matching sequences reuse the saved name and link. New selections are saved to the repository. Map arrows still require an exact 3′ match of at least 14 bases.</p>
    {shown.length===0 && <p>No primers to display.</p>}
    {shown.map(p=><div key={p.sequence} className="grid grid-cols-[40%_minmax(0,1fr)] gap-2 border-t border-current/10 py-2">
      <label className="flex items-start gap-2 break-all">
        <input type="checkbox" aria-label={'Attach '+p.name} disabled={existing.has(p.sequence)}
          checked={existing.has(p.sequence)||picked.includes(p.sequence)}
          onChange={e=>setPicked(e.target.checked?[...picked,p.sequence]:picked.filter(seq=>seq!==p.sequence))}/>
        <span>{p.name}{existing.has(p.sequence)&&' · attached'}<br/><code>{p.sequence}</code></span>
      </label>
      <AlignmentPreview doc={doc} primer={p} limits={limits}/>
    </div>)}
  </Modal>;
}
