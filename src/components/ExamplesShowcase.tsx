import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileJson,
  Package,
} from 'lucide-react';
import {
  EDGE_TONE_COLOR,
  ExampleGraphNode,
  NODE_STYLE_MAP,
  PUBLICATION_EXAMPLES,
  PublicationExample,
  ZONE_TINT_STYLES,
  computeEdgePath,
} from '../data/exampleKnowledgeGraphs';
import {
  downloadAllExamplesZip,
  downloadExampleJson,
  downloadExamplePng,
  downloadExampleSvg,
} from '../utils/exportExampleFigures';

interface InteractiveFigurePlateProps {
  example: PublicationExample;
}

function InteractiveFigurePlate({ example }: InteractiveFigurePlateProps) {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const nodeById = useMemo(
    () => new Map(example.nodes.map((node) => [node.id, node])),
    [example.nodes]
  );

  const connectedToHovered = useMemo(() => {
    if (!hoveredNodeId) return null;
    const nodeIds = new Set<string>([hoveredNodeId]);
    const edgeIds = new Set<string>();
    for (const edge of example.edges) {
      if (edge.source === hoveredNodeId || edge.target === hoveredNodeId) {
        edgeIds.add(edge.id);
        nodeIds.add(edge.source);
        nodeIds.add(edge.target);
      }
    }
    return { nodeIds, edgeIds };
  }, [example.edges, hoveredNodeId]);

  const hoveredNode: ExampleGraphNode | null = hoveredNodeId
    ? (nodeById.get(hoveredNodeId) ?? null)
    : null;

  return (
    <div className="mx-6 mt-5 rounded-md border border-slate-200 overflow-hidden">
      {/* Authentic white print-paper publication canvas (preserved in both Light and Dark modes) */}
      <div className="w-full overflow-x-auto" style={{ backgroundColor: '#ffffff' }}>
        <svg
          viewBox={`0 0 ${example.width} ${example.height}`}
          role="img"
          aria-label={`Figure ${example.figureNumber}: ${example.subtitle}`}
          className="w-full h-auto block min-w-[680px] select-none"
        >
          <defs>
            {Object.entries(EDGE_TONE_COLOR).map(([tone, color]) => (
              <marker
                key={tone}
                id={`${example.id}-arrow-${tone}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={color} />
              </marker>
            ))}
          </defs>

          <rect x="0" y="0" width={example.width} height={example.height} fill="#ffffff" />

          {/* Architectural swimlane bands */}
          {example.zones.map((zone) => {
            const style = ZONE_TINT_STYLES[zone.tint];
            return (
              <g key={zone.label}>
                <rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.w}
                  height={zone.h}
                  rx={8}
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth={1.2}
                />
                <text
                  x={zone.x + 12}
                  y={zone.y + 18}
                  fontFamily="IBM Plex Sans, -apple-system, BlinkMacSystemFont, sans-serif"
                  fontSize="10.5"
                  fontWeight="700"
                  letterSpacing="0.4"
                  fill={style.title}
                >
                  {zone.label.toUpperCase()}
                </text>
              </g>
            );
          })}

          {/* Directed, sign-separated edges */}
          {example.edges.map((edge) => {
            const src = nodeById.get(edge.source);
            const dst = nodeById.get(edge.target);
            if (!src || !dst) return null;

            const color = EDGE_TONE_COLOR[edge.tone];
            const { d, midX, midY } = computeEdgePath(src, dst, edge.curveOffset ?? 0);
            const labelY = midY + (edge.labelOffsetY ?? 0);
            const pillW = Math.max(46, edge.label.length * 5.8 + 10);
            const isDimmed =
              connectedToHovered !== null && !connectedToHovered.edgeIds.has(edge.id);
            const isHighlighted =
              connectedToHovered !== null && connectedToHovered.edgeIds.has(edge.id);

            return (
              <g
                key={edge.id}
                opacity={isDimmed ? 0.2 : 1}
                style={{ transition: 'opacity 140ms ease' }}
              >
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={isHighlighted ? 2.8 : 2}
                  strokeDasharray={edge.dashed ? '6 4' : undefined}
                  markerEnd={`url(#${example.id}-arrow-${edge.tone})`}
                />
                <rect
                  x={midX - pillW / 2}
                  y={labelY - 8.5}
                  width={pillW}
                  height={16}
                  rx={3}
                  fill="#ffffff"
                  stroke={color}
                  strokeOpacity={isHighlighted ? 0.85 : 0.35}
                  strokeWidth={isHighlighted ? 1.2 : 0.8}
                />
                <text
                  x={midX}
                  y={labelY + 3}
                  textAnchor="middle"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="9"
                  fontWeight="600"
                  fill={color}
                >
                  {edge.label}
                </text>
              </g>
            );
          })}

          {/* Typed knowledge-graph nodes */}
          {example.nodes.map((node) => {
            const style = NODE_STYLE_MAP[node.kind];
            const w = node.w ?? 160;
            const h = node.h ?? 46;
            const rx =
              node.kind === 'orthogroup'
                ? 12
                : node.kind === 'gene' || node.kind === 'mgene'
                  ? 20
                  : 6;
            const left = node.x - w / 2;
            const top = node.y - h / 2;
            const isHovered = hoveredNodeId === node.id;
            const isDimmed =
              connectedToHovered !== null && !connectedToHovered.nodeIds.has(node.id);

            return (
              <g
                key={node.id}
                opacity={isDimmed ? 0.32 : 1}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                style={{ cursor: 'pointer', transition: 'opacity 140ms ease' }}
              >
                {isHovered && (
                  <rect
                    x={left - 3.5}
                    y={top - 3.5}
                    width={w + 7}
                    height={h + 7}
                    rx={rx + 3}
                    fill="none"
                    stroke="#0f766e"
                    strokeWidth={2}
                    strokeOpacity={0.65}
                  />
                )}
                <rect
                  x={left}
                  y={top}
                  width={w}
                  height={h}
                  rx={rx}
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth={isHovered ? 2.4 : 1.8}
                />
                <text
                  x={node.x}
                  y={node.sublabel ? node.y - 3 : node.y + 4}
                  textAnchor="middle"
                  fontFamily="IBM Plex Sans, -apple-system, BlinkMacSystemFont, sans-serif"
                  fontSize="11.5"
                  fontWeight="700"
                  fill={style.text}
                >
                  {node.label}
                </text>
                {node.sublabel && (
                  <text
                    x={node.x}
                    y={node.y + 12}
                    textAnchor="middle"
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="9.2"
                    fill={style.subtext}
                  >
                    {node.sublabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Node Inspector Strip + Legend */}
      <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs min-h-[20px]">
          {hoveredNode ? (
            <p className="text-slate-800 leading-snug">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-teal-700 mr-2">
                {NODE_STYLE_MAP[hoveredNode.kind].tag}
              </span>
              <span className="font-semibold text-slate-900">{hoveredNode.label}</span>
              {hoveredNode.sublabel && (
                <span className="font-mono text-[11px] text-slate-500 ml-1.5">
                  ({hoveredNode.sublabel})
                </span>
              )}
              <span className="text-slate-600 ml-2">— {hoveredNode.detail}</span>
            </p>
          ) : (
            <p className="text-slate-500">
              Hover over any node to highlight connected paths and inspect biological metadata.
            </p>
          )}
          <span className="font-mono text-[10px] text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
            {example.nodes.length} nodes · {example.edges.length} edges
          </span>
        </div>

        {/* Publication Figure Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 border-t border-slate-200/80">
          {example.legend.map((item) => (
            <div key={item.label} className="inline-flex items-center gap-2 text-[11px] text-slate-600">
              {item.kind === 'box' ? (
                <span
                  className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                  style={{ backgroundColor: item.color }}
                />
              ) : (
                <svg width="18" height="8" viewBox="0 0 18 8" className="shrink-0" aria-hidden="true">
                  <line
                    x1="0"
                    y1="4"
                    x2="18"
                    y2="4"
                    stroke={item.color}
                    strokeWidth="2.4"
                    strokeDasharray={item.kind === 'dashed-line' ? '4 2.5' : undefined}
                  />
                </svg>
              )}
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ExamplesShowcase() {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<string>(PUBLICATION_EXAMPLES[0].id);
  const [expandedCypherIds, setExpandedCypherIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renderingPngId, setRenderingPngId] = useState<string | null>(null);
  const [packagingZip, setPackagingZip] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        root,
        rootMargin: '-12% 0px -65% 0px',
        threshold: [0.1, 0.35, 0.6],
      }
    );

    for (const ex of PUBLICATION_EXAMPLES) {
      const el = document.getElementById(ex.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const scrollToExample = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const toggleCypher = (id: string) => {
    setExpandedCypherIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyCypher = async (example: PublicationExample) => {
    try {
      await navigator.clipboard.writeText(example.cypher);
      setCopiedId(example.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === example.id ? null : current));
      }, 1800);
    } catch {
      setExportError('Clipboard access was blocked by the browser.');
    }
  };

  const handlePngDownload = async (example: PublicationExample) => {
    setExportError(null);
    setRenderingPngId(example.id);
    try {
      await downloadExamplePng(example);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to rasterize 300 DPI PNG image.'
      );
    } finally {
      setRenderingPngId(null);
    }
  };

  const handleDownloadAllZip = async () => {
    setExportError(null);
    setPackagingZip(true);
    try {
      await downloadAllExamplesZip();
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to package publication figures ZIP.'
      );
    } finally {
      setPackagingZip(false);
    }
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-slate-50">
      {/* Left Sticky Figure Navigation & Bulk Publication Download Rail */}
      <aside className="w-72 shrink-0 bg-white border-r border-slate-200 hidden lg:flex flex-col overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-700">
            Publication Atlas
          </p>
          <h2 className="text-sm font-semibold text-slate-900 mt-1">
            5 Core Research Questions
          </h2>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Scroll to read each biological use case and export journal-grade diagrams.
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Example figures">
          {PUBLICATION_EXAMPLES.map((example) => {
            const isActive = activeId === example.id;
            return (
              <button
                key={example.id}
                type="button"
                onClick={() => scrollToExample(example.id)}
                className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-teal-50/70 border-teal-200 text-slate-900'
                    : 'bg-transparent border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                      isActive ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  >
                    Figure {example.figureNumber}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {example.nodes.length}N
                  </span>
                </div>
                <p className="text-xs font-medium mt-0.5 leading-snug">{example.shortTitle}</p>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
          <button
            type="button"
            onClick={handleDownloadAllZip}
            disabled={packagingZip}
            className="w-full px-3.5 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Package className="w-3.5 h-3.5" />
            {packagingZip ? 'Packaging 5 Figures…' : 'Download All 5 Figures (ZIP)'}
          </button>

          <dl className="grid grid-cols-2 gap-y-1 text-[11px] text-slate-600">
            <dt className="text-slate-500">Vector</dt>
            <dd className="font-mono text-right text-slate-800">SVG 1.1</dd>
            <dt className="text-slate-500">Print Raster</dt>
            <dd className="font-mono text-right text-slate-800 tabular-nums">300 DPI PNG</dd>
            <dt className="text-slate-500">Graph Data</dt>
            <dd className="font-mono text-right text-slate-800">JSON + Cypher</dd>
            <dt className="text-slate-500">License</dt>
            <dd className="font-mono text-right text-slate-800">BSD-3-Clause</dd>
          </dl>
        </div>
      </aside>

      {/* Main Scrollable Reader Workspace */}
      <section
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-5 sm:px-8 py-8 scroll-smooth"
      >
        <div className="max-w-5xl mx-auto space-y-8 pb-12">
          {/* Editorial Introduction */}
          <header className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="max-w-2xl">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                  Publication-Ready Knowledge Graph Showcase
                </p>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">
                  Five High-Impact Questions Answered by SPOKE-PlantLab
                </h1>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Each example pairs a core spaceflight plant biology question with a pre-built,
                  human-readable knowledge graph rendered on print-ready white plates. Export any
                  figure individually as editable Vector SVG, 300 DPI PNG (2880×1746 px), or
                  structured JSON, or download the complete manuscript bundle.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadAllZip}
                disabled={packagingZip}
                className="px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-md inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {packagingZip ? 'Packaging ZIP…' : 'Download All 5 Figures (ZIP)'}
              </button>
            </div>

            {/* Compact Jump Bar for Smaller Viewports */}
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2 lg:hidden">
              {PUBLICATION_EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => scrollToExample(ex.id)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded transition-colors cursor-pointer"
                >
                  Fig {ex.figureNumber}: {ex.shortTitle}
                </button>
              ))}
            </div>

            {exportError && (
              <p className="mt-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2">
                {exportError}
              </p>
            )}
          </header>

          {/* 5 Scrollable Publication Figure Articles */}
          {PUBLICATION_EXAMPLES.map((example) => {
            const isCypherOpen = Boolean(expandedCypherIds[example.id]);
            const isRenderingPng = renderingPngId === example.id;
            const isCopied = copiedId === example.id;

            return (
              <article
                key={example.id}
                id={example.id}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden scroll-mt-6"
              >
                {/* Question & Executive Summary */}
                <div className="px-6 pt-6 pb-4 border-b border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                      Figure {example.figureNumber} · {example.shortTitle}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      Vector SVG · 300 DPI PNG · JSON
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-semibold text-slate-900 leading-snug mt-2">
                    {example.question}
                  </h2>

                  <p className="text-xs font-medium text-slate-500 mt-1">{example.subtitle}</p>

                  <p className="text-sm text-slate-700 leading-relaxed mt-3">{example.summary}</p>
                </div>

                {/* Interactive Publication Knowledge Graph Plate */}
                <InteractiveFigurePlate example={example} />

                {/* Download & Reproducibility Action Toolbar */}
                <div className="mt-5 px-6 py-3 bg-slate-50 border-y border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadExampleSvg(example)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      Download SVG (Vector)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePngDownload(example)}
                      disabled={isRenderingPng}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-60 rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FileImage className="w-3.5 h-3.5" />
                      {isRenderingPng ? 'Rendering 300 DPI…' : 'Download PNG (300 DPI)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadExampleJson(example)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      Download JSON
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCypher(example.id)}
                    aria-expanded={isCypherOpen}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5 text-teal-700" />
                    Cypher &amp; MCP Provenance
                    {isCypherOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Collapsible Reproducible Query Provenance */}
                {isCypherOpen && (
                  <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                          mcp-plantlab Read-Only Tool Invocation
                        </span>
                        <code className="font-mono text-xs text-teal-700 break-all">
                          {example.mcpTool}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCypher(example)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-teal-700" />
                            Copied Cypher
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy Cypher
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="p-3.5 rounded bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto">
                      <code>{example.cypher}</code>
                    </pre>
                  </div>
                )}

                {/* Manuscript Figure Caption & Key Takeaways */}
                <div className="px-6 py-5 space-y-4">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Publication Figure Caption
                    </p>
                    <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                      {example.figureCaption}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
                      Key Scientific Takeaways
                    </p>
                    <ol className="space-y-2">
                      {example.takeaways.map((takeaway, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                          <span className="font-mono text-[11px] font-semibold text-teal-700 pt-0.5 tabular-nums shrink-0">
                            0{idx + 1}
                          </span>
                          <span>{takeaway}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
