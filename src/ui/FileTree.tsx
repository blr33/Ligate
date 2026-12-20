import { useMemo, useState } from 'react';
import { buildLineage, type LineageNode } from '../core/lineage';
import { isDna, isNotebook, isProtein, moleculeOf, type Item } from '../core/types';
import type { Folder } from '../state/store';
import { describeItem, itemTypeLabel } from './items';

const KIND_MARK: Record<string, string> = {
  plasmid: '\u25CB',
  linear: '\u2015',
  oligo: '\u00B7',
  protein: '\u2b21',
  notebook: '\u25A4',
};

function markFor(item: Item): string {
  if (isProtein(item)) return KIND_MARK.protein as string;
  if (isNotebook(item)) return KIND_MARK.notebook as string;
  return KIND_MARK[moleculeOf(item)] ?? '\u25CB';
}

interface Props {
  items: Item[];
  folders: Folder[];
  folderOf: Record<string, string>;
  collapsed: string[];
  activeId: string | null;
  onOpen: (id: string) => void;
  onToggleFolder: (id: string) => void;
  onMove: (itemId: string, folderId: string | null) => void;
  onNewFolder: (parentId: string | null) => void;
  onRenameFolder: (id: string, name: string) => void;
  onRemoveFolder: (id: string) => void;
}

export default function FileTree(props: Props) {
  const { items, folders, folderOf, onMove } = props;
  const [dropTarget, setDropTarget] = useState<string | null | undefined>(undefined);

  const atRoot = useMemo(() => items.filter((i) => folderOf[i.id] === undefined), [items, folderOf]);
  const topFolders = useMemo(() => folders.filter((f) => f.parentId === null), [folders]);

  return (
    <div
      className="min-h-0 flex-1 overflow-auto pb-6 text-[12px]"
      onDragOver={(e) => { e.preventDefault(); setDropTarget(null); }}
      onDrop={(e) => {
        const id = e.dataTransfer.getData('text/ligate-item');
        if (id) onMove(id, null);
        setDropTarget(undefined);
      }}
    >
      {topFolders.map((folder) => (
        <FolderRow key={folder.id} folder={folder} depth={0} {...props}
                   dropTarget={dropTarget} setDropTarget={setDropTarget} />
      ))}
      {buildLineage(atRoot).map((node) => (
        <ItemRow key={node.item.id} node={node} depth={0} {...props} />
      ))}
      {items.length === 0 && folders.length === 0 && (
        <p className="px-3 py-2 opacity-50">Nothing here yet.</p>
      )}
    </div>
  );
}

function FolderRow({
  folder, depth, items, folders, folderOf, collapsed, activeId, onOpen, onToggleFolder, onMove,
  onNewFolder, onRenameFolder, onRemoveFolder, dropTarget, setDropTarget,
}: Props & { folder: Folder; depth: number; dropTarget: string | null | undefined; setDropTarget: (id: string | null | undefined) => void }) {
  const [renaming, setRenaming] = useState(false);
  const open = !collapsed.includes(folder.id);
  const inside = items.filter((i) => folderOf[i.id] === folder.id);
  const children = folders.filter((f) => f.parentId === folder.id);
  const count = inside.length;

  return (
    <div>
      <div
        className={[
          'group flex items-center gap-1 rounded px-1 py-1',
          dropTarget === folder.id ? 'bg-teal/25' : 'hover:bg-current/5',
        ].join(' ')}
        style={{ paddingLeft: 4 + depth * 12 }}
        onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDropTarget(folder.id); }}
        onDragLeave={() => setDropTarget(undefined)}
        onDrop={(e) => {
          // Files from the computer fall through to the window, which opens them.
          const id = e.dataTransfer.getData('text/ligate-item');
          if (id) { e.stopPropagation(); onMove(id, folder.id); }
          setDropTarget(undefined);
        }}
      >
        <button
          className="w-3 shrink-0 opacity-50 hover:opacity-100"
          aria-label={open ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
          aria-expanded={open}
          onClick={() => onToggleFolder(folder.id)}
        >
          {open ? '\u25BE' : '\u25B8'}
        </button>
        <span aria-hidden className="shrink-0 opacity-70">{open ? '\u{1F4C2}' : '\u{1F4C1}'}</span>
        {renaming ? (
          <input
            className="min-w-0 flex-1 rounded border border-teal bg-transparent px-1 outline-none"
            defaultValue={folder.name}
            autoFocus
            aria-label="Folder name"
            onBlur={(e) => { onRenameFolder(folder.id, e.target.value.trim() || folder.name); setRenaming(false); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') setRenaming(false);
            }}
          />
        ) : (
          <button className="min-w-0 flex-1 truncate text-left font-medium" onDoubleClick={() => setRenaming(true)}
                  onClick={() => onToggleFolder(folder.id)}>
            {folder.name}
          </button>
        )}
        <span className="shrink-0 opacity-35">{count}</span>
        <span className="flex shrink-0 opacity-0 group-hover:opacity-70">
          <button className="px-1" title="New folder inside" aria-label={`New folder inside ${folder.name}`}
                  onClick={() => onNewFolder(folder.id)}>+</button>
          <button className="px-1" title="Delete folder" aria-label={`Delete folder ${folder.name}`}
                  onClick={() => onRemoveFolder(folder.id)}>×</button>
        </span>
      </div>

      {open && (
        <>
          {children.map((child) => (
            <FolderRow key={child.id} folder={child} depth={depth + 1}
                       {...{ items, folders, folderOf, collapsed, activeId, onOpen, onToggleFolder, onMove, onNewFolder, onRenameFolder, onRemoveFolder, dropTarget, setDropTarget }} />
          ))}
          {buildLineage(inside).map((node) => (
            <ItemRow key={node.item.id} node={node} depth={depth + 1}
                     {...{ items, folders, folderOf, collapsed, activeId, onOpen, onToggleFolder, onMove, onNewFolder, onRenameFolder, onRemoveFolder }} />
          ))}
          {inside.length === 0 && children.length === 0 && (
            <p className="py-1 opacity-35" style={{ paddingLeft: 24 + depth * 12 }}>Empty</p>
          )}
        </>
      )}
    </div>
  );
}

function ItemRow({ node, depth, activeId, onOpen, ...rest }: Props & { node: LineageNode; depth: number }) {
  const { item, children, relation } = node;
  return (
    <div>
      <div
        className={[
          'flex items-center gap-1.5 rounded px-1 py-1',
          item.id === activeId ? 'bg-teal/20' : 'hover:bg-current/5',
        ].join(' ')}
        style={{ paddingLeft: 8 + depth * 12 }}
        draggable
        onDragStart={(e) => e.dataTransfer.setData('text/ligate-item', item.id)}
      >
        {relation && <span aria-hidden className="shrink-0 opacity-35">{'\u2514'}</span>}
        <span aria-hidden className="shrink-0 opacity-60">{markFor(item)}</span>
        <button
          className="min-w-0 flex-1 truncate text-left"
          title={relation ? `${itemTypeLabel(item)}, ${relation} the sequence above` : itemTypeLabel(item)}
          onClick={() => onOpen(item.id)}
        >
          {item.name}
        </button>
        <span className="shrink-0 opacity-40">{isDna(item) || isProtein(item) ? describeItem(item) : ''}</span>
      </div>
      {relation && (
        <p className="-mt-0.5 mb-0.5 truncate opacity-35" style={{ paddingLeft: 8 + depth * 12 + 22 }}>
          {relation}
        </p>
      )}
      {children.map((child) => (
        <ItemRow key={child.item.id} node={child} depth={depth + 1} activeId={activeId} onOpen={onOpen} {...rest} />
      ))}
    </div>
  );
}
