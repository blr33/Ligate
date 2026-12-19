/** Core data model. No interface dependencies live in this folder. */

export type Topology = 'circular' | 'linear';
export type Strand = 1 | -1;

/** An annotated region. `start` is 0-based inclusive, `end` is exclusive. */
export interface Feature {
  id: string;
  name: string;
  type: string;
  start: number;
  end: number;
  strand: Strand;
  color?: string;
  notes?: Record<string, string>;
  /** True when the feature runs across the origin of a circular sequence. */
  wraps?: boolean;
}

export interface Primer {
  id: string;
  name: string;
  sequence: string;
  notes?: string;
}

/** One recorded step in how a construct was made. */
export interface HistoryStep {
  id: string;
  kind: string;
  description: string;
  at: string;
  parents?: string[];
}

export interface DnaSequence {
  id: string;
  name: string;
  /** Upper-case bases, IUPAC codes allowed. */
  seq: string;
  topology: Topology;
  features: Feature[];
  primers: Primer[];
  history: HistoryStep[];
  description?: string;
}

export const FEATURE_TYPE_COLORS: Record<string, string> = {
  CDS: '#FF6B57',
  gene: '#FF8A5B',
  promoter: '#22C3A6',
  terminator: '#7C8DB5',
  rep_origin: '#FFB627',
  misc_feature: '#9B8DF0',
  primer_bind: '#4FA3F7',
  RBS: '#22C3A6',
  polyA_signal: '#7C8DB5',
  protein_bind: '#9B8DF0',
};

const DEFAULT_COLOR = '#8C9BB5';

/**
 * A hex colour, and nothing else. Feature colours come out of files that
 * other people wrote, and these values are handed to CSS and SVG. A value
 * such as `url(https://example.com/pixel.png)` in a `background` would make
 * the app fetch that address and tell its owner the file had been opened,
 * so anything that is not plainly a colour is discarded.
 */
export function sanitizeColor(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed) ? trimmed : undefined;
}

export function featureColor(f: Feature): string {
  return sanitizeColor(f.color) ?? FEATURE_TYPE_COLORS[f.type] ?? DEFAULT_COLOR;
}
