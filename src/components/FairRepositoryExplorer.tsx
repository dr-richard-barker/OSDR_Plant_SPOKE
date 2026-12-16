import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree } from 'lucide-react';
import type { RepoFileSpec } from '../data/repoMetadataAndSchema';
import {
  ALL_REPO_FILES,
  computeSha256Hex,
  downloadFairRepositoryZip,
  downloadSingleTextFile,
} from '../utils/exportRepoZip';

const CATEGORIES: Array<'All' | RepoFileSpec['category']> = [
  'All',
  'FAIR Metadata',
  'Config Tables',
  'Neo4j Schema',
  'Python ETL',
  'MCP Server',
  'Docs & CI',
];

export function FairRepositoryExplorer() {
  const [selectedCategory, setSelectedCategory] = useState<'All' | RepoFileSpec['category']>('All');
  const [selectedPath, setSelectedPath] = useState<string>(ALL_REPO_FILES[0].path);
  const [copied, setCopied] = useState(false);
  const [sha256, setSha256] = useState<string>('');
  const [zipStatus, setZipStatus] = useState<string>('');

  const filteredFiles = useMemo(() => {
    if (selectedCategory === 'All') return ALL_REPO_FILES;
    return ALL_REPO_FILES.filter((f) => f.category === selectedCategory);
  }, [selectedCategory]);

  const activeFile = useMemo(
    () => ALL_REPO_FILES.find((f) => f.path === selectedPath) ?? ALL_REPO_FILES[0],
    [selectedPath]
  );

  useEffect(() => {
    let cancelled = false;
    computeSha256Hex(activeFile.content).then((hash) => {
      if (!cancelled) setSha256(hash);
    });
    return () => {
      cancelled = true;
    };
  }, [activeFile]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadZip = async () => {
    setZipStatus('Computing SHA-256 manifest & packaging ZIP...');
    try {
      const res = await downloadFairRepositoryZip();
      setZipStatus(
        `Exported ${res.fileCount} files with fair_manifest_sha256.json (${res.manifestHash.slice(0, 12)}…).`
      );
    } catch {
      setZipStatus('Failed to export archive.');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50">
      {/* Sub-header */}
      <div className="px-6 py-4 bg-white border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            FAIR &amp; Zenodo-Ready Repository Scaffold (spoke-plant-genelab)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Complete typed Python 3.12+ ETL, OBO parser, Neo4j Cypher, read-only MCP server, RO-Crate,
            and CI/CD workflows ready to push to GitHub and mint a Zenodo DOI.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {zipStatus && <span className="text-xs font-mono text-teal-700">{zipStatus}</span>}
          <button
            type="button"
            onClick={handleDownloadZip}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Full ZIP + SHA-256 Manifest
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === cat
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* File Tree + Code Viewer */}
      <div className="flex-1 flex min-h-0">
        <aside className="w-[330px] shrink-0 bg-white border-r border-slate-200 overflow-y-auto divide-y divide-slate-100">
          <div className="px-4 py-2.5 text-xs font-semibold text-slate-500 flex items-center gap-2 bg-slate-50/70">
            <FolderTree className="w-3.5 h-3.5" />
            Repository Files ({filteredFiles.length})
          </div>
          {filteredFiles.map((file) => {
            const active = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                  active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileCode2
                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`}
                  />
                  <span
                    className={`text-xs font-mono truncate ${
                      active ? 'font-semibold text-teal-900' : 'text-slate-800'
                    }`}
                  >
                    {file.path}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-500 line-clamp-2 pl-5.5">
                  {file.summary}
                </div>
              </button>
            );
          })}
        </aside>

        <div className="flex-1 flex flex-col min-w-0 bg-white">
          <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
            <div className="min-w-0">
              <div className="text-sm font-mono font-semibold text-slate-900 truncate">
                {activeFile.path}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                {activeFile.category} · SHA-256: {sha256 || 'calculating…'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadSingleTextFile(
                    activeFile.path.split('/').pop() ?? 'artifact.txt',
                    activeFile.content
                  )
                }
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download File
              </button>
            </div>
          </div>
          <pre className="flex-1 p-5 text-xs font-mono text-slate-800 overflow-auto leading-relaxed bg-slate-50/30">
            {activeFile.content}
          </pre>
        </div>
      </div>
    </div>
  );
}
