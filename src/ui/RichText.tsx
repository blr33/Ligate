import { useLayoutEffect, useRef } from 'react';
import type { NoteBlock } from '../core/types';
import { clean, escapeText } from './NotePrint';

type TextBlock = Extract<NoteBlock,{kind:'text'}>;
const actions = [
  ['Bold','bold','B'],['Italic','italic','I'],['Underline','underline','U'],['Strike','strikeThrough','S'],
  ['Subscript','subscript','x₂'],['Superscript','superscript','x²'],
  ['Heading','formatBlock','H2','h2'],['Subheading','formatBlock','H3','h3'],['Paragraph','formatBlock','¶','p'],
  ['Bullets','insertUnorderedList','• List'],['Numbered list','insertOrderedList','1. List'],
  ['Outdent','outdent','←'],['Indent','indent','→'],['Link','createLink','Link'],['Clear formatting','removeFormat','Clear'],
] as const;

export function RichText({block,onChange}: {block:TextBlock; onChange:(next:TextBlock)=>void}) {
  const editor = useRef<HTMLDivElement>(null);
  const previous = useRef<TextBlock | null>(null);
  useLayoutEffect(() => {
    if (previous.current === block || !editor.current) return;
    editor.current.innerHTML = block.html === undefined ? escapeText(block.text) : clean(block.html);
    previous.current = block;
  },[block]);

  const sync = () => {
    const node = editor.current!;
    const next = {...block,text:node.innerText,html:clean(node.innerHTML)};
    previous.current = next;
    onChange(next);
  };
  function run(cmd:string, value?:string) {
    editor.current?.focus();
    if (cmd === 'createLink') {
      value = window.prompt('Link URL (https://, http:// or mailto:)')?.trim();
      if (!value || !/^(https?:\/\/|mailto:)/i.test(value)) return;
    }
    document.execCommand(cmd,false,value);
  }
  return <div className="rounded border border-current/15 focus-within:border-teal">
    <div role="toolbar" aria-label="Text formatting" className="flex flex-wrap gap-1 border-b border-current/10 bg-current/3 p-1">
      {actions.map(([label,cmd,icon,value]) =>
        <button key={label} title={label} aria-label={label} className="rounded px-2 py-1 text-xs hover:bg-current/10"
          onMouseDown={e => e.preventDefault()} onClick={() => run(cmd,value)}>
          {cmd==='bold'?<b>B</b>:cmd==='italic'?<i>I</i>:cmd==='underline'?<u>U</u>:cmd==='strikeThrough'?<s>S</s>:icon}
        </button>)}
      {['#182438','#235be0','#bc3444','#087c68'].map(color=><button key={color} aria-label={'Text color '+color}
        className="my-auto size-4 rounded-full" style={{backgroundColor:color}}
        onMouseDown={e=>e.preventDefault()} onClick={()=>run('foreColor',color)}/>)}
    </div>
    <div ref={editor} className="note-text min-h-24 p-3 text-[13px] leading-6 wrap-anywhere whitespace-pre-wrap outline-none"
      aria-label="Entry text" role="textbox" aria-multiline contentEditable suppressContentEditableWarning
      onInput={sync} onDrop={e=>e.preventDefault()} onPaste={e=>{
        e.preventDefault();
        const html = e.clipboardData.getData('text/html');
        if (html) run('insertHTML',clean(html));
        else run('insertText',e.clipboardData.getData('text/plain'));
      }}/>
  </div>;
}
