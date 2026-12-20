import { useEffect, useMemo, useRef, useState } from 'react';
import { search, type SearchHit } from '../core/search';
import type { Item } from '../core/types';
import type { Selection } from '../state/store';

/**
 * One box that searches everything open. Twenty bases pasted in find every
 * sequence carrying them, on either strand, and say where; anything else is
 * read as words and matched against names, features, primers and entries.
 */
export default function SearchPanel({ items, onOpen, onClose }: {
  items: Item[];
  onOpen: (itemId: string, selection: Selection | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    box.current?.focus();
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [onClose]);

  const result = useMemo(() => search(items, query), [items, query]);
  const byItem = useMemo(() => groupByItem(result.hits), [result.hits]);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-current/10" aria-label="Search">
      <div className="px-2 pt-2">
        <input
          ref={box}
          className="w-full rounded border border-current/15 bg-transparent px-2 py-1 text-[12px] outline-none focus:border-teal"
          placeholder="Search names or paste bases"
          aria-label="Search everything"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <p className="px-0.5 py-1.5 text-[11px] opacity-55">
          {query.trim() === ''
            ? 'Names, features, primers and notebook text. Paste eight or more bases to search the sequences themselves.'
            : result.hits.length === 0
              ? `Nothing matches ${result.asSequence ? `those ${result.query.length} bases` : `\u201c${result.query}\u201d`}.`
              : `${result.hits.length} ${result.hits.length === 1 ? 'match' : 'matches'} in ${byItem.length} ${byItem.length === 1 ? 'file' : 'files'}${result.asSequence ? ', on both strands' : ''}.`}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-1 pb-3 text-[12px]">
        {byItem.map(([itemName, hits]) => (
          <section key={`${hits[0]?.itemId}`} className="mb-2">
            <h3 className="px-2 py-1 font-medium">{itemName}</h3>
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
                    {hit.detail}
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
    const list = groups.get(hit.itemName);
    if (list) list.push(hit);
    else groups.set(hit.itemName, [hit]);
  }
  return [...groups.entries()];
}
