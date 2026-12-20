import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toFasta } from './core/fasta';
import { toGenBank } from './core/genbank';
import { reverseComplement, subsequence, translate } from './core/sequence';
import { isNotebook, isProtein, type DnaSequence, type Feature, type Item, type ProteinSequence } from './core/types';
import { useStore, VIEWS_BY_KIND, type ViewTab } from './state/store';
import AlignmentView from './ui/AlignmentView';
import CommandPalette from './ui/CommandPalette';
import MenuBar from './ui/MenuBar';
import PlasmidMap from './ui/PlasmidMap';
import FileTree from './ui/FileTree';
import SequenceView from './ui/SequenceView';
import { EnzymesTable, FeaturesTable, HistoryList, PrimersTable, SelectionBar } from './ui/Tables';
import { buildMenus, matchesShortcut, type Menu } from './ui/commands';
import { demoPlasmid } from './ui/demo';
import {
  AddFeatureDialog, AddPrimerDialog, DesignPrimersDialog, DetectFeaturesDialog, EnzymeSetDialog,
  AssemblyDialog, CodonDialog, CompareDialog, CrisprDialog, GelDialog, OrfDialog,
  RestrictionCloneDialog, SangerDialog,
} from './ui/dialogs';
import { newId } from './core/sequence';
import {
  CompositionView, ImportDialog, NewItemDialog, NotebookView, PasteBasesDialog, ProteinView, TranslateDialog,
} from './ui/items';
import { asForm, SEQUENCE_FORM_LABELS } from './core/edit';
import { oligosToCsv } from './core/oligos';
import { ImportOligosDialog, PrimerLibrary, PrimerWizard } from './ui/primers';
import { formatBases } from './ui/geometry';

type DialogKind =
  | 'feature' | 'primer' | 'design' | 'detect' | 'orfs' | 'gel' | 'enzymes' | 'clone' | 'sanger'
  | 'compare' | 'crispr' | 'gibson' | 'goldenGate' | 'codon' | 'new' | 'translate' | 'insert'
  | 'replace' | 'import' | 'wizard' | 'oligos' | null;

const VIEW_LABELS: Record<ViewTab, string> = {
  map: 'Map',
  sequence: 'Sequence',
  enzymes: 'Enzymes',
  features: 'Features',
  primers: 'Primers',
  alignments: 'Alignments',
  history: 'History',
  protein: 'Protein',
  composition: 'Composition',
  entry: 'Entry',
};

export default function App() {
  const store = useStore();
  const doc = store.active();
  const item = store.activeItem();
  const protein = store.activeProtein();
  const note = store.activeNote();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [filter, setFilter] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  // Open the example plasmid on first run so every view has something to show.
  useEffect(() => {
    const store = useStore.getState();
    if (store.documents.length === 0) {
      const folder = store.createFolder('Example project', null);
      const demo = demoPlasmid();
      store.openDocument(demo);
      store.moveItem(demo.id, folder.id);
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
          newItem: () => setDialog('new'),
          duplicateItem: store.duplicateActive,
          importSequences: () => setDialog('import'),
          insertBases: () => setDialog('insert'),
          replaceSelection: () => setDialog(store.selection ? 'replace' : 'insert'),
          deleteSelection: store.deleteSelection,
          copyAs: (form) => copy(selectedText === '' ? '' : asForm(selectedText, form), SEQUENCE_FORM_LABELS[form].toLowerCase()),
          newNotebookEntry: () => store.createNote('Untitled entry'),
          translateToProtein: () => setDialog('translate'),
          openFile: () => fileInput.current?.click(),
          closeTab: () => item && store.closeItem(item.id),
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
          primerWizard: () => setDialog('wizard'),
          importPrimers: () => setDialog('oligos'),
          exportPrimers: () => download(oligosToCsv(store.oligos), 'primers.csv'),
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
    [doc, item, store, selectedText, copy, download],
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

  const viewTabs: ViewTab[] = useMemo(() => {
    if (protein) return [...VIEWS_BY_KIND.protein];
    if (note) return [...VIEWS_BY_KIND.notebook];
    return [...VIEWS_BY_KIND.dna];
  }, [protein, note]);

  const visibleItems = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return store.items().filter((i) => i.name.toLowerCase().includes(needle));
  }, [store, filter]);

  return (
    <div
      className="flex h-full flex-col bg-white text-navy dark:bg-[#0f1628] dark:text-slate-100"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
      onDrop={async (e) => {
        const files = [...e.dataTransfer.files];
        if (files.length === 0) return;
        e.preventDefault();
        let opened = 0;
        for (const file of files) opened += store.openFromText(file.name, await file.text());
        store.say(`Opened ${opened} sequence${opened === 1 ? '' : 's'} from ${files.length} file${files.length === 1 ? '' : 's'}.`);
      }}
    >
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
        <aside className="flex w-64 shrink-0 flex-col border-r border-current/10">
          <div className="flex items-center gap-1 px-2 pt-2">
            <input
              className="min-w-0 flex-1 rounded border border-current/15 bg-transparent px-2 py-1 text-[12px] outline-none focus:border-teal"
              placeholder="Filter files"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <button
              className="rounded border border-current/15 px-2 py-1 text-[12px] hover:bg-current/10"
              title="New folder"
              aria-label="New folder"
              onClick={() => store.createFolder('New folder', null)}
            >
              {'\u{1F4C1}+'}
            </button>
          </div>
          <button
            className="mx-2 my-2 rounded bg-navy px-2 py-1.5 text-[12px] text-white dark:bg-teal dark:text-navy"
            onClick={() => setDialog('new')}
          >
            New
          </button>
          <FileTree
            items={visibleItems}
            folders={store.folders}
            folderOf={store.folderOf}
            collapsed={store.collapsed}
            activeId={store.activeId}
            onOpen={store.setActive}
            onToggleFolder={store.toggleFolder}
            onMove={store.moveItem}
            onNewFolder={(parentId) => store.createFolder('New folder', parentId)}
            onRenameFolder={store.renameFolder}
            onRemoveFolder={store.removeFolder}
          />
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-hidden">
            {item ? (
              <Body
                item={item}
                onDesignPrimers={() => setDialog('wizard')}
                onImportPrimers={() => setDialog('oligos')}
                onExportPrimers={() => download(oligosToCsv(store.oligos), 'primers.csv')}
              />
            ) : (
              <StartScreen onNew={() => setDialog('new')} />
            )}
          </div>

          <nav className="flex items-center gap-1 border-t border-current/10 px-2 py-1">
            {viewTabs.map((tab) => (
              <button
                key={tab}
                className={[
                  'rounded px-2.5 py-1 text-[12px]',
                  store.view === tab ? 'bg-navy text-white dark:bg-teal dark:text-navy' : 'hover:bg-current/10',
                ].join(' ')}
                onClick={() => store.setView(tab)}
              >
                {VIEW_LABELS[tab]}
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
      {dialog === 'new' && (
        <NewItemDialog
          onClose={() => setDialog(null)}
          onCreate={(kind, name, text) => {
            if (kind === 'notebook') store.createNote(name, text);
            else if (kind === 'protein') store.createProtein({ name, seq: text });
            else store.createSequence(name, kind, text);
            store.say(`Created ${name}.`);
          }}
        />
      )}
      {dialog === 'translate' && doc && (
        <TranslateDialog
          doc={doc}
          selection={store.selection}
          onClose={() => setDialog(null)}
          onCreate={(protein) => {
            const made = store.createProtein({
              ...protein,
              history: [{
                id: newId('step'),
                kind: 'translated',
                description: `Translated from ${protein.translatedFrom.documentName}.`,
                at: new Date().toISOString(),
                parents: [protein.translatedFrom.documentId],
              }],
            });
            store.say(`${made.name}: ${made.seq.length} residues.`);
          }}
        />
      )}
      {(dialog === 'insert' || dialog === 'replace') && doc && (
        <PasteBasesDialog
          mode={dialog === 'replace' ? 'replace' : 'insert'}
          selection={store.selection}
          onClose={() => setDialog(null)}
          onApply={(bases, start, end) => store.replaceBases(start, end, bases)}
        />
      )}
      {dialog === 'import' && (
        <ImportDialog
          onClose={() => setDialog(null)}
          onImport={(name, text) => {
            const opened = store.openFromText(name, text);
            store.say(`Imported ${opened} sequence${opened === 1 ? '' : 's'}.`);
            return opened;
          }}
        />
      )}
      {dialog === 'wizard' && doc && (
        <PrimerWizard
          doc={doc}
          selection={store.selection}
          onClose={() => setDialog(null)}
          onAdd={(primers, alsoToLibrary) => {
            for (const p of primers) store.addPrimer(p);
            if (alsoToLibrary) store.addOligos(primers.map((p) => ({ ...p, id: newId('oligo') })));
            store.setView('primers');
            store.say(`Added ${primers.length} primers${alsoToLibrary ? ', and kept them in the repository' : ''}.`);
          }}
        />
      )}
      {dialog === 'oligos' && (
        <ImportOligosDialog
          onClose={() => setDialog(null)}
          onImport={(primers) => {
            store.addOligos(primers);
            store.setView('primers');
            store.say(`Imported ${primers.length} primer${primers.length === 1 ? '' : 's'}.`);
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

function Body({ item, onDesignPrimers, onImportPrimers, onExportPrimers }: {
  item: Item;
  onDesignPrimers: () => void;
  onImportPrimers: () => void;
  onExportPrimers: () => void;
}) {
  const store = useStore();
  const cutSites = store.cutSites();

  if (isNotebook(item)) {
    return (
      <NotebookView
        entry={item}
        items={store.items()}
        onChange={(change) => store.updateNote(item.id, change)}
        onOpen={store.setActive}
      />
    );
  }

  if (isProtein(item)) return <ProteinBody protein={item} />;

  const doc = item as DnaSequence;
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
      return (
        <div className="h-full overflow-auto">
          <PrimersTable doc={doc} onSelect={store.select} onRemove={store.removePrimer} onDesign={onDesignPrimers} />
          <PrimerLibrary
            doc={doc}
            oligos={store.oligos}
            onAddToDocument={(primer) => {
              store.addPrimer({ name: primer.name, sequence: primer.sequence, ...(primer.notes ? { notes: primer.notes } : {}) });
              store.say(`Added ${primer.name} to ${doc.name}.`);
            }}
            onRemove={store.removeOligo}
            onImport={onImportPrimers}
            onExport={onExportPrimers}
            onSelect={store.select}
          />
        </div>
      );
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
    default:
      return null;
  }
}

function ProteinBody({ protein }: { protein: ProteinSequence }) {
  const store = useStore();
  switch (store.view) {
    case 'composition':
      return <CompositionView protein={protein} />;
    case 'features':
      return (
        <div className="h-full overflow-auto px-4 py-3 text-[12px]">
          {protein.features.length === 0
            ? <p className="opacity-60">No regions marked on this protein yet.</p>
            : (
              <ul>
                {protein.features.map((f) => (
                  <li key={f.id} className="border-b border-current/8 py-1">
                    {`${f.name} \u2014 residues ${f.start + 1}\u2013${f.end}`}
                  </li>
                ))}
              </ul>
            )}
        </div>
      );
    case 'history':
      return (
        <div className="h-full overflow-auto px-4 py-3 text-[12px]">
          {protein.history.length === 0
            ? <p className="opacity-60">Nothing recorded yet.</p>
            : (
              <ul>
                {protein.history.map((step) => (
                  <li key={step.id} className="border-b border-current/8 py-1">{step.description}</li>
                ))}
              </ul>
            )}
        </div>
      );
    default:
      return <ProteinView protein={protein} colored />;
  }
}

function TabStrip() {
  const store = useStore();
  const open: Item[] = store.items();
  if (open.length === 0) return null;
  return (
    <div className="flex items-end gap-0.5 border-b border-current/10 bg-current/3 px-2 pt-1">
      {open.map((d) => (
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
            onClick={() => store.closeItem(d.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

function StartScreen({ onNew }: { onNew: () => void }) {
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
          onClick={onNew}
        >
          New
        </button>
      </div>
    </div>
  );
}
