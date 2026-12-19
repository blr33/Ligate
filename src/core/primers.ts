import type { DnaSequence, Primer, Strand } from './types';
import { gcContent, newId, normalizeSeq, reverseComplement } from './sequence';

export interface PrimerBinding {
  primerId: string;
  start: number;
  end: number;
  strand: Strand;
  /** Number of 3'-most bases that match the template exactly. */
  matchLength: number;
}

export interface TmOptions {
  /** Primer concentration in nanomolar. */
  primerNM?: number;
  /** Monovalent salt concentration in millimolar. */
  saltMM?: number;
}

/**
 * Melting temperature by nearest-neighbour thermodynamics
 * (SantaLucia 1998, unified parameters), with a salt correction.
 * Returns degrees Celsius.
 */
export function meltingTemp(seqRaw: string, opts: TmOptions = {}): number {
  const seq = normalizeSeq(seqRaw);
  if (seq.length < 2) return 0;
  const primerNM = opts.primerNM ?? 500;
  const saltMM = opts.saltMM ?? 50;

  // enthalpy (kcal/mol), entropy (cal/mol/K)
  const NN: Record<string, [number, number]> = {
    AA: [-7.9, -22.2], AT: [-7.2, -20.4], TA: [-7.2, -21.3], CA: [-8.5, -22.7],
    GT: [-8.4, -22.4], CT: [-7.8, -21.0], GA: [-8.2, -22.2], CG: [-10.6, -27.2],
    GC: [-9.8, -24.4], GG: [-8.0, -19.9],
  };
  const pair = (a: string, b: string): [number, number] => {
    const direct = NN[a + b];
    if (direct) return direct;
    const flipped = NN[reverseComplement(a + b)];
    return flipped ?? [0, 0];
  };

  let dH = 0;
  let dS = 0;
  for (let i = 0; i + 1 < seq.length; i++) {
    const [h, s] = pair(seq[i] as string, seq[i + 1] as string);
    dH += h;
    dS += s;
  }
  // Initiation terms depend on whether each end is a G/C or an A/T pair.
  const init = (base: string): [number, number] =>
    base === 'G' || base === 'C' ? [0.1, -2.8] : [2.3, 4.1];
  const [h5, s5] = init(seq[0] as string);
  const [h3, s3] = init(seq[seq.length - 1] as string);
  dH += h5 + h3;
  dS += s5 + s3;

  const R = 1.987; // cal/(mol K)
  const ct = (primerNM * 1e-9) / 4; // non-self-complementary primer
  const tm = (dH * 1000) / (dS + R * Math.log(ct)) - 273.15;

  // Salt correction (Owczarzy 2004), using the fraction of G and C bases.
  const naM = saltMM / 1000;
  const fgc = gcContent(seq);
  const corrected = 1 / (1 / (tm + 273.15) + ((4.29 * fgc - 3.95) * 1e-5 * Math.log(naM) + 9.4e-6 * Math.log(naM) ** 2));
  return corrected - 273.15;
}

export function makePrimer(name: string, sequence: string): Primer {
  return { id: newId('primer'), name, sequence: normalizeSeq(sequence) };
}

/**
 * Where each primer binds the template. A primer is treated as binding when its
 * 3' end matches exactly over at least `minMatch` bases, which is how a primer
 * with a non-annealing 5' tail (an added restriction site, for instance) works.
 */
export function findBindings(s: DnaSequence, primers: Primer[], minMatch = 14): PrimerBinding[] {
  const out: PrimerBinding[] = [];
  const template = s.topology === 'circular' ? s.seq + s.seq : s.seq;
  const n = s.seq.length;

  for (const p of primers) {
    const seq = normalizeSeq(p.sequence);
    if (seq.length < minMatch) continue;

    for (const strand of [1, -1] as Strand[]) {
      // The 3' end of the primer is what must match the template.
      const probe = strand === 1 ? seq : reverseComplement(seq);
      for (let take = seq.length; take >= minMatch; take--) {
        const frag = strand === 1 ? probe.slice(seq.length - take) : probe.slice(0, take);
        let from = 0;
        let idx = template.indexOf(frag, from);
        let found = false;
        while (idx !== -1 && idx < n) {
          out.push({
            primerId: p.id,
            start: idx % n,
            end: (idx + take) % n || n,
            strand,
            matchLength: take,
          });
          found = true;
          from = idx + 1;
          idx = template.indexOf(frag, from);
        }
        if (found) break; // longest exact match wins
      }
    }
  }
  return out;
}
