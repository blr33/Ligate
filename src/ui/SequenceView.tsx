import { useMemo, useRef, useState } from 'react';
import type { CutSite } from '../core/enzymes';
import { complement, reverseComplement, translate } from '../core/sequence';
import type { DnaSequence } from '../core/types';
import { featureColor } from '../core/types';
import type { Selection } from '../state/store';
import { formatBases } from './geometry';

interface Props {
  doc: DnaSequence;
  cutSites: CutSite[];
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  showTranslation: boolean;
}

const PER_LINE = 60;

export default function SequenceView({ doc, cutSites, selection, onSelect, showTranslation }: Props) {
  const [anchor, setAnchor] = useState<number | null>(null);
  const dragging = useRef(false);

  const lines = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < doc.seq.length; i += PER_LINE) out.push(i);
    return out;
  }, [doc.seq.length]);

  const sitesByBase = useMemo(() => {
    const map = new Map<number, CutSite[]>();
    for (const site of cutSites) {
      const list = map.get(site.topCut);
      if (list) list.push(site);
      else map.set(site.topCut, [site]);
    }
    return map;
  }, [cutSites]);

  const inSelection = (i: number) =>
    selection !== null && i >= Math.min(selection.start, selection.end) && i < Math.max(selection.start, selection.end);

  const beginDrag = (i: number) => {
    dragging.current = true;
    setAnchor(i);
    onSelect({ start: i, end: i + 1, strand: 1 });
  };

  const extendDrag = (i: number) => {
    if (!dragging.current || anchor === null) return;
    onSelect({ start: Math.min(anchor, i), end: Math.max(anchor, i) + 1, strand: 1 });
  };

  if (doc.seq.length === 0) {
    return <div className="p-6 text-sm opacity-60">{doc.name} has no sequence yet.</div>;
  }

  return (
    <div
      className="seq-mono h-full overflow-auto p-4 text-[12px] leading-[1.35] select-none"
      onMouseUp={() => { dragging.current = false; }}
      onMouseLeave={() => { dragging.current = false; }}
    >
      {lines.map((start) => {
        const chunk = doc.seq.slice(start, start + PER_LINE);
        const top = [...chunk];
        const bottom = [...complement(chunk)];
        const translations = showTranslation ? translationRows(doc, start, chunk.length) : [];
        return (
          <div key={start} className="mb-3">
            <div className="flex">
              <span className="w-16 shrink-0 pr-3 text-right opacity-45">{formatBases(start + 1)}</span>
              <span className="whitespace-pre">
                {top.map((base, k) => {
                  const i = start + k;
                  const cuts = sitesByBase.get(i);
                  return (
                    <span
                      key={k}
                      className={[
                        'cursor-text',
                        inSelection(i) ? 'bg-teal/35' : '',
                        cuts ? 'border-l border-coral' : '',
                      ].join(' ')}
                      onMouseDown={() => beginDrag(i)}
                      onMouseEnter={() => extendDrag(i)}
                      title={cuts ? cuts.map((c) => c.enzyme.name).join(', ') : undefined}
                    >
                      {base}
                    </span>
                  );
                })}
              </span>
            </div>
            <div className="flex opacity-45">
              <span className="w-16 shrink-0" />
              <span className="whitespace-pre">{bottom.join('')}</span>
            </div>
            {translations.map((row) => (
              <div key={row.featureId} className="flex" style={{ color: row.color }}>
                <span className="w-16 shrink-0" />
                <span className="whitespace-pre">{row.text}</span>
                <span className="ml-2 text-[10px] opacity-60">{row.name}</span>
              </div>
            ))}
            <FeatureBar doc={doc} start={start} width={chunk.length} />
          </div>
        );
      })}
    </div>
  );
}

/** A thin strip under each line showing which features cover it. */
function FeatureBar({ doc, start, width }: { doc: DnaSequence; start: number; width: number }) {
  const end = start + width;
  const covering = doc.features.filter((f) => f.start < end && f.end > start);
  if (covering.length === 0) return null;
  return (
    <div className="ml-16">
      {covering.map((f) => {
        const from = Math.max(f.start, start) - start;
        const to = Math.min(f.end, end) - start;
        return (
          <div key={f.id} className="flex items-center">
            <span className="whitespace-pre" aria-hidden>
              {' '.repeat(from)}
            </span>
            <span
              className="h-[3px] rounded-full"
              style={{ width: `${to - from}ch`, backgroundColor: featureColor(f) }}
            />
            <span className="ml-2 text-[10px] opacity-70">{f.name}</span>
          </div>
        );
      })}
    </div>
  );
}


interface TranslationRow {
  featureId: string;
  name: string;
  color: string;
  /** One character per base of the line: the amino acid letter sits on its middle base. */
  text: string;
}

const CODING_TYPES = new Set(['CDS', 'gene', 'mat_peptide', 'sig_peptide']);

/**
 * Translate each coding feature in its own reading frame, so the letters line
 * up with the codons rather than with an arbitrary frame of the whole file.
 */
export function translationRows(doc: DnaSequence, lineStart: number, width: number): TranslationRow[] {
  const lineEnd = lineStart + width;
  const rows: TranslationRow[] = [];

  for (const f of doc.features) {
    if (!CODING_TYPES.has(f.type)) continue;
    if (f.start >= lineEnd || f.end <= lineStart) continue;

    const region = doc.seq.slice(f.start, f.end);
    const protein = translate(f.strand === 1 ? region : reverseComplement(region));
    const cells = new Array<string>(width).fill(' ');

    for (let codon = 0; codon < protein.length; codon++) {
      // The middle base of the codon carries the letter.
      const middle = f.strand === 1
        ? f.start + codon * 3 + 1
        : f.end - 1 - (codon * 3 + 1);
      const column = middle - lineStart;
      if (column >= 0 && column < width) cells[column] = protein[codon] as string;
    }

    if (cells.some((c) => c !== ' ')) {
      rows.push({ featureId: f.id, name: f.name, color: featureColor(f), text: cells.join('') });
    }
  }
  return rows;
}
