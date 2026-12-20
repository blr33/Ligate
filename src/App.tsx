import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toFasta } from './core/fasta';
import { toGenBank } from './core/genbank';
import { reverseComplement, subsequence, translate } from './core/sequence';
import type { DnaSequence, Feature } from './core/types';
import { useStore, type ViewTab } from './state/store';
import AlignmentView from './ui/AlignmentView';
import CommandPalette from './ui/CommandPalette';
import MenuBar from './ui/MenuBar';
import PlasmidMap from './ui/PlasmidMap';
import SequenceView from './ui/SequenceView';
import { EnzymesTable, FeaturesTable, HistoryList, PrimersTable, SelectionBar } from './ui/Tables';
import { buildMenus, matchesShortcut, type Menu } from './ui/commands';
import { demoPlasmid } from './ui/demo';
import {
  AddFeatureDialog, AddPrimerDialog, DesignPrimersDialog, DetectFeaturesDialog, EnzymeSetDialog,
  AssemblyDialog, CodonDialog, CompareDialog, CrisprDialog, GelDialog, OrfDialog,
  RestrictionCloneDialog, SangerDialog,
} from './ui/dialogs';
import { emptySequence, newId } from './core/sequence';
import { formatBases } from './ui/geometry';

type DialogKind =
  | 'feature' | 'primer' | 'design' | 'detect' | 'orfs' | 'gel' | 'enzymes' | 'clone' | 'sanger'
  | 'compare' | 'crispr' | 'gibson' | 'goldenGate' | 'codon' | null;

const VIEW_TABS: Array<{ id: ViewTab; label: string }> = [
  { id: 'map', label: 'Map' },
  { id: 'sequence', label: 'Sequence' },
  { id: 'enzymes', label: 'Enzymes' },
  { id: 'features', label: 'Features' },
  { id: 'primers', label: 'Primers' },
  { id: 'alignments', label: 'Alignments' },
  { id: 'history', label: 'History' },
];

export default function App() {
  const store = useStore();
  const doc = store.active();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [filter, setFilter] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  // Open the example plasmid on first run so every view has something to show.
  useEffect(() => {
    if (useStore.getState().documents.length === 0) {
      useStore.getState().openDocument(demoPlasmid());
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', store.theme === 'dark');
  }, [store.theme]);

  const selectedText = useMemo(
    () => (doc && store.selection ? subsequence(doc, store.selection.start, store.selection.end) : ''),
    [doc, store.selection],
  );

  const copy = useCallback((text: string, what: string) => {
    void navigator.clipboard?.writeText(text);
    store.say(`Copied ${what}.`);
  }, [store]);

  const download = useCallback((text: string, filename: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    store.say(`Exported ${filename}.`);
  }, [store]);

  const menus: Menu[] = useMemo(
    () =>
      buildMenus({
        hasDocument: doc !== null,
        hasSelection: store.selection !== null,
        isCircular: doc?.topology === 'circular',
        view: store.view,
        showEnzymes: store.showEnzymes,
        onlyUniqueCutters: store.onlyUniqueCutters,
        showFrames: store.showFrames,
        theme: store.theme,
        actions: {
          newSequence: () => store.openDocument({ ...emptySequence('Untitled'), id: newId('seq') }),
          openFile: () => fileInput.current?.click(),
          closeTab: () => doc && store.closeDocument(doc.id),
          exportFasta: () => doc && download(toFasta(doc), `${doc.name}.fasta`),
          exportGenBank: () => doc && download(toGenBank(doc), `${doc.name}.gb`),
          copySelection: () => copy(selectedText, `${formatBases(selectedText.length)} bases`),
          copyReverseComplement: () => copy(reverseComplement(selectedText), 'the reverse complement'),
          copyTranslation: () => copy(translate(selectedText), 'the translation'),
          selectAll: () => doc && store.select({ start: 0, end: doc.seq.length, strand: 1 }),
          setView: store.setView,
          toggleShowEnzymes: store.toggleShowEnzymes,
          toggleUniqueCutters: store.toggleUniqueCutters,
          toggleShowFrames: store.toggleShowFrames,
          toggleTheme: store.toggleTheme,
          reverseComplement: store.reverseComplementActive,
          setOrigin: store.setOriginHere,
          toggleTopology: store.toggleTopology,
          addFeatureFromSelection: () => setDialog('feature'),
          addPrimerFromSelection: () => setDialog('primer'),
          designPrimers: () => setDialog('design'),
          detectFeatures: () => setDialog('detect'),
          findOrfs: () => setDialog('orfs'),
          simulateGel: () => setDialog('gel'),
          alignReads: () => setDialog('sanger'),
          compareSequences: () => setDialog('compare'),
          designGuides: () => setDialog('crispr'),
          gibsonAssembly: () => setDialog('gibson'),
          goldenGateAssembly: () => setDialog('goldenGate'),
          optimizeCodons: () => setDialog('codon'),
          openPalette: () => store.setPaletteOpen(true),
          restrictionClone: () => setDialog('clone'),
          chooseEnzymeSet: () => setDialog('enzymes'),
        },
      }),
    [doc, store, selectedText, copy, download],
  );

  // Menu shortcuts, so the keyboard reaches everything the menus do.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      for (const menu of menus) {
        for (const item of menu.items) {
          if (item.shortcut && item.run && item.enabled !== false && matchesShortcut(e, item.shortcut)) {
            e.preventDefault();
            item.run();
            return;
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menus]);

  const visibleDocuments = useMemo(
    () => store.documents.filter((d) => d.name.toLowerCase().includes(filter.trim().toLowerCase())),
    [store.documents, filter],
  );

  return (
    <div className="flex h-full flex-col bg-white text-navy dark:bg-[#0f1628] dark:text-slate-100">
      <header className="flex items-center gap-2 bg-navy py-1 text-white">
        <span className="pl-3 text-[13px] font-semibold tracking-tight">Ligate</span>
        <MenuBar menus={menus} />
        <div className="ml-auto flex items-center gap-2 pr-3">
          <button
            className="rounded px-2 py-1 text-[12px] hover:bg-white/10"
            onClick={() => store.setPaletteOpen(true)}
          >
            Search commands
          </button>
        </div>
      </header>

      <TabStrip />

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-56 shrink-0 flex-col border-r border-current/10">
          <input
            className="m-2 rounded border border-current/15 bg-transparent px-2 py-1 text-[12px] outline-none focus:border-teal"
            placeholder="Filter files"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <ul className="min-h-0 flex-1 overflow-auto px-1 pb-2 text-[12px]">
            {visibleDocuments.map((d) => (
              <li key={d.id}>
                <button
                  className={[
                    'flex w-full items-center justify-between rounded px-2 py-1 text-left',
                    d.id === store.activeId ? 'bg-teal/20' : 'hover:bg-current/5',
                  ].join(' ')}
                  onClick={() => store.setActive(d.id)}
                >
                  <span className="truncate">{d.name}</span>
                  <span className="ml-2 shrink-0 opacity-45">{formatBases(d.seq.length)}</span>
                </button>
              </li>
            ))}
            {visibleDocuments.length === 0 && (
              <li className="px-2 py-2 opacity-50">Nothing open.</li>
            )}
          </ul>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-hidden">
            {doc ? <Body doc={doc} onDesignPrimers={() => setDialog('design')} /> : <StartScreen />}
          </div>

          <nav className="flex items-center gap-1 border-t border-current/10 px-2 py-1">
            {VIEW_TABS.map((tab) => (
              <button
                key={tab.id}
                className={[
                  'rounded px-2.5 py-1 text-[12px]',
                  store.view === tab.id ? 'bg-navy text-white dark:bg-teal dark:text-navy' : 'hover:bg-current/10',
                ].join(' ')}
                onClick={() => store.setView(tab.id)}
              >
                {tab.label}
              </button>
            ))}
            <div className="ml-auto pr-2 text-[11px]">
              {store.statusMessage ? (
                <span className="text-teal">{store.statusMessage}</span>
              ) : doc ? (
                <SelectionBar doc={doc} selection={store.selection} />
              ) : null}
            </div>
          </nav>
        </main>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept=".fa,.fasta,.gb,.gbk,.genbank,.seq,.txt"
        className="hidden"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          let opened = 0;
          for (const file of files) opened += store.openFromText(file.name, await file.text());
          store.say(`Opened ${opened} sequence${opened === 1 ? '' : 's'}.`);
          e.target.value = '';
        }}
      />

      {store.paletteOpen && <CommandPalette menus={menus} onClose={() => store.setPaletteOpen(false)} />}

      {dialog === 'feature' && doc && store.selection && (
        <AddFeatureDialog
          selection={store.selection}
          onClose={() => setDialog(null)}
          onAdd={(name, type, strand) =>
            store.addFeature({ name, type, strand, start: store.selection!.start, end: store.selection!.end })}
        />
      )}
      {dialog === 'primer' && doc && store.selection && (
        <AddPrimerDialog
          doc={doc}
          selection={store.selection}
          onClose={() => setDialog(null)}
          onAdd={(name, sequence) => store.addPrimer({ name, sequence })}
        />
      )}
      {dialog === 'design' && doc && (
        <DesignPrimersDialog
          doc={doc}
          selection={store.selection}
          onClose={() => setDialog(null)}
          onAdd={(primers) => {
            for (const p of primers) store.addPrimer(p);
            store.setView('primers');
            store.say(`Added ${primers.length} primers.`);
          }}
        />
      )}
      {dialog === 'detect' && doc && (
        <DetectFeaturesDialog
          doc={doc}
          documents={store.documents}
          onClose={() => setDialog(null)}
          onAdd={(features) => {
            for (const f of features) store.addFeature(f);
            store.setView('features');
            store.say(`Added ${features.length} feature${features.length === 1 ? '' : 's'}.`);
          }}
        />
      )}
      {dialog === 'orfs' && doc && (
        <OrfDialog
          doc={doc}
          onClose={() => setDialog(null)}
          onSelect={store.select}
          onAdd={(features: Array<Omit<Feature, 'id'>>) => {
            for (const f of features) store.addFeature(f);
            store.setView('features');
            store.say(`Added ${features.length} reading frame${features.length === 1 ? '' : 's'} as features.`);
          }}
        />
      )}
      {dialog === 'gel' && doc && (
        <GelDialog doc={doc} enzymeSet={store.enzymeSet} onClose={() => setDialog(null)} />
      )}
      {dialog === 'sanger' && doc && (
        <SangerDialog
          doc={doc}
          onSelect={store.select}
          onClose={() => setDialog(null)}
          onSaveAlignment={(alignment) => {
            store.addAlignment(alignment);
            store.say(`Kept ${alignment.name}, ${alignment.rows.length - 1} reads.`);
          }}
        />
      )}
      {dialog === 'compare' && (
        <CompareDialog
          documents={store.documents}
          onClose={() => setDialog(null)}
          onSave={(alignment) => {
            store.addAlignment(alignment);
            store.say(alignment.rows.length === 0
              ? 'Nothing could be aligned.'
              : `Aligned ${alignment.rows.length} sequences into ${alignment.columns} columns.`);
          }}
        />
      )}
      {dialog === 'crispr' && doc && (
        <CrisprDialog
          doc={doc}
          documents={store.documents}
          selection={store.selection ?? undefined}
          onSelect={store.select}
          onClose={() => setDialog(null)}
          onAdd={(features) => {
            for (const f of features) store.addFeature(f);
            store.setView('features');
            store.say(`Added ${features.length} guide${features.length === 1 ? '' : 's'} as features.`);
          }}
        />
      )}
      {(dialog === 'gibson' || dialog === 'goldenGate') && (
        <AssemblyDialog
          documents={store.documents}
          mode={dialog === 'gibson' ? 'gibson' : 'goldenGate'}
          onClose={() => setDialog(null)}
          onOpen={(product) => {
            store.openDocument(product);
            store.say(`Opened ${product.name}, ${formatBases(product.seq.length)} bp.`);
          }}
        />
      )}
      {dialog === 'codon' && doc && (
        <CodonDialog
          doc={doc}
          documents={store.documents}
          selection={store.selection ?? undefined}
          onClose={() => setDialog(null)}
          onOpen={(product) => {
            store.openDocument(product);
            store.say(`Opened ${product.name}, ${formatBases(product.seq.length)} bp.`);
          }}
        />
      )}
      {dialog === 'enzymes' && (
        <EnzymeSetDialog
          current={store.enzymeSet}
          onClose={() => setDialog(null)}
          onChoose={(enzymes) => {
            store.setEnzymeSet(enzymes);
            store.say(`Using ${enzymes.length} enzymes.`);
          }}
        />
      )}
      {dialog === 'clone' && doc && (
        <RestrictionCloneDialog
          documents={store.documents}
          activeId={doc.id}
          onClose={() => setDialog(null)}
          onDone={(result, note) => {
            store.openDocument(result);
            store.setView('history');
            store.say(note);
          }}
        />
      )}
    </div>
  );
}

function Body({ doc, onDesignPrimers }: { doc: DnaSequence; onDesignPrimers: () => void }) {
  const store = useStore();
  const cutSites = store.cutSites();

  switch (store.view) {
    case 'map':
      return (
        <PlasmidMap
          doc={doc}
          cutSites={cutSites}
          onlyUniqueCutters={store.onlyUniqueCutters}
          selection={store.selection}
          onSelect={store.select}
        />
      );
    case 'sequence':
      return (
        <SequenceView
          doc={doc}
          cutSites={cutSites}
          selection={store.selection}
          onSelect={store.select}
          showTranslation
          showFrames={store.showFrames}
        />
      );
    case 'enzymes':
      return (
        <EnzymesTable
          doc={doc}
          cutSites={cutSites}
          onlyUniqueCutters={store.onlyUniqueCutters}
          onSelect={store.select}
        />
      );
    case 'features':
      return <FeaturesTable doc={doc} onSelect={store.select} onRemove={store.removeFeature} />;
    case 'primers':
      return <PrimersTable doc={doc} onSelect={store.select} onRemove={store.removePrimer} onDesign={onDesignPrimers} />;
    case 'alignments':
      return (
        <AlignmentView
          alignments={store.alignments}
          activeId={store.activeAlignmentId}
          onSelect={store.setActiveAlignment}
          onRemove={store.removeAlignment}
          onDescribe={store.describeRun}
        />
      );
    case 'history':
      return <HistoryList doc={doc} />;
  }
}

function TabStrip() {
  const store = useStore();
  if (store.documents.length === 0) return null;
  return (
    <div className="flex items-end gap-0.5 border-b border-current/10 bg-current/3 px-2 pt-1">
      {store.documents.map((d) => (
        <div
          key={d.id}
          className={[
            'group flex items-center gap-2 rounded-t px-3 py-1.5 text-[12px]',
            d.id === store.activeId ? 'bg-white shadow-sm dark:bg-[#0f1628]' : 'opacity-60 hover:opacity-100',
          ].join(' ')}
        >
          <button onClick={() => store.setActive(d.id)}>{d.name}</button>
          <button
            className="opacity-0 group-hover:opacity-60 hover:!opacity-100"
            aria-label={`Close ${d.name}`}
            onClick={() => store.closeDocument(d.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

function StartScreen() {
  const store = useStore();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <img src="/ligate-icon.svg" alt="" width={72} height={72} className="rounded-2xl" />
      <div>
        <h1 className="text-lg font-semibold">Ligate</h1>
        <p className="mt-1 text-[13px] opacity-60">Open a sequence, or start a new one.</p>
      </div>
      <div className="flex gap-2">
        <button
          className="rounded bg-navy px-3 py-1.5 text-[12px] text-white dark:bg-teal dark:text-navy"
          onClick={() => store.openDocument(demoPlasmid())}
        >
          Open the example plasmid
        </button>
        <button
          className="rounded border border-current/20 px-3 py-1.5 text-[12px] hover:bg-current/10"
          onClick={() => store.openDocument({ ...emptySequence('Untitled'), id: newId('seq') })}
        >
          New sequence
        </button>
      </div>
    </div>
  );
}
