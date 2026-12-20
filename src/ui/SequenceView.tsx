import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CutSite } from '../core/enzymes';
import { frameRow } from '../core/orf';
import { findBindings } from '../core/primers';
import { complement, reverseComplement, translate } from '../core/sequence';
import type { DnaSequence, Feature, Strand } from '../core/types';
import { featureColor } from '../core/types';
import type { Selection } from '../state/store';
import { describeBinding } from './Tables';
import { formatBases } from './geometry';

interface Props {
  doc: DnaSequence;
  cutSites: CutSite[];
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  showTranslation: boolean;
  /** Show all three reading frames of both strands, as well as the features' own. */
  showFrames?: boolean;
}

/** Bases per line never drops below this, however narrow the window. */
const MIN_PER_LINE = 30;
/** The left gutter holding base numbers, in characters. */
const GUTTER = 8;
const FRAMES = [0, 1, 2] as const;

export default function SequenceView({ doc, cutSites, selection, onSelect, showTranslation, showFrames = false }: Props) {
  const [anchor, setAnchor] = useState<number | null>(null);
  const dragging = useRef(false);
  const { ref, perLine } = useBasesPerLine();

  const lines = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < doc.seq.length; i += perLine) out.push(i);
    return out;
  }, [doc.seq.length, perLine]);

  const sitesByBase = useMemo(() => {
    const map = new Map<number, CutSite[]>();
    for (const site of cutSites) {
      const list = map.get(site.topCut);
      if (list) list.push(site);
      else map.set(site.topCut, [site]);
    }
    return map;
  }, [cutSites]);

  // Saved primers are drawn where they bind, like any other annotation.
  const primerBands = usePrimerBands(doc);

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
      ref={ref}
      className="seq-mono h-full overflow-y-auto overflow-x-hidden p-4 text-[12px] leading-[1.35] select-none"
      onMouseUp={() => { dragging.current = false; }}
      onMouseLeave={() => { dragging.current = false; }}
    >
      {lines.map((start) => {
        const width = Math.min(perLine, doc.seq.length - start);
        const chunk = doc.seq.slice(start, start + width);
        const translations = showTranslation && !showFrames ? translationRows(doc, start, width) : [];
        return (
          <div key={start} className="mb-4">
            <div className="flex">
              <span className="shrink-0 pr-3 text-right opacity-45" style={{ width: `${GUTTER}ch` }}>
                {formatBases(start + 1)}
              </span>
              <span className="whitespace-pre">
                {[...chunk].map((base, k) => {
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
              <span className="shrink-0" style={{ width: `${GUTTER}ch` }} />
              <span className="whitespace-pre">{complement(chunk)}</span>
            </div>
            {showFrames && FRAMES.map((frame) => (
              <div key={`f${frame}`} className="flex opacity-70">
                <span className="shrink-0 pr-3 text-right text-[10px] opacity-60" style={{ width: `${GUTTER}ch` }}>
                  {`+${frame + 1}`}
                </span>
                <span className="whitespace-pre">{frameRow(doc, start, width, frame, 1)}</span>
              </div>
            ))}
            {showFrames && FRAMES.map((frame) => (
              <div key={`r${frame}`} className="flex opacity-70">
                <span className="shrink-0 pr-3 text-right text-[10px] opacity-60" style={{ width: `${GUTTER}ch` }}>
                  {`-${frame + 1}`}
                </span>
                <span className="whitespace-pre">{frameRow(doc, start, width, frame, -1)}</span>
              </div>
            ))}
            {translations.map((row) => (
              // The bar below names the feature, so the row itself carries only the letters.
              <div key={row.featureId} className="flex" style={{ color: row.color }} title={`Translation of ${row.name}`}>
                <span className="shrink-0" style={{ width: `${GUTTER}ch` }} />
                <span className="whitespace-pre">{row.text}</span>
              </div>
            ))}
            <AnnotationLanes doc={doc} primerBands={primerBands} start={start} width={width} onSelect={onSelect} />
          </div>
        );
      })}
    </div>
  );
}

/**
 * How many bases fit on one line. The view fills the window: the number is
 * recalculated whenever the window changes size, and rounded down to a multiple
 * of ten so the base numbers stay easy to count.
 */
function useBasesPerLine() {
  const ref = useRef<HTMLDivElement>(null);
  const [perLine, setPerLine] = useState(60);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;

    const measure = () => {
      // One character of the monospaced face, measured rather than assumed, so a
      // different font or zoom level still lines the bases up with the bars.
      const probe = document.createElement('span');
      probe.className = 'seq-mono';
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-size:12px';
      probe.textContent = 'M'.repeat(100);
      node.appendChild(probe);
      const charWidth = probe.getBoundingClientRect().width / 100;
      node.removeChild(probe);
      if (!charWidth) return;

      const style = getComputedStyle(node);
      const inner = node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // Two characters of slack keeps the last base clear of the scroll bar.
      const fits = Math.floor(inner / charWidth) - GUTTER - 2;
      setPerLine(Math.max(MIN_PER_LINE, Math.floor(fits / 10) * 10));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, perLine };
}

interface Band {
  id: string;
  name: string;
  color: string;
  start: number;
  end: number;
  strand: Strand;
  kind: 'feature' | 'primer';
  title: string;
  /** For a primer, bases of its 5' tail that do not match the template. */
  mismatches?: number;
}

function usePrimerBands(doc: DnaSequence): Band[] {
  const [bands, setBands] = useState<Band[]>([]);
  useEffect(() => {
    const bindings = findBindings(doc, doc.primers);
    setBands(
      bindings.map((b, i) => {
        const primer = doc.primers.find((p) => p.id === b.primerId);
        return {
          id: `${b.primerId}-${i}`,
          name: primer?.name ?? 'primer',
          color: '#4FA3F7',
          start: b.start,
          end: b.end > b.start ? b.end : doc.seq.length,
          strand: b.strand,
          kind: 'primer' as const,
          mismatches: b.mismatches,
          title: `${primer?.name ?? 'Primer'}: ${describeBinding(b)}`,
        };
      }),
    );
  }, [doc]);
  return bands;
}

/**
 * The annotations under one line of bases: a coloured bar for each feature and
 * each primer binding site, carrying its name, pointed at the end it runs towards.
 * Bars that would overlap are stacked on separate rows.
 */
function AnnotationLanes({ doc, primerBands, start, width, onSelect }: {
  doc: DnaSequence;
  primerBands: Band[];
  start: number;
  width: number;
  onSelect: (selection: Selection | null) => void;
}) {
  const end = start + width;

  const bands: Band[] = useMemo(() => {
    const fromFeatures = doc.features.map((f: Feature): Band => ({
      id: f.id,
      name: f.name,
      color: featureColor(f),
      start: f.start,
      end: f.end,
      strand: f.strand,
      kind: 'feature',
      title: `${f.name} · ${f.type} · ${formatBases(f.start + 1)}–${formatBases(f.end)}`,
    }));
    return [...fromFeatures, ...primerBands]
      .filter((b) => b.start < end && b.end > start)
      .sort((a, b) => a.start - b.start || b.end - a.end);
  }, [doc.features, primerBands, start, end]);

  // Pack the bars into as few rows as possible, leaving a gap between neighbours.
  const rows = useMemo(() => {
    const out: Band[][] = [];
    for (const band of bands) {
      const from = Math.max(band.start, start);
      const row = out.find((r) => r.every((other) => Math.max(other.start, start) >= Math.min(band.end, end) + 1 || Math.min(other.end, end) + 1 <= from));
      if (row) row.push(band);
      else out.push([band]);
    }
    return out;
  }, [bands, start, end]);

  if (rows.length === 0) return null;

  return (
    <div className="mt-1" style={{ marginLeft: `${GUTTER}ch` }}>
      {rows.map((row, r) => (
        <div key={r} className="relative h-[15px]">
          {row.map((band) => {
            const from = Math.max(band.start, start) - start;
            const to = Math.min(band.end, end) - start;
            const span = to - from;
            // The point is drawn only on the end where the annotation really stops.
            const pointsRight = band.strand === 1 && band.end <= end;
            const pointsLeft = band.strand === -1 && band.start >= start;
            const tip = Math.min(0.6, span * 0.35);
            const clip = pointsRight
              ? `polygon(0 0, calc(100% - ${tip}em) 0, 100% 50%, calc(100% - ${tip}em) 100%, 0 100%)`
              : pointsLeft
                ? `polygon(${tip}em 0, 100% 0, 100% 100%, ${tip}em 100%, 0 50%)`
                : undefined;
            return (
              <button
                key={band.id}
                className="absolute top-0 h-[13px] overflow-hidden rounded-[2px] text-left text-[10px] leading-[13px] text-white"
                style={{
                  left: `${from}ch`,
                  width: `${span}ch`,
                  backgroundColor: band.color,
                  clipPath: clip,
                  opacity: band.kind === 'primer' ? 0.85 : 1,
                  paddingLeft: pointsLeft ? `${tip + 0.2}em` : '3px',
                  paddingRight: pointsRight ? `${tip + 0.2}em` : '3px',
                }}
                title={band.title}
                onClick={() => onSelect({ start: band.start, end: band.end, strand: band.strand })}
              >
                <span className="whitespace-nowrap">
                  {band.name}
                  {band.mismatches ? ` (${band.mismatches}✕)` : ''}
                </span>
              </button>
            );
          })}
        </div>
      ))}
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
