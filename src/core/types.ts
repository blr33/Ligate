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

export function featureColor(f: Feature): string {
  return f.color ?? FEATURE_TYPE_COLORS[f.type] ?? '#8C9BB5';
}
