import type { DnaSequence, Strand } from './types';
import { CODON_TABLE, reverseComplement, subsequence, translate } from './sequence';

export interface Orf {
  start: number;
  end: number;
  strand: Strand;
  frame: 0 | 1 | 2;
  protein: string;
}

export interface OrfOptions {
  /** Shortest open reading frame to report, in amino acids. */
  minAminoAcids?: number;
  /** Require an ATG start codon. */
  requireStart?: boolean;
}

/** Find open reading frames on both strands. */
export function findOrfs(s: DnaSequence, opts: OrfOptions = {}): Orf[] {
  const minAA = opts.minAminoAcids ?? 50;
  const requireStart = opts.requireStart ?? true;
  const n = s.seq.length;
  if (n < 3) return [];

  const out: Orf[] = [];
  const forward = s.topology === 'circular' ? s.seq + s.seq.slice(0, 2) : s.seq;
  const reverse = reverseComplement(forward);

  for (const strand of [1, -1] as Strand[]) {
    const text = strand === 1 ? forward : reverse;
    for (const frame of [0, 1, 2] as const) {
      let open: number | null = requireStart ? null : frame;
      for (let i = frame; i + 3 <= text.length; i += 3) {
        const codon = text.slice(i, i + 3);
        const aa = CODON_TABLE[codon];
        if (requireStart && open === null && codon === 'ATG') {
          open = i;
          continue;
        }
        if (aa === '*' && open !== null) {
          const length = (i + 3 - open) / 3 - 1;
          if (length >= minAA) {
            const a = open;
            const b = i + 3;
            out.push({
              start: strand === 1 ? a % n : n - (b % (n + 2)),
              end: strand === 1 ? b : n - a,
              strand,
              frame,
              protein: translate(text.slice(a, b)),
            });
          }
          open = requireStart ? null : i + 3;
        }
      }
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Translation of the three reading frames on one strand, as a string per frame. */
export function frameTranslations(s: DnaSequence, strand: Strand): [string, string, string] {
  const text = strand === 1 ? s.seq : reverseComplement(s.seq);
  return [0, 1, 2].map((f) => translate(text.slice(f))) as [string, string, string];
}

/** Translate a selected region, honouring the strand. */
export function translateRegion(s: DnaSequence, start: number, end: number, strand: Strand): string {
  const region = subsequence(s, start, end);
  return translate(strand === 1 ? region : reverseComplement(region));
}
