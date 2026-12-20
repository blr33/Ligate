/**
 * Editing the bases of a sequence. Every edit moves the annotations with the
 * bases: a feature after the edit shifts, a feature that spans it grows or
 * shrinks, and a feature entirely inside a deletion goes away with it.
 */
import { newId, normalizeSeq, reverseComplement, subsequence, translate } from './sequence';
import type { DnaSequence, Feature, HistoryStep } from './types';

function step(kind: string, description: string): HistoryStep {
  return { id: newId('step'), kind, description, at: new Date().toISOString() };
}

/** Move one coordinate across an edit that replaced [start, end) with `length` bases. */
function moveEdge(at: number, start: number, end: number, length: number): number {
  if (at <= start) return at;
  if (at >= end) return at + length - (end - start);
  // Inside the stretch that was replaced: pin it to the near edge.
  return start + Math.min(length, at - start);
}

/** Replace the bases in [start, end) with `insert`, moving the features. */
export function replaceRange(doc: DnaSequence, start: number, end: number, insert: string): DnaSequence {
  const bases = normalizeSeq(insert);
  const from = Math.max(0, Math.min(start, doc.seq.length));
  const to = Math.max(from, Math.min(end, doc.seq.length));
  const seq = doc.seq.slice(0, from) + bases + doc.seq.slice(to);

  const features: Feature[] = [];
  for (const f of doc.features) {
    // A feature wholly inside what was removed goes with it.
    if (f.start >= from && f.end <= to && to > from) continue;
    const moved = {
      ...f,
      start: moveEdge(f.start, from, to, bases.length),
      end: moveEdge(f.end, from, to, bases.length),
    };
    if (moved.end > moved.start) features.push(moved);
  }

  const removed = to - from;
  const what = removed === 0
    ? `Inserted ${bases.length} bases at ${from + 1}.`
    : bases.length === 0
      ? `Deleted bases ${from + 1}\u2013${to}.`
      : `Replaced bases ${from + 1}\u2013${to} with ${bases.length} bases.`;

  return { ...doc, seq, features, history: [...doc.history, step('edited', what)] };
}

export function insertBases(doc: DnaSequence, at: number, insert: string): DnaSequence {
  return replaceRange(doc, at, at, insert);
}

export function deleteRange(doc: DnaSequence, start: number, end: number): DnaSequence {
  return replaceRange(doc, start, end, '');
}

/** A copy under a new name, with its own ids, recorded as a copy. */
export function duplicate(doc: DnaSequence, name: string): DnaSequence {
  return {
    ...doc,
    id: newId('seq'),
    name,
    features: doc.features.map((f) => ({ ...f, id: newId('feat') })),
    primers: doc.primers.map((p) => ({ ...p, id: newId('primer') })),
    history: [
      ...doc.history,
      { ...step('copied', `Copied from ${doc.name}.`), parents: [doc.id] },
    ],
  };
}

/** The ways a stretch of sequence can be put on the clipboard, or pasted. */
export type SequenceForm = 'bases' | 'reverseComplement' | 'complement' | 'rna' | 'cdna' | 'protein';

export const SEQUENCE_FORM_LABELS: Record<SequenceForm, string> = {
  bases: 'Bases',
  reverseComplement: 'Reverse complement',
  complement: 'Complement',
  rna: 'RNA',
  cdna: 'cDNA, from RNA',
  protein: 'Protein',
};

/**
 * Convert a stretch of sequence into one of the forms above. `rna` transcribes
 * DNA, `cdna` reverse transcribes RNA back into DNA, and `protein` reads the
 * bases in frame from the first base given.
 */
export function asForm(seq: string, form: SequenceForm): string {
  const bases = seq.toUpperCase();
  switch (form) {
    case 'bases': return bases;
    case 'reverseComplement': return reverseComplement(bases);
    case 'complement': return reverseComplement(bases).split('').reverse().join('');
    case 'rna': return bases.replace(/T/g, 'U');
    case 'cdna': return bases.replace(/U/g, 'T');
    case 'protein': return translate(bases.replace(/U/g, 'T'));
  }
}

/** The selected bases of a document in the form asked for. */
export function selectionAs(doc: DnaSequence, start: number, end: number, form: SequenceForm): string {
  return asForm(subsequence(doc, start, end), form);
}
