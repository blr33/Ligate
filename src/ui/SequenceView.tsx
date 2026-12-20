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
  const { ref, perLine, charWidth } = useBasesPerLine();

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

  // Saved primers are drawn above the bases they anneal to.
  const primerDraws = usePrimerDraws(doc);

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
            <PrimerArrows draws={primerDraws} start={start} width={width} charWidth={charWidth} onSelect={onSelect} />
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
            <AnnotationLanes doc={doc} start={start} width={width} onSelect={onSelect} />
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
  const [charWidth, setCharWidth] = useState(7.2);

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
      const measured = probe.getBoundingClientRect().width / 100;
      node.removeChild(probe);
      if (!measured) return;
      setCharWidth(measured);

      const style = getComputedStyle(node);
      const inner = node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // Two characters of slack keeps the last base clear of the scroll bar.
      const fits = Math.floor(inner / measured) - GUTTER - 2;
      setPerLine(Math.max(MIN_PER_LINE, Math.floor(fits / 10) * 10));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, perLine, charWidth };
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
}

/** A primer drawn where it binds: the arrow, its tail, and its mismatches. */
export interface PrimerDraw {
  id: string;
  name: string;
  /** The part that matches the template, in template coordinates. */
  start: number;
  end: number;
  strand: Strand;
  /** The part of the 5' tail that lies over the template. */
  tailStart: number;
  tailEnd: number;
  /** Tail bases hanging off the end of a linear template. */
  overhang: number;
  /** Template positions the primer covers but does not match. */
  mismatches: number[];
  title: string;
}

function usePrimerDraws(doc: DnaSequence): PrimerDraw[] {
  const [draws, setDraws] = useState<PrimerDraw[]>([]);
  useEffect(() => {
    setDraws(
      findBindings(doc, doc.primers).map((b, i) => {
        const primer = doc.primers.find((p) => p.id === b.primerId);
        return {
          id: `${b.primerId}-${i}`,
          name: primer?.name ?? 'primer',
          start: b.start,
          end: b.end > b.start ? b.end : doc.seq.length,
          strand: b.strand,
          tailStart: b.tailStart,
          tailEnd: b.tailEnd > b.tailStart ? b.tailEnd : b.tailStart,
          overhang: b.overhang,
          mismatches: b.mismatchPositions,
          title: `${primer?.name ?? 'Primer'}: ${describeBinding(b)}`,
        };
      }),
    );
  }, [doc]);
  return draws;
}

const PRIMER_COLOR = '#2F6FD0';
const MISMATCH_COLOR = '#FF6B57';
/** Height of one row of primer arrows, in pixels. */
const PRIMER_ROW = 17;

/**
 * Primers drawn the way they are read at the bench: a line along the bases the
 * primer anneals to, an arrowhead on its 3' end pointing the way the polymerase
 * will go, and a bump over any base the primer does not match. A 5' tail that
 * hangs off the end of the template is a dashed stub.
 */
function PrimerArrows({ draws, start, width, charWidth, onSelect }: {
  draws: PrimerDraw[];
  start: number;
  width: number;
  charWidth: number;
  onSelect: (selection: Selection | null) => void;
}) {
  const end = start + width;
  const visible = draws.filter((d) => Math.min(d.start, d.tailStart) < end && Math.max(d.end, d.tailEnd) > start);

  // Arrows that would sit on top of one another go on separate rows. The name
  // is counted as part of the arrow, so labels do not collide either.
  const rows = useMemo(() => {
    const out: PrimerDraw[][] = [];
    const left = (d: PrimerDraw) => Math.max(start, Math.min(d.start, d.tailStart));
    const right = (d: PrimerDraw) => Math.min(end, Math.max(d.end, d.tailEnd)) + d.name.length + 2;
    for (const draw of [...visible].sort((a, b) => left(a) - left(b))) {
      const row = out.find((r) => r.every((other) => right(other) <= left(draw) || right(draw) <= left(other)));
      if (row) row.push(draw);
      else out.push([draw]);
    }
    return out;
    // The name is part of the layout, so a primer renamed in the repository
    // has to be laid out again, not only redrawn.
  }, [visible.map((d) => `${d.id}:${d.name}:${d.start}:${d.end}`).join('|'), start, end]);

  if (rows.length === 0) return null;

  const x = (position: number) => (position - start) * charWidth;

  return (
    <svg
      className="mb-0.5 block"
      width={width * charWidth}
      height={rows.length * PRIMER_ROW}
      style={{ marginLeft: `${GUTTER}ch` }}
      role="img"
      aria-label="Primers"
    >
      {rows.map((row, r) => {
        const baseline = r * PRIMER_ROW + PRIMER_ROW - 4;
        return row.map((draw) => {
          const from = Math.max(start, Math.min(draw.start, draw.tailStart));
          const to = Math.min(end, Math.max(draw.end, draw.tailEnd));
          const head = draw.strand === 1 ? draw.end : draw.start;
          const showHead = head > start && head <= end;
          const headX = draw.strand === 1 ? x(draw.end) : x(draw.start);
          const bumps = draw.mismatches.filter((m) => m >= start && m < end);
          const label = `${draw.name}${draw.strand === 1 ? ' \u2192' : ' \u2190'}`;
          // Keep the name inside the line: at 9 pixels a character is about
          // 5.4 wide, and a label running off the edge would be cut in half.
          const labelWidth = label.length * 5.4;
          const lineWidth = width * charWidth;
          const wanted = draw.strand === 1 ? x(from) + 2 : x(to) - 2 - labelWidth;
          const labelX = Math.max(0, Math.min(wanted, lineWidth - labelWidth));
          return (
            <g key={draw.id} className="cursor-pointer" onClick={() => onSelect({ start: draw.start, end: draw.end, strand: draw.strand })}>
              <title>{draw.title}</title>
              <line
                x1={x(from)}
                x2={x(to)}
                y1={baseline}
                y2={baseline}
                stroke={PRIMER_COLOR}
                strokeWidth={1.6}
                strokeLinecap="round"
              />
              {/* The 5' end gets a short upright, so the direction is readable
                  even where the arrowhead falls on another line. */}
              {draw.strand === 1 && from === Math.min(draw.start, draw.tailStart) && (
                <line x1={x(from)} x2={x(from)} y1={baseline - 4} y2={baseline} stroke={PRIMER_COLOR} strokeWidth={1.6} />
              )}
              {draw.strand === -1 && to === Math.max(draw.end, draw.tailEnd) && (
                <line x1={x(to)} x2={x(to)} y1={baseline - 4} y2={baseline} stroke={PRIMER_COLOR} strokeWidth={1.6} />
              )}
              {showHead && (
                <polygon
                  points={draw.strand === 1
                    ? `${headX},${baseline} ${headX - 6},${baseline - 3.5} ${headX - 6},${baseline + 3.5}`
                    : `${headX},${baseline} ${headX + 6},${baseline - 3.5} ${headX + 6},${baseline + 3.5}`}
                  fill={PRIMER_COLOR}
                />
              )}
              {draw.overhang > 0 && (
                <line
                  x1={draw.strand === 1 ? x(from) : x(to)}
                  x2={draw.strand === 1 ? x(from) - draw.overhang * charWidth : x(to) + draw.overhang * charWidth}
                  y1={baseline}
                  y2={baseline}
                  stroke={PRIMER_COLOR}
                  strokeWidth={1.6}
                  strokeDasharray="2 2"
                />
              )}
              {bumps.map((position) => (
                <path
                  key={position}
                  d={`M ${x(position) + 0.5} ${baseline} Q ${x(position + 0.5)} ${baseline - 7} ${x(position + 1) - 0.5} ${baseline}`}
                  fill="none"
                  stroke={MISMATCH_COLOR}
                  strokeWidth={1.6}
                />
              ))}
              <text x={labelX} y={baseline - 5} fontSize="9" fill={PRIMER_COLOR}>
                {label}
              </text>
            </g>
          );
        });
      })}
    </svg>
  );
}

/**
 * The annotations under one line of bases: a coloured bar for each feature,
 * carrying its name, pointed at the end it runs towards. Bars that would
 * overlap are stacked on separate rows. Primers are drawn above the bases
 * instead, as arrows.
 */
function AnnotationLanes({ doc, start, width, onSelect }: {
  doc: DnaSequence;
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
    return fromFeatures
      .filter((b) => b.start < end && b.end > start)
      .sort((a, b) => a.start - b.start || b.end - a.end);
  }, [doc.features, start, end]);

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
                <span className="whitespace-nowrap">{band.name}</span>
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
