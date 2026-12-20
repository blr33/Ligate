import {useZoom} from './Zoom';
import type { Tracks } from './Visibility';
import { useMapDrag } from './useMapDrag';
import { useMemo,useRef } from 'react';
import type { CutSite } from '../core/enzymes';
import { groupByEnzyme } from '../core/enzymes';
import {displaySites} from './primerSites';
import { featureColor, type DnaSequence, type Feature } from '../core/types';
import type { Selection } from '../state/store';
import { formatBases,mapTicks } from './geometry';

interface Props {
  tracks: Tracks;
  doc: DnaSequence;
  cutSites: CutSite[];
  onlyUniqueCutters: boolean;
  selection: Selection | null;
  onSelect: (selection: Selection | null, extend?: boolean) => void;
}

const WIDTH = 1100;
const LEFT = 60;
const RIGHT = 60;
const TRACK = WIDTH - LEFT - RIGHT;
const AXIS_Y = 150;
const BAR = 14;
const ROW = 20;

/**
 * The whole sequence on one line: enzyme sites named above it, features as
 * arrows below it, and primers under those. This is the view for seeing the
 * layout of a construct at a glance, without reading any bases.
 */
export default function LinearMap({ tracks, doc, cutSites, onlyUniqueCutters, selection, onSelect }: Props) {
  const n = doc.seq.length;
  const pane=useRef<HTMLDivElement>(null);
  const {zoom,controls}=useZoom(pane,'linearZoom');

  const sites = useMemo(() => {
    const list = onlyUniqueCutters
      ? [...groupByEnzyme(cutSites).values()].filter((hits) => hits.length === 1).flat()
      : cutSites;
    return [...list].sort((a, b) => a.topCut - b.topCut);
  }, [cutSites, onlyUniqueCutters]);

  const rows = useMemo(() => packRows(doc.features), [doc.features]);
  const bindings = useMemo(() => displaySites(doc), [doc]);

  const drag = useMapDrag(n, onSelect, (x, y, initial) => {
    if (initial && Math.abs(y - AXIS_Y) > 12) return null;
    return (x - LEFT) / TRACK;
  });

  if (n === 0) {
    return <p className="p-6 text-[13px] opacity-60">{`${doc.name} has no bases yet.`}</p>;
  }

  const x = (position: number) => LEFT + (Math.max(0, Math.min(position, n)) / n) * TRACK;
  const featureRows = Math.max(...rows.values(), -1) + 1;
  const siteRows = labelRows(sites.map((s) => x(s.topCut)));
  const topHeight = Math.max(...siteRows.values(), 0) + 1;
  const height = AXIS_Y + featureRows * ROW + (bindings.length > 0 ? 28 : 0) + 60;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="px-2 pt-1">{controls}</div>
      <div ref={pane} className="min-h-0 flex-1 overflow-auto p-4">
      <svg {...drag}
        viewBox={`0 0 ${WIDTH} ${height}`}
        style={{width:zoom*100+"%",maxWidth:zoom===1?1100:"none"}}
        role="img"
        aria-label={`Linear map of ${doc.name}`}
        className="max-w-[1100px] touch-none select-none"
      >
        {/* Enzyme sites: a name, a drop line, and a tick on the backbone. */}
        {sites.map((site, i) => {
          const at = x(site.topCut);
          const row = siteRows.get(i) ?? 0;
          const labelY = AXIS_Y - 24 - (topHeight - 1 - row) * 14;
          return (
            <g key={`${site.enzyme.name}-${site.topCut}-${i}`} className="cursor-pointer hover:underline"
              onClick={e => onSelect({ start: site.siteStart, end: Math.min(n, site.siteStart + site.enzyme.size), strand: site.strand }, e.shiftKey)}>
              <text x={at} y={labelY} fontSize={11} textAnchor="middle" fill="currentColor" opacity={0.75}>
                {`${site.enzyme.name} (${site.topCut + 1})`}
              </text>
              <line x1={at} y1={labelY + 4} x2={at} y2={AXIS_Y - 7} stroke="currentColor" strokeWidth={1} opacity={0.3} />
              <line x1={at} y1={AXIS_Y - 7} x2={at} y2={AXIS_Y + 7} stroke="currentColor" strokeWidth={1.5} opacity={0.6} />
            </g>
          );
        })}

        {/* The backbone, and the selected stretch of it. */}
        <line x1={LEFT} y1={AXIS_Y} x2={LEFT + TRACK} y2={AXIS_Y} stroke="currentColor" strokeWidth={3} opacity={0.55} />
        {selection && (
          <rect
            x={x(Math.min(selection.start, selection.end))}
            y={AXIS_Y - 9}
            width={Math.max(1.5, x(Math.max(selection.start, selection.end)) - x(Math.min(selection.start, selection.end)))}
            height={18}
            fill="#ffbe33"
            opacity={0.35}
          />
        )}
        {doc.topology === 'circular' && (
          <>
            <text x={LEFT} y={AXIS_Y + 26} fontSize={10} textAnchor="middle" fill="currentColor" opacity={0.4}>1</text>
            <text x={LEFT + TRACK} y={AXIS_Y + 26} fontSize={10} textAnchor="middle" fill="currentColor" opacity={0.4}>
              {formatBases(n)}
            </text>
          </>
        )}

        {/* Features as arrows under the backbone, packed so none overlap. */}
        {tracks.mapAnnotations && doc.features.map((feature) => {
          const row = rows.get(feature.id) ?? 0;
          const y = AXIS_Y + 22 + row * ROW;
          const from = x(feature.start);
          const to = Math.max(from + 4, x(feature.end));
          const color = featureColor(feature);
          const selected = selection?.start === feature.start && selection?.end === feature.end;
          return (
            <g
              key={feature.id}
              className="cursor-pointer"
              onClick={e => onSelect({ start: feature.start, end: feature.end, strand: feature.strand }, e.shiftKey)}
            >
              <title>{`${feature.name} — ${feature.type}, bases ${feature.start + 1}–${feature.end}`}</title>
              <path d={arrow(from, to, y, BAR, feature.strand)} fill={color} opacity={selected ? 1 : 0.85} />
              <text
                x={(from + to) / 2}
                y={y + 4}
                fontSize={10}
                textAnchor="middle"
                fill="#fff"
                className="pointer-events-none select-none"
              >
                {to - from > feature.name.length * 6 ? feature.name : ''}
              </text>
              {to - from <= feature.name.length * 6 && (
                <text x={(from + to) / 2} y={y - BAR / 2 - 3} fontSize={10} textAnchor="middle"
                      fill="currentColor" opacity={0.75}>
                  {feature.name}
                </text>
              )}
            </g>
          );
        })}

        {/* Primers, as short arrows under everything else. */}
        {tracks.mapPrimers && bindings.map((binding, i) => {
          const y = AXIS_Y + 26 + featureRows * ROW;
          const from = x(binding.start);
          const to = Math.max(from + 3, x(binding.end));
          const primer = doc.primers.find((p) => p.id === binding.primerId);
          return (
            <g key={i} data-attached-primer={binding.primerId} data-site-start={binding.start} data-site-end={binding.end} data-strand={binding.strand} className="cursor-pointer"
               onClick={e => onSelect({ start: binding.start, end: binding.end, strand: binding.strand }, e.shiftKey)}>
              <desc>{`${primer?.name ?? 'primer'} at ${binding.start + 1}–${binding.end}`}</desc>
              <path d={arrow(from, to, y, 7, binding.strand)} fill="#2F6FD0" opacity={0.9} />
              <text x={to + 4} y={y + 3} fontSize={10} fill="currentColor" opacity={0.7}>{primer?.name ?? ''}</text>
            </g>
          );
        })}

        {/* The ruler along the bottom. */}
        {tracks.axis && mapTicks(n).map((position) => (
          <g key={position}>
            <line x1={x(position-.5)} y1={height - 26} x2={x(position-.5)} y2={height - 20} stroke="currentColor" opacity={0.35} />
            <text x={x(position-.5)} y={height - 8} fontSize={10} textAnchor="middle" fill="currentColor" opacity={0.5}>
              {formatBases(position)}
            </text>
          </g>
        ))}
        {tracks.axis && <line x1={LEFT} y1={height - 26} x2={LEFT + TRACK} y2={height - 26} stroke="currentColor" opacity={0.2} />}
      </svg>
      </div>
    </div>
  );
}

/** A rectangle with one end drawn as a point, in the direction of the strand. */
function arrow(from: number, to: number, y: number, bar: number, strand: 1 | -1): string {
  const head = Math.min(8, Math.max(2, (to - from) / 3));
  const top = y - bar / 2;
  const bottom = y + bar / 2;
  if (strand === 1) {
    return `M${from} ${top} L${to - head} ${top} L${to} ${y} L${to - head} ${bottom} L${from} ${bottom} Z`;
  }
  return `M${to} ${top} L${from + head} ${top} L${from} ${y} L${from + head} ${bottom} L${to} ${bottom} Z`;
}

/** Put features on rows so that none overlaps another on the same row. */
function packRows(features: Feature[]): Map<string, number> {
  const sorted = [...features].sort((a, b) => a.start - b.start || b.end - a.end);
  const ends: number[] = [];
  const rows = new Map<string, number>();
  for (const feature of sorted) {
    let row = ends.findIndex((end) => end <= feature.start);
    if (row === -1) {
      row = ends.length;
      ends.push(0);
    }
    ends[row] = feature.end + 1;
    rows.set(feature.id, row);
  }
  return rows;
}

/** Stack enzyme labels that would otherwise sit on top of one another. */
function labelRows(positions: number[], gap = 54): Map<number, number> {
  const rows = new Map<number, number>();
  const lastAt: number[] = [];
  positions.forEach((at, i) => {
    let row = lastAt.findIndex((x) => at - x >= gap);
    if (row === -1) {
      row = lastAt.length;
      lastAt.push(-Infinity);
    }
    lastAt[row] = at;
    rows.set(i, row);
  });
  return rows;
}
