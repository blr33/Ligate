import { create } from 'zustand';
import type { CutSite, Enzyme } from '../core/enzymes';
import { COMMON_ENZYMES, findCutSites } from '../core/enzymes';
import { parseFasta } from '../core/fasta';
import { parseGenBank } from '../core/genbank';
import type { MultipleAlignment } from '../core/msa';
import type { DnaSequence, Feature, Primer, Strand } from '../core/types';
import { emptySequence, newId, reverseComplementRecord, setOrigin, setTopology } from '../core/sequence';

/** Roughly 50 MB of sequence text, far beyond any ordinary plasmid file. */
const MAX_FILE_CHARACTERS = 50_000_000;

export type ViewTab = 'map' | 'sequence' | 'enzymes' | 'features' | 'primers' | 'alignments' | 'history';
export type Theme = 'light' | 'dark';

export interface Selection {
  start: number;
  end: number;
  strand: Strand;
}

interface AppState {
  documents: DnaSequence[];
  activeId: string | null;
  view: ViewTab;
  selection: Selection | null;
  enzymeSet: Enzyme[];
  showEnzymes: boolean;
  onlyUniqueCutters: boolean;
  /** Show all three reading frames of both strands under the bases. */
  showFrames: boolean;
  theme: Theme;
  paletteOpen: boolean;
  statusMessage: string | null;
  /** Saved alignments, newest first. They outlive the dialog that made them. */
  alignments: MultipleAlignment[];
  activeAlignmentId: string | null;

  active: () => DnaSequence | null;
  cutSites: () => CutSite[];

  openDocument: (doc: DnaSequence) => void;
  openFromText: (name: string, text: string) => number;
  closeDocument: (id: string) => void;
  setActive: (id: string) => void;
  setView: (view: ViewTab) => void;
  select: (selection: Selection | null) => void;
  update: (id: string, change: (doc: DnaSequence) => DnaSequence) => void;
  addFeature: (feature: Omit<Feature, 'id'>) => void;
  removeFeature: (featureId: string) => void;
  addPrimer: (primer: Omit<Primer, 'id'>) => void;
  removePrimer: (primerId: string) => void;
  setEnzymeSet: (enzymes: Enzyme[]) => void;
  toggleShowEnzymes: () => void;
  toggleUniqueCutters: () => void;
  toggleShowFrames: () => void;
  toggleTheme: () => void;
  setPaletteOpen: (open: boolean) => void;
  say: (message: string | null) => void;
  addAlignment: (alignment: MultipleAlignment) => void;
  removeAlignment: (id: string) => void;
  setActiveAlignment: (id: string | null) => void;
  describeRun: (id: string, name: string, runAt: string | undefined) => void;

  reverseComplementActive: () => void;
  setOriginHere: () => void;
  toggleTopology: () => void;
}

export const useStore = create<AppState>((set, get) => ({
  documents: [],
  activeId: null,
  view: 'map',
  selection: null,
  enzymeSet: COMMON_ENZYMES,
  showEnzymes: true,
  onlyUniqueCutters: true,
  showFrames: false,
  theme: 'light',
  paletteOpen: false,
  statusMessage: null,
  alignments: [],
  activeAlignmentId: null,

  active: () => {
    const { documents, activeId } = get();
    return documents.find((d) => d.id === activeId) ?? null;
  },

  cutSites: () => {
    const doc = get().active();
    if (!doc || !get().showEnzymes) return [];
    return findCutSites(doc, get().enzymeSet);
  },

  openDocument: (doc) =>
    set((s) => ({ documents: [...s.documents, doc], activeId: doc.id, selection: null })),

  openFromText: (name, text) => {
    // A file from elsewhere should not be able to wedge the app by being huge.
    if (text.length > MAX_FILE_CHARACTERS) {
      set({ statusMessage: `${name} is too large to open (over ${MAX_FILE_CHARACTERS / 1e6} million characters).` });
      return 0;
    }
    const trimmed = text.trimStart();
    const parsed = trimmed.startsWith('>') ? parseFasta(text) : parseGenBank(text);
    const docs = parsed.length > 0 ? parsed : [{ ...emptySequence(name), id: newId('seq') }];
    set((s) => ({
      documents: [...s.documents, ...docs],
      activeId: docs[docs.length - 1]?.id ?? s.activeId,
      selection: null,
    }));
    return docs.length;
  },

  closeDocument: (id) =>
    set((s) => {
      const documents = s.documents.filter((d) => d.id !== id);
      return {
        documents,
        activeId: s.activeId === id ? documents[documents.length - 1]?.id ?? null : s.activeId,
      };
    }),

  setActive: (id) => set({ activeId: id, selection: null }),
  setView: (view) => set({ view }),
  select: (selection) => set({ selection }),

  update: (id, change) =>
    set((s) => ({ documents: s.documents.map((d) => (d.id === id ? change(d) : d)) })),

  addFeature: (feature) => {
    const doc = get().active();
    if (!doc) return;
    get().update(doc.id, (d) => ({ ...d, features: [...d.features, { ...feature, id: newId('feat') }] }));
  },

  removeFeature: (featureId) => {
    const doc = get().active();
    if (!doc) return;
    get().update(doc.id, (d) => ({ ...d, features: d.features.filter((f) => f.id !== featureId) }));
  },

  addPrimer: (primer) => {
    const doc = get().active();
    if (!doc) return;
    get().update(doc.id, (d) => ({ ...d, primers: [...d.primers, { ...primer, id: newId('primer') }] }));
  },

  removePrimer: (primerId) => {
    const doc = get().active();
    if (!doc) return;
    get().update(doc.id, (d) => ({ ...d, primers: d.primers.filter((p) => p.id !== primerId) }));
  },

  setEnzymeSet: (enzymes) => set({ enzymeSet: enzymes }),
  toggleShowEnzymes: () => set((s) => ({ showEnzymes: !s.showEnzymes })),
  toggleUniqueCutters: () => set((s) => ({ onlyUniqueCutters: !s.onlyUniqueCutters })),
  toggleShowFrames: () => set((s) => ({ showFrames: !s.showFrames })),
  toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  say: (message) => set({ statusMessage: message }),

  addAlignment: (alignment) =>
    set((state) => ({
      alignments: [alignment, ...state.alignments],
      activeAlignmentId: alignment.id,
      view: 'alignments',
    })),

  removeAlignment: (id) =>
    set((state) => {
      const left = state.alignments.filter((a) => a.id !== id);
      return {
        alignments: left,
        activeAlignmentId: state.activeAlignmentId === id ? (left[0]?.id ?? null) : state.activeAlignmentId,
      };
    }),

  setActiveAlignment: (id) => set({ activeAlignmentId: id }),

  describeRun: (id, name, runAt) =>
    set((state) => ({
      alignments: state.alignments.map((a) =>
        a.id === id ? { ...a, name, ...(runAt === undefined || runAt === '' ? { runAt: undefined } : { runAt }) } : a),
    })),

  reverseComplementActive: () => {
    const doc = get().active();
    if (!doc) return;
    get().update(doc.id, reverseComplementRecord);
    get().say(`Reverse complemented ${doc.name}.`);
  },

  setOriginHere: () => {
    const doc = get().active();
    const selection = get().selection;
    if (!doc || !selection) return;
    get().update(doc.id, (d) => setOrigin(d, selection.start));
    get().select(null);
    get().say(`Origin moved to base ${selection.start + 1}.`);
  },

  toggleTopology: () => {
    const doc = get().active();
    if (!doc) return;
    const next = doc.topology === 'circular' ? 'linear' : 'circular';
    get().update(doc.id, (d) => setTopology(d, next));
    get().say(`${doc.name} is now ${next}.`);
  },
}));
