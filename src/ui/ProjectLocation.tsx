import {archiveChanged,archiveLocal,rememberLocal} from './Versions';
import {useEffect,useRef,useState} from 'react';
import {trackedOf,useStore,type Tracked} from '../state/store';
import {chooseDisk,Project,readRecord} from './projectFiles';

const recoveryKey='ligate.recovery.v1';
export function restoreLocal(){
  try{
    const raw=localStorage.getItem(recoveryKey);
    if(!raw)return;
    const {data,activeId}=JSON.parse(raw) as {data:Tracked;activeId:string|null};
    const {documents,proteins,notes,folders,folderOf,oligos,alignments}=data;
    const items=[...documents,...proteins,...notes];
    if(!items.length || ![folders,oligos,alignments].every(Array.isArray)||!folderOf)return;
    for(const item of items)readRecord(JSON.stringify(item));
    const store=useStore.getState();
    rememberLocal(data);
    store.loadProject({documents,proteins,notes,folders,folderOf,oligos,alignments});
    if(activeId && items.some(i=>i.id===activeId))store.setActive(activeId);
    store.say('Restored local work.');
  }catch{ /* The app can still run with browser storage disabled. */ }
}
const describe=(error:unknown)=>error instanceof Error?error.message:String(error);

export function ProjectLocation({trigger,onPath}:{trigger:React.RefObject<HTMLButtonElement|null>;onPath:(path:string)=>void}){

  const sidebarOpen=useStore(state=>state.sidebarOpen);
  const [label,setLabel]=useState('Set project folder');
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const disk=useRef<Project|null>(null);
  const dirty=useRef(false);
  const suspended=useRef(false);
  const queue=useRef(Promise.resolve());
  const timer=useRef<number|undefined>(undefined);
  const revision=useRef(0);
  const save=useRef<()=>Promise<void>>(async()=>{});
  useEffect(()=>{
    function flush(manual:string|null=null){
      window.clearTimeout(timer.current);
      const generation=revision.current;
      const data=trackedOf(useStore.getState());
      const project=disk.current;
      try{
        if(!project)localStorage.setItem(recoveryKey,JSON.stringify({data,activeId:useStore.getState().activeId}));
      }catch(e){setError('Local recovery unavailable. '+describe(e));return Promise.resolve();}
      queue.current=queue.current.then(async()=>{
        if(project)await project.save(data,manual);
        else {
          try{await archiveLocal(data,manual);}
          catch(e){if(generation===revision.current){dirty.current=false;setStatus('Saved locally');setError('Local recovery saved. Version history unavailable. '+describe(e));}return;}
        }
        archiveChanged(project);
        if(generation===revision.current){
          dirty.current=false;
          setError('');
          setStatus(project?'Saved':'Saved locally');
        }
      }).catch(e=>{setError('Save failed. '+describe(e));setStatus('');});
      return queue.current;
    }
    save.current=flush;
    function manual(){
      dirty.current=true;revision.current++;
      setStatus('Saving…');
      void flush(useStore.getState().activeId);
    }
    window.addEventListener('ligate-save',manual);
    const unsubscribe=useStore.subscribe((state,prev)=>{
      if(suspended.current)return;
      const current=trackedOf(state);
      if(!(Object.keys(current) as (keyof Tracked)[]).some(key=>current[key]!==prev[key]))return;
      // Never replace a previous recovery with the startup example.
      if(!disk.current && !prev.documents.length && !prev.notes.length && !prev.proteins.length && !state.notes.length && !state.proteins.length)return;

      dirty.current=true;revision.current++;
      setStatus('Saving…');
      window.clearTimeout(timer.current);
      timer.current=window.setTimeout(flush,500);
    });
    function leave(e:BeforeUnloadEvent){
      if(!dirty.current)return;
      if(!disk.current){
        try{
          const state=useStore.getState();
          localStorage.setItem(recoveryKey,JSON.stringify({data:trackedOf(state),activeId:state.activeId}));
          return;
        }catch{ /* Warn before leaving with unsaved changes. */ }
      }
      e.preventDefault();e.returnValue=true;
    }
    function hide(){if(document.hidden && dirty.current)void flush();}
    window.addEventListener('beforeunload',leave);
    document.addEventListener('visibilitychange',hide);
    return ()=>{window.removeEventListener('ligate-save',manual);unsubscribe();window.clearTimeout(timer.current);window.removeEventListener('beforeunload',leave);document.removeEventListener('visibilitychange',hide);};
  },[]);

  async function choose(){
    setBusy(true);
    try{
      const target=await chooseDisk();
      if(!target)return;
      if(dirty.current)await save.current();
      const next=new Project(target);
      const contents=await next.open();
      if(contents && dirty.current)throw Error('Unsaved changes. Choose a new empty folder to save a copy before opening another project.');
      const recovered=next.relocated?'Found '+next.relocated+' moved or renamed record'+(next.relocated===1?'':'s')+'. Update the index and open this workspace?':'Open this workspace and replace the current view?';
      if(contents&&!window.confirm((target.name||'Workspace')+'\n'+recovered))return;
      window.clearTimeout(timer.current);
      suspended.current=true;
      if(contents)useStore.getState().loadProject(contents);
      disk.current=next;archiveChanged(next);
      const path=target.name||'Selected directory';
      setLabel(path);onPath(path);
      setStatus('Saving…');
      dirty.current=true;
      suspended.current=false;
      await save.current();
      if(!contents&&!dirty.current){
        try{localStorage.removeItem(recoveryKey);}catch{ /* folder saved */ }
      }
    }catch(e){
      if(!(e instanceof DOMException && e.name==='AbortError'))setError(describe(e));
    }finally{suspended.current=false;setBusy(false);}
  }
  return <div className="ml-auto flex min-w-0 items-center gap-2 pr-3 text-xs">
    <button ref={trigger} hidden={sidebarOpen} className="truncate hover:underline" aria-label={sidebarOpen?undefined:'Set project folder'} title={label} disabled={busy} onClick={choose}>{label} ▾</button>
    <span role="status" className="shrink-0 opacity-70">{busy?'Opening…':status}</span>
    {error&&<div role="alert" className="fixed top-10 right-3 z-[125] max-w-md rounded bg-navy p-3 text-white shadow-lg">
      {error} <button className="underline" onClick={()=>{setError('');if(dirty.current)void save.current();}}>{dirty.current?'Retry':'Dismiss'}</button>
    </div>}
  </div>;
}
