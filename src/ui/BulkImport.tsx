import {useEffect,useState} from 'react';
import {importFile,OPENABLE_EXTENSIONS} from '../core/formats';
import {readZip,isZip} from '../core/formats/zip';
import {newId} from '../core/sequence';
import type {Item} from '../core/types';
import {useStore} from '../state/store';
import Modal,{buttonClass,primaryButtonClass,inputClass} from './Modal';
import {FileDrop} from './FileDrop';

type Row={path:string;records:Item[];attachment:boolean};

async function convert(path:string,bytes:Uint8Array):Promise<Row>{
  const name=path.split('/').at(-1)!;
  if(OPENABLE_EXTENSIONS.some(ext=>name.toLowerCase().endsWith(ext))&&!isZip(bytes)){
    const result=await importFile(name,bytes,1);
    const records=[...result.dna,...result.proteins];
    if(records.length&&!result.problems.length)return {path,records,attachment:false};
  }
  // Keep opaque data inert. An imported HTML file must never run in the app.
  const data=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]??'');
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(new Blob([new Uint8Array(bytes)]));
  });
  const now=new Date().toISOString();
  return {path,attachment:true,records:[{id:newId('note'),name,kind:'notebook',createdAt:now,updatedAt:now,
    attachment:{name,data},links:[],blocks:[{id:newId('block'),kind:'text',text:'Imported from '+path}]}]};
}

export function BulkImport({close,initial}:{close:()=>void;initial:File[]}){
  const store=useStore();
  const [rows,setRows]=useState<Row[]>([]);
  const [issues,setIssues]=useState<string[]>([]);
  const [root,setRoot]=useState('Benchling import');
  const [parent,setParent]=useState('');
  const [busy,setBusy]=useState(false);
  const duplicate=store.folders.some(f=>f.parentId===(parent||null)&&f.name.toLowerCase()===root.trim().toLowerCase());
  const records=rows.flatMap(row=>row.records);
  async function load(files:File[]){
    setBusy(true);
    const next:Row[]=[],errors:string[]=[];
    try{
      let total=0;
      for(const file of files){
        if(file.size>200_000_000){errors.push('Skipped '+file.name+' over 200 MB.');continue;}
        const bytes=new Uint8Array(await file.arrayBuffer());
        const zip=isZip(bytes);
        if(!zip&&/\.zip$/i.test(file.name)){errors.push('Could not read ZIP '+file.name);continue;}
        if(zip&&files.length===1)setRoot(file.name.replace(/\.zip$/i,''));
        const group=zip?await readZip(bytes):{entries:[{name:file.webkitRelativePath||file.name,bytes}],problems:[]};
        errors.push(...group.problems);
        for(const entry of group.entries){
          const path=entry.name.replaceAll('\\','/');
          const parts=path.split('/');
          if(parts.length>80||parts.some(s=>!s.trim()||s==='.'||s==='..'||/[\x00-\x1f:]/.test(s))){
            errors.push('Skipped unsafe path '+path);continue;
          }
          total+=entry.bytes.length;
          if(total>200_000_000)throw Error('200 MB batch limit reached. Import smaller batches.');
          next.push(await convert(path,entry.bytes));
        }
      }
    }catch(e){errors.push(String(e));}
    setRows(next);setIssues(errors);setBusy(false);
  }
  useEffect(()=>{if(initial.length)void load(initial);},[initial]);
  function commit(){
    store.importTree(root.trim(),parent||null,rows);
    store.say('Imported '+records.length+' records into '+root.trim()+'.');
    close();
  }
  function folderLabel(id:string){
    const parts:string[]=[];
    let f=store.folders.find(x=>x.id===id);
    while(f&&parts.length<=store.folders.length){
      parts.unshift(f.name);
      const parent=f.parentId;
      f=store.folders.find(x=>x.id===parent);
    }
    return parts.join(' / ');
  }
  return <Modal title="Import from Benchling" wide onClose={close} footer={<>
    <button className={buttonClass} onClick={close}>Cancel</button>
    <button disabled={busy||!rows.length||!root.trim()||duplicate} className={primaryButtonClass} onClick={commit}>Import {records.length} records</button>
  </>}>
    <p className="mb-3">In Benchling, choose Data Export → All Items and select a project or folder. Open the exported ZIP here.</p>
    <FileDrop folders accept=".zip,.gb,.gbk,.fa,.fasta,.dna,.pdf,.html,.csv" formats="Benchling ZIP or individual files" compact={!!rows.length} load={load}/>
    <label className="mb-3 block cursor-pointer text-center text-teal">Choose an extracted folder
      <input className="sr-only" type="file" multiple ref={node=>{node?.setAttribute('webkitdirectory','');}}
        onChange={e=>{if(!busy)void load(Array.from(e.target.files??[]));e.target.value='';}}/>
    </label>
    <div className="mb-3 grid grid-cols-2 gap-3">
      <label>Destination<select className={inputClass} value={parent} onChange={e=>setParent(e.target.value)}>
        <option value="">Project root</option>{store.folders.map(f=><option key={f.id} value={f.id}>{folderLabel(f.id)}</option>)}
      </select></label>
      <label>New folder<input className={inputClass} value={root} onChange={e=>setRoot(e.target.value)}/></label>
    </div>
    {duplicate&&<p role="alert">This folder exists. Choose another name.</p>}
    <p className="mb-2 opacity-75">Sequence files open as editable records. Other files are preserved as downloadable attachments in notebook entries. Set a project folder before importing large archives.</p>
    {!!issues.length&&<div role="alert" className="max-h-20 overflow-auto text-red-600">{issues.map((m,i)=><div key={i}>{m}</div>)}</div>}
    {!!rows.length&&<div className="max-h-52 overflow-auto border-t border-current/10">
      {rows.map((r,i)=><div key={i} className="flex justify-between gap-4 border-b border-current/10 py-1.5"><span className="break-all">{r.path}</span><span className="shrink-0 opacity-60">{r.attachment?'Attachment':r.records.length+' editable'}</span></div>)}
    </div>}
  </Modal>;
}
