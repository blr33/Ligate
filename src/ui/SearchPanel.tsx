import {usePreferences} from './Settings';
import { useEffect, useMemo, useRef, useState } from 'react';
import { search, type SearchMode,type SearchHit } from '../core/search';
import type { Item } from '../core/types';
import {useStore,type Selection } from '../state/store';

/**
 * One box that searches everything open. Twenty bases pasted in find every
 * sequence carrying them, on either strand, and say where; anything else is
 * read as words and matched against names, features, primers and entries.
 */
export default function SearchPanel({ workspace,items, onOpen, onClose }: {
  workspace:string;
  items: Item[];
  onOpen: (itemId: string, selection: Selection | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [mode,setMode]=useState<SearchMode>(()=>usePreferences.getState().search);
  const [where,setWhere]=useState(()=>usePreferences.getState().currentFile&&useStore.getState().activeId?'current':'workspace');
  const {activeId,folders,folderOf}=useStore();
  const paths=useMemo(()=>{
    const lookup=new Map(folders.map(f=>[f.id,f]));
    function parents(id?:string){
      const result:string[]=[];
      while(id && lookup.has(id) && !result.includes(id)){
        result.unshift(id);
        id=lookup.get(id)?.parentId??undefined;
      }
      return result;
    }
    return {parents,label:(id?:string)=>parents(id).map(k=>lookup.get(k)?.name).join(' / ')};
  },[folders]);
  const scope=where==='workspace'?items:items.filter(i=>where==='current'?i.id===activeId:paths.parents(folderOf[i.id]).includes(where));
  const current=items.find(i=>i.id===activeId);
  const hints={All:'File names, features, primers and notes. Paste 8 or more bases for sequence matches.',Files:'File names only',Features:'Annotation names, types and attached primer names',Bases:'DNA and RNA on both strands, including short queries'};
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    box.current?.focus();
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [onClose]);

  const result = search(scope,query,mode);
  const byItem = useMemo(() => groupByItem(result.hits), [result.hits]);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-current/10" aria-label="Search">
      <div className="space-y-2 px-3 pt-3">
        <label className="block text-xs font-medium">Search in
          <select aria-label="Search in" value={where} className="mt-1 w-full rounded border border-current/15 bg-transparent p-1.5" onChange={e=>setWhere(e.target.value)}>
            <option value="workspace">Entire workspace · {workspace||'Browser storage'}</option>
            <option value="current" disabled={!current}>Current file · {current?.name??'None'}</option>
            {folders.map(f=><option key={f.id} value={f.id}>{f.project?'Project':'Folder'} · {paths.label(f.id)}</option>)}
          </select>
        </label>
        <div className="flex border-b border-current/10" role="group" aria-label="Search level">
          {(['All','Files','Features','Bases'] as const).map(m=><button key={m} className="flex-1 border-b-2 border-transparent py-2 text-xs aria-pressed:border-teal aria-pressed:font-semibold"
            aria-pressed={mode===m} onClick={()=>{setMode(m);box.current?.focus();}}>{m}</button>)}
        </div>
        <input
          ref={box}
          className="w-full rounded border border-current/15 bg-transparent px-2 py-1 text-[12px] outline-none focus:border-teal"
          placeholder={mode==='All'?'Search names or paste bases':'Search '+mode.toLowerCase()}
          aria-label="Search everything"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <p className="text-[11px] opacity-60">{mode} · {scope.length} {scope.length===1?'file':'files'} in scope</p>
        <p className="px-0.5 pb-2 text-[11px] opacity-70">
          {query.trim() === ''
            ? hints[mode]
            : mode==='Bases' && /[^ACGTURYSWKMBDHVN\s]/i.test(query)?'Use nucleotide letters only.'
            : result.hits.length === 0
              ? `Nothing matches ${result.asSequence ? `those ${result.query.length} bases` : `\u201c${result.query}\u201d`}.`
              : `${result.hits.length} ${result.hits.length === 1 ? 'match' : 'matches'} in ${byItem.length} ${byItem.length === 1 ? 'file' : 'files'}${result.asSequence ? ', on both strands' : ''}.`}
        </p>
        {result.asSequence && <p className="pb-2 text-[11px] opacity-60">Bases · Up to 20 matches per strand per file</p>}
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-1 pb-3 text-[12px]">
        {byItem.map(([itemName, hits]) => (
          <section key={`${hits[0]?.itemId}`} className="mb-2">
            <h3 className="px-2 py-1 font-medium">{[paths.label(folderOf[hits[0]!.itemId]),itemName].filter(Boolean).join(' / ')}</h3>
            <ul>
              {hits.map((hit, i) => (
                <li key={i}>
                  <button
                    className="w-full rounded px-2 py-1 text-left opacity-75 hover:bg-current/5 hover:opacity-100"
                    onClick={() => onOpen(
                      hit.itemId,
                      hit.start === undefined || hit.end === undefined
                        ? null
                        : { start: hit.start, end: hit.end, strand: hit.strand ?? 1 },
                    )}
                  >
                    <span className="mr-2 text-[10px] uppercase opacity-65">{{name:'File',feature:'Feature',primer:'Primer',sequence:hit.strand?'Bases':'Protein',text:'Note'}[hit.kind]}</span>{hit.detail}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}

function groupByItem(hits: SearchHit[]): Array<[string, SearchHit[]]> {
  const groups = new Map<string, SearchHit[]>();
  for (const hit of hits) {
    const list = groups.get(hit.itemId);
    if (list) list.push(hit);
    else groups.set(hit.itemId, [hit]);
  }
  return [...groups.values()].map(hits=>[hits[0]!.itemName,hits]);
}
