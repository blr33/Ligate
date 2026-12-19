import { describe, expect, it } from 'vitest';
import { parseFasta, toFasta } from '../fasta';
import { parseGenBank, parseLocation, toGenBank } from '../genbank';

describe('FASTA', () => {
  it('parses several records', () => {
    const records = parseFasta('>one first\nATGC\nGGTT\n>two\nAAAA\n');
    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({ name: 'one', seq: 'ATGCGGTT', description: 'first' });
    expect(records[1]?.seq).toBe('AAAA');
  });

  it('round-trips', () => {
    const [original] = parseFasta('>plasmid\n' + 'ATGC'.repeat(40) + '\n');
    const [again] = parseFasta(toFasta(original!));
    expect(again?.seq).toBe(original?.seq);
  });
});

describe('parseLocation', () => {
  it('converts a 1-based inclusive range to a 0-based half-open one', () => {
    expect(parseLocation('10..20', 100)).toMatchObject({ start: 9, end: 20, strand: 1 });
  });
  it('reads the complement strand', () => {
    expect(parseLocation('complement(5..9)', 100)).toMatchObject({ start: 4, end: 9, strand: -1 });
  });
  it('reads a single base', () => {
    expect(parseLocation('42', 100)).toMatchObject({ start: 41, end: 42 });
  });
  it('tolerates the partial-feature markers', () => {
    expect(parseLocation('<1..>30', 100)).toMatchObject({ start: 0, end: 30 });
  });
  it('recognises a join that runs across the origin', () => {
    expect(parseLocation('join(90..100,1..10)', 100))
      .toMatchObject({ start: 89, end: 110, wraps: true });
  });
});

const record = `LOCUS       pTest                     40 bp ds-DNA     circular SYN 19-DEC-2026
DEFINITION  A small test plasmid.
FEATURES             Location/Qualifiers
     CDS             5..16
                     /label="tinyORF"
                     /note="a made-up reading
                     frame"
     promoter        complement(20..30)
                     /label="pTest promoter"
ORIGIN
        1 atgcatgcat ggctagctaa cccgggtttt aaaaccccgg
//
`;

describe('GenBank', () => {
  it('reads the locus line, topology and sequence', () => {
    const [s] = parseGenBank(record);
    expect(s?.name).toBe('pTest');
    expect(s?.topology).toBe('circular');
    expect(s?.seq).toBe('ATGCATGCATGGCTAGCTAACCCGGGTTTTAAAACCCCGG');
    expect(s?.seq).toHaveLength(40);
  });

  it('reads features, labels and strands', () => {
    const [s] = parseGenBank(record);
    expect(s?.features).toHaveLength(2);
    expect(s?.features[0]).toMatchObject({ name: 'tinyORF', type: 'CDS', start: 4, end: 16, strand: 1 });
    expect(s?.features[1]).toMatchObject({ name: 'pTest promoter', strand: -1 });
  });

  it('joins a qualifier that runs over two lines', () => {
    const [s] = parseGenBank(record);
    expect(s?.features[0]?.notes?.['note']).toBe('a made-up readingframe');
  });

  it('round-trips through the writer', () => {
    const [original] = parseGenBank(record);
    const [again] = parseGenBank(toGenBank(original!));
    expect(again?.seq).toBe(original?.seq);
    expect(again?.topology).toBe('circular');
    expect(again?.features.map((f) => [f.name, f.start, f.end, f.strand]))
      .toEqual(original?.features.map((f) => [f.name, f.start, f.end, f.strand]));
  });
});
