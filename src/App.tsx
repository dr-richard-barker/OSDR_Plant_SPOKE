import { useEffect, useState } from 'react';
import { Download, Moon, Sun } from 'lucide-react';
import { KnowledgeGraphExplorer } from './components/KnowledgeGraphExplorer';
import { ExamplesShowcase } from './components/ExamplesShowcase';
import { MappingWorkbench } from './components/MappingWorkbench';
import { McpToolSimulator } from './components/McpToolSimulator';
import { FairRepositoryExplorer } from './components/FairRepositoryExplorer';
import { BioinformaticsChat } from './components/BioinformaticsChat';
import { downloadFairRepositoryZip } from './utils/exportRepoZip';

type ActiveView = 'graph' | 'examples' | 'mapping' | 'mcp' | 'repository' | 'chat';
type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'spoke-plantlab-theme';

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'graph', label: 'Graph Explorer' },
  { id: 'examples', label: 'Examples' },
  { id: 'mapping', label: 'Ontology & Orthology' },
  { id: 'mcp', label: 'MCP Tools' },
  { id: 'repository', label: 'FAIR Repository' },
  { id: 'chat', label: 'Research Chat' },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('graph');
  const [exporting, setExporting] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore storage access restrictions
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access restrictions
    }
  }, [theme]);

  const handleGlobalExport = async () => {
    setExporting(true);
    try {
      await downloadFairRepositoryZip();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('graph')}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          SPOKE-PlantLab
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="flex items-center gap-5 overflow-x-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme toggle + primary action */}
        <div className="shrink-0 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-pressed={theme === 'dark'}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="h-8 px-2.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5" />
                Dark
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                Light
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleGlobalExport}
            disabled={exporting}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Packaging…' : 'Export Repository Zip'}
          </button>
        </div>
      </header>

      {/* Active Workspace View */}
      <main className="flex-1 flex flex-col min-h-0">
        {activeView === 'graph' && <KnowledgeGraphExplorer theme={theme} />}
        {activeView === 'examples' && <ExamplesShowcase />}
        {activeView === 'mapping' && <MappingWorkbench />}
        {activeView === 'mcp' && <McpToolSimulator />}
        {activeView === 'repository' && <FairRepositoryExplorer />}
        <div className={activeView === 'chat' ? 'flex-1 flex flex-col min-h-0' : 'hidden'}>
          <BioinformaticsChat />
        </div>
      </main>

      {/* Quiet Attribution Footer */}
      <footer className="h-9 shrink-0 bg-white border-t border-slate-200 px-6 flex items-center justify-between text-[11px] text-slate-500">
        <span className="truncate">
          Richard J. Barker · Purdue University · ORCID 0000-0001-5681-9857
        </span>
        <span className="font-mono whitespace-nowrap shrink-0">
          BSD-3-Clause · Derived from BaranziniLab/spoke_genelab &amp; sbl-sdsc/mcp-genelab
        </span>
      </footer>
    </div>
  );
}
