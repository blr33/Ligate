// Sequence logic for Ligate. No interface dependencies: everything here is plain
// data in, plain data out, so it can be tested directly and reused elsewhere.

export type Topology = "circular" | "linear";

export interface SequenceDocument {
  name: string;
  /** Top strand, 5' to 3', upper case IUPAC letters. */
  bases: string;
  topology: Topology;
}

const COMPLEMENT: Record<string, string> = {
  A: "T", T: "A", G: "C", C: "G", U: "A",
  R: "Y", Y: "R", S: "S", W: "W", K: "M", M: "K",
  B: "V", V: "B", D: "H", H: "D", N: "N",
};

/** Reverse complement of a DNA string, keeping IUPAC ambiguity codes and case. */
export function reverseComplement(bases: string): string {
  let out = "";
  for (let i = bases.length - 1; i >= 0; i--) {
    const b = bases[i];
    const up = b.toUpperCase();
    const c = COMPLEMENT[up];
    if (c === undefined) throw new Error(`Not a nucleotide: "${b}" at position ${i + 1}`);
    out += b === up ? c : c.toLowerCase();
  }
  return out;
}

/** A new, empty sequence document. */
export function blankDocument(name: string, topology: Topology = "circular"): SequenceDocument {
  return { name, bases: "", topology };
}
