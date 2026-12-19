import { describe, expect, it } from 'vitest';
import { findBindings, makePrimer, meltingTemp } from '../primers';
import type { DnaSequence } from '../types';

/**
 * Reference values come from Biopython's MeltingTemp.Tm_NN with the
 * Allawi & SantaLucia (1997) table and the Owczarzy (2004) salt correction,
 * at 125 nM effective duplex concentration and 50 mM monovalent salt.
 */
describe('meltingTemp', () => {
  const cases: Array<[string, number]> = [
    ['GTAAAACGACGGCCAGT', 52.49],
    ['ATGCATGCATGCATGCATGC', 57.89],
    ['GCGCGCGCGCGCGCGCGCGC', 84.42],
    ['ATATATATATATATATATAT', 23.34],
    ['CAGGAAACAGCTATGAC', 46.52],
  ];

  for (const [seq, expected] of cases) {
    it(`matches the reference value for ${seq}`, () => {
      expect(meltingTemp(seq)).toBeCloseTo(expected, 2);
    });
  }

  it('rises with salt concentration', () => {
    expect(meltingTemp('ATGCATGCATGCATGCATGC', { saltMM: 200 }))
      .toBeGreaterThan(meltingTemp('ATGCATGCATGCATGCATGC', { saltMM: 50 }));
  });

  it('returns zero for a sequence too short to have nearest neighbours', () => {
    expect(meltingTemp('A')).toBe(0);
  });
});

const template: DnaSequence = {
  id: 's',
  name: 'template',
  seq: 'AAAAGGTACCATGGCTAGCTAGGGCCCTTTT',
  topology: 'linear',
  features: [],
  primers: [],
  history: [],
};

describe('findBindings', () => {
  it('finds a forward primer', () => {
    const p = makePrimer('fwd', 'GGTACCATGGCTAGC');
    const hits = findBindings(template, [p]);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ start: 4, strand: 1, matchLength: 15 });
  });

  it('finds a reverse primer', () => {
    const p = makePrimer('rev', 'AAAAGGGCCCTAGCTAGCCATG');
    const hits = findBindings(template, [p]);
    expect(hits[0]?.strand).toBe(-1);
  });

  it('ignores a non-annealing 5 prime tail', () => {
    // The first 10 bases are an added restriction site that is not in the template.
    const p = makePrimer('tailed', 'CCCCCCCCCCGGTACCATGGCTAGC');
    const hits = findBindings(template, [p]);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.matchLength).toBe(15);
  });

  it('reports nothing when the primer does not match', () => {
    expect(findBindings(template, [makePrimer('no', 'TTTTTTTTTTTTTTTT')])).toHaveLength(0);
  });
});
