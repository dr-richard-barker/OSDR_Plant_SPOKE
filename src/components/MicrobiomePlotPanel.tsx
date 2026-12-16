import { useMemo, useState } from 'react';
import { Download, ExternalLink, Maximize2, Minimize2 } from 'lucide-react';
import {
  MICROBIOME_STUDY_DATASETS,
  buildMicrobiomeTsv,
  type AmpliconMarker,
  type MicrobiomeSamplePoint,
} from '../data/microbiomeData';
import { downloadSingleTextFile } from '../utils/exportRepoZip';

interface MicrobiomePlotPanelProps {
  selectedStudyId: string;
  onSelectStudyId: (studyId: string) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

function meanAndSd(values: number[]): { mean: number; sd: number } {
  if (values.length === 0) return { mean: 0, sd: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / Math.max(1, values.length - 1);
  return { mean, sd: Math.sqrt(variance) };
}

export function MicrobiomePlotPanel({
  selectedStudyId,
  onSelectStudyId,
  isExpanded,
  onToggleExpand,
}: MicrobiomePlotPanelProps) {
  const [marker, setMarker] = useState<AmpliconMarker>('16S');
  const [alphaMetric, setAlphaMetric] = useState<'shannon' | 'observedAsvs'>('shannon');
  const [hoveredSegment, setHoveredSegment] = useState<{
    sampleId: string;
    condition: 'FLT' | 'GC';
    taxon: string;
    pct: number;
    estReads: number;
  } | null>(null);
  const [hoveredSample, setHoveredSample] = useState<MicrobiomeSamplePoint | null>(null);

  const dataset = useMemo(
    () =>
      MICROBIOME_STUDY_DATASETS.find((d) => d.studyId === selectedStudyId) ??
      MICROBIOME_STUDY_DATASETS[0],
    [selectedStudyId]
  );

  const profile = dataset.profiles[marker];

  const fltSamples = useMemo(
    () => profile.samples.filter((s) => s.condition === 'FLT'),
    [profile.samples]
  );
  const gcSamples = useMemo(
    () => profile.samples.filter((s) => s.condition === 'GC'),
    [profile.samples]
  );

  const alphaStats = useMemo(() => {
    const fltVals = fltSamples.map((s) => s[alphaMetric]);
    const gcVals = gcSamples.map((s) => s[alphaMetric]);
    const flt = meanAndSd(fltVals);
    const gc = meanAndSd(gcVals);
    const allVals = [...fltVals, ...gcVals];
    const minVal = Math.min(...allVals);
    const maxVal = Math.max(...allVals);
    const pad = Math.max((maxVal - minVal) * 0.25, alphaMetric === 'shannon' ? 0.2 : 12);
    return {
      flt,
      gc,
      yMin: Math.max(0, minVal - pad),
      yMax: maxVal + pad,
      pValue: alphaMetric === 'shannon' ? profile.shannonPValue : profile.asvPValue,
    };
  }, [fltSamples, gcSamples, alphaMetric, profile.shannonPValue, profile.asvPValue]);

  const pcoaCentroids = useMemo(() => {
    const fltPc1 = meanAndSd(fltSamples.map((s) => s.pc1)).mean;
    const fltPc2 = meanAndSd(fltSamples.map((s) => s.pc2)).mean;
    const gcPc1 = meanAndSd(gcSamples.map((s) => s.pc1)).mean;
    const gcPc2 = meanAndSd(gcSamples.map((s) => s.pc2)).mean;
    return { flt: { pc1: fltPc1, pc2: fltPc2 }, gc: { pc1: gcPc1, pc2: gcPc2 } };
  }, [fltSamples, gcSamples]);

  const enrichedTaxa = useMemo(
    () =>
      profile.differentialTaxa
        .filter((t) => t.direction === 'ENRICHED_FLT')
        .sort((a, b) => b.log2fc - a.log2fc),
    [profile.differentialTaxa]
  );
  const depletedTaxa = useMemo(
    () =>
      profile.differentialTaxa
        .filter((t) => t.direction === 'DEPLETED_FLT')
        .sort((a, b) => a.log2fc - b.log2fc),
    [profile.differentialTaxa]
  );
  const maxAbsFc = useMemo(
    () => Math.max(1.5, ...profile.differentialTaxa.map((t) => Math.abs(t.log2fc))),
    [profile.differentialTaxa]
  );

  const handleExportTsv = () => {
    const tsv = buildMicrobiomeTsv(dataset, marker);
    downloadSingleTextFile(`${dataset.studyId}_${marker}_processed_microbiome.tsv`, tsv);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white">
      {/* Control Strip */}
      <div className="px-4 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <select
            aria-label="Select microbiome study"
            value={dataset.studyId}
            onChange={(e) => {
              onSelectStudyId(e.target.value);
              setHoveredSegment(null);
              setHoveredSample(null);
            }}
            className="h-7 px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            {MICROBIOME_STUDY_DATASETS.map((ds) => (
              <option key={ds.studyId} value={ds.studyId}>
                {ds.studyId} · {ds.hostOrganism} ({ds.niche.split(' ')[0]})
              </option>
            ))}
          </select>

          <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded">
            {(['16S', 'ITS'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMarker(m);
                  setHoveredSegment(null);
                  setHoveredSample(null);
                }}
                className={`px-2 py-0.5 text-[11px] font-mono font-medium rounded transition-colors cursor-pointer ${
                  marker === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m === '16S' ? '16S rRNA (Bacteria)' : 'ITS2 (Fungi)'}
              </button>
            ))}
          </div>

          <span className="text-[11px] font-mono text-slate-500 hidden lg:inline truncate">
            host={dataset.hostOrganism} ({dataset.hostTaxonomy}) · {dataset.hardware} · {profile.pipeline}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={dataset.osdrUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-7 px-2 text-[11px] font-medium text-teal-800 hover:bg-teal-50 border border-slate-200 bg-white rounded inline-flex items-center gap-1"
          >
            {dataset.studyId} Source
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={handleExportTsv}
            className="h-7 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 bg-white rounded inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            Export TSV
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            className="h-7 px-2.5 text-[11px] font-medium text-white bg-teal-700 hover:bg-teal-800 rounded inline-flex items-center gap-1 cursor-pointer"
          >
            {isExpanded ? (
              <>
                <Minimize2 className="w-3 h-3" />
                Dock to Tray
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" />
                Expand Plots
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4-Panel Processed Microbiome Plot Grid */}
      <div
        className={`flex-1 overflow-y-auto p-4 grid gap-4 ${
          isExpanded ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {/* Plot 1: Taxonomic Relative Abundance (100% Stacked Bar Chart) */}
        <div className="border border-slate-200 rounded-md p-3.5 bg-white flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Taxonomic Relative Abundance ({profile.markerLabel})
              </h4>
              <p className="text-[11px] text-slate-500">
                {hoveredSegment
                  ? `${hoveredSegment.sampleId} (${hoveredSegment.condition}) · ${hoveredSegment.taxon}: ${hoveredSegment.pct.toFixed(1)}% (~${hoveredSegment.estReads.toLocaleString()} reads)`
                  : 'Hover any bar segment to inspect genus relative abundance (%)'}
              </p>
            </div>
            <span className="text-[10px] font-mono text-slate-500 tabular-nums shrink-0">
              n={profile.samples.length} replicates
            </span>
          </div>

          <svg
            viewBox="0 0 420 170"
            className="w-full h-44 text-slate-600"
            role="img"
            aria-label="Taxonomic relative abundance stacked bar chart"
          >
            {/* Y-axis gridlines */}
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = 138 - (pct / 100) * 122;
              return (
                <g key={pct}>
                  <line
                    x1={38}
                    y1={y}
                    x2={408}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.14}
                    strokeDasharray={pct === 0 ? undefined : '2 2'}
                  />
                  <text
                    x={33}
                    y={y + 3}
                    textAnchor="end"
                    fontSize={9}
                    fill="currentColor"
                    className="font-mono tabular-nums"
                  >
                    {pct}%
                  </text>
                </g>
              );
            })}

            {/* FLT vs GC separator */}
            <line
              x1={222}
              y1={12}
              x2={222}
              y2={142}
              stroke="currentColor"
              strokeOpacity={0.28}
              strokeDasharray="3 3"
            />
            <text x={130} y={10} textAnchor="middle" fontSize={9} fill="#0f766e" fontWeight={600}>
              SPACEFLIGHT (FLT)
            </text>
            <text x={315} y={10} textAnchor="middle" fontSize={9} fill="currentColor" fontWeight={600}>
              GROUND CONTROL (GC)
            </text>

            {/* Stacked Bars */}
            {profile.samples.map((sample, idx) => {
              const barW = 38;
              const x = idx < 3 ? 52 + idx * 54 : 238 + (idx - 3) * 54;
              let cumulativePct = 0;
              return (
                <g key={sample.sampleId}>
                  {profile.taxaOrder.map((taxon) => {
                    const pct = sample.abundances[taxon] ?? 0;
                    const h = (pct / 100) * 122;
                    const y = 138 - ((cumulativePct + pct) / 100) * 122;
                    cumulativePct += pct;
                    const isHovered =
                      hoveredSegment?.sampleId === sample.sampleId &&
                      hoveredSegment?.taxon === taxon;
                    return (
                      <rect
                        key={taxon}
                        x={x}
                        y={y}
                        width={barW}
                        height={Math.max(0.5, h)}
                        fill={profile.taxaColors[taxon] ?? '#94a3b8'}
                        opacity={hoveredSegment && !isHovered ? 0.72 : 0.96}
                        stroke={isHovered ? '#0f172a' : 'none'}
                        strokeWidth={isHovered ? 1.2 : 0}
                        className="cursor-pointer transition-opacity"
                        onMouseEnter={() =>
                          setHoveredSegment({
                            sampleId: sample.sampleId,
                            condition: sample.condition,
                            taxon,
                            pct,
                            estReads: Math.round((pct / 100) * sample.readDepth),
                          })
                        }
                        onMouseLeave={() => setHoveredSegment(null)}
                      />
                    );
                  })}
                  <text
                    x={x + barW / 2}
                    y={153}
                    textAnchor="middle"
                    fontSize={9}
                    fill="currentColor"
                    className="font-mono"
                  >
                    {sample.sampleId}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-2 pt-2 border-t border-slate-200 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600">
            {profile.taxaOrder.map((taxon) => (
              <span key={taxon} className="inline-flex items-center gap-1">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: profile.taxaColors[taxon] ?? '#94a3b8' }}
                />
                <span className="italic">{taxon}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Plot 2: Alpha Diversity (Shannon H' & Observed ASVs) */}
        <div className="border border-slate-200 rounded-md p-3.5 bg-white flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Alpha Diversity (FLT vs GC)
              </h4>
              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                Kruskal-Wallis p = {alphaStats.pValue.toFixed(3)} · FLT mean{' '}
                {alphaStats.flt.mean.toFixed(alphaMetric === 'shannon' ? 2 : 0)} vs GC{' '}
                {alphaStats.gc.mean.toFixed(alphaMetric === 'shannon' ? 2 : 0)}
              </p>
            </div>
            <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded shrink-0">
              <button
                type="button"
                onClick={() => setAlphaMetric('shannon')}
                className={`px-2 py-0.5 text-[10px] font-mono rounded cursor-pointer ${
                  alphaMetric === 'shannon'
                    ? 'bg-white text-slate-900 font-semibold'
                    : 'text-slate-600'
                }`}
              >
                Shannon H&apos;
              </button>
              <button
                type="button"
                onClick={() => setAlphaMetric('observedAsvs')}
                className={`px-2 py-0.5 text-[10px] font-mono rounded cursor-pointer ${
                  alphaMetric === 'observedAsvs'
                    ? 'bg-white text-slate-900 font-semibold'
                    : 'text-slate-600'
                }`}
              >
                ASVs
              </button>
            </div>
          </div>

          <svg
            viewBox="0 0 360 170"
            className="w-full h-44 text-slate-600"
            role="img"
            aria-label="Alpha diversity comparison plot"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const val = alphaStats.yMin + frac * (alphaStats.yMax - alphaStats.yMin);
              const y = 138 - frac * 116;
              return (
                <g key={frac}>
                  <line
                    x1={48}
                    y1={y}
                    x2={340}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.14}
                    strokeDasharray={frac === 0 ? undefined : '2 2'}
                  />
                  <text
                    x={42}
                    y={y + 3}
                    textAnchor="end"
                    fontSize={9}
                    fill="currentColor"
                    className="font-mono tabular-nums"
                  >
                    {alphaMetric === 'shannon' ? val.toFixed(2) : Math.round(val)}
                  </text>
                </g>
              );
            })}

            {(
              [
                { label: 'Spaceflight (FLT)', cx: 132, color: '#0f766e', samples: fltSamples, stat: alphaStats.flt },
                { label: 'Ground Control (GC)', cx: 262, color: '#d97706', samples: gcSamples, stat: alphaStats.gc },
              ] as const
            ).map((group) => {
              const mapY = (v: number) =>
                138 - ((v - alphaStats.yMin) / Math.max(0.0001, alphaStats.yMax - alphaStats.yMin)) * 116;
              const yMean = mapY(group.stat.mean);
              const yTop = mapY(group.stat.mean + group.stat.sd);
              const yBot = mapY(group.stat.mean - group.stat.sd);
              return (
                <g key={group.label}>
                  {/* SD whisker */}
                  <line x1={group.cx} y1={yTop} x2={group.cx} y2={yBot} stroke={group.color} strokeWidth={1.8} />
                  <line x1={group.cx - 10} y1={yTop} x2={group.cx + 10} y2={yTop} stroke={group.color} strokeWidth={1.5} />
                  <line x1={group.cx - 10} y1={yBot} x2={group.cx + 10} y2={yBot} stroke={group.color} strokeWidth={1.5} />
                  {/* Mean bar */}
                  <line x1={group.cx - 24} y1={yMean} x2={group.cx + 24} y2={yMean} stroke={group.color} strokeWidth={3} />
                  {/* Individual replicate dots */}
                  {group.samples.map((s, idx) => {
                    const jitter = (idx - 1) * 14;
                    const cy = mapY(s[alphaMetric]);
                    return (
                      <circle
                        key={s.sampleId}
                        cx={group.cx + jitter}
                        cy={cy}
                        r={5}
                        fill={group.color}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredSample(s)}
                        onMouseLeave={() => setHoveredSample(null)}
                      />
                    );
                  })}
                  <text
                    x={group.cx}
                    y={155}
                    textAnchor="middle"
                    fontSize={10}
                    fill="currentColor"
                    fontWeight={600}
                  >
                    {group.label}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-2 pt-2 border-t border-slate-200 text-[11px] font-mono text-slate-500 tabular-nums">
            {hoveredSample
              ? `${hoveredSample.sampleId} (${hoveredSample.condition}): H'=${hoveredSample.shannon.toFixed(2)} · ASVs=${hoveredSample.observedAsvs} · depth=${hoveredSample.readDepth.toLocaleString()}`
              : 'Hover replicate points to inspect Shannon index, ASV richness, and sequencing depth.'}
          </div>
        </div>

        {/* Plot 3: Beta Diversity Ordination (Bray-Curtis PCoA) */}
        <div className="border border-slate-200 rounded-md p-3.5 bg-white flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Beta Diversity Ordination (Bray-Curtis PCoA)
              </h4>
              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                PERMANOVA R² = {profile.permanovaR2.toFixed(2)} · p = {profile.permanovaP.toFixed(3)}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-700 inline-block" />
                FLT
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-amber-600 inline-block rotate-45 scale-75" />
                GC
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 360 175"
            className="w-full h-44 text-slate-600"
            role="img"
            aria-label="Bray-Curtis PCoA beta diversity scatter plot"
          >
            {/* Plot frame */}
            <rect
              x={44}
              y={12}
              width={296}
              height={128}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.2}
            />
            {/* Origin crosshairs (PC1=0, PC2=0) */}
            <line x1={192} y1={12} x2={192} y2={140} stroke="currentColor" strokeOpacity={0.22} strokeDasharray="3 3" />
            <line x1={44} y1={76} x2={340} y2={76} stroke="currentColor" strokeOpacity={0.22} strokeDasharray="3 3" />

            {/* Centroid ellipses / spiders */}
            {profile.samples.map((s) => {
              const x = 192 + (s.pc1 / 0.55) * 136;
              const y = 76 - (s.pc2 / 0.3) * 56;
              const centroid = s.condition === 'FLT' ? pcoaCentroids.flt : pcoaCentroids.gc;
              const cx = 192 + (centroid.pc1 / 0.55) * 136;
              const cy = 76 - (centroid.pc2 / 0.3) * 56;
              const color = s.condition === 'FLT' ? '#0f766e' : '#d97706';
              const isActive = hoveredSample?.sampleId === s.sampleId;
              return (
                <g key={s.sampleId}>
                  <line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeOpacity={0.35} strokeWidth={1.2} />
                  {s.condition === 'FLT' ? (
                    <circle
                      cx={x}
                      cy={y}
                      r={isActive ? 7 : 5.5}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredSample(s)}
                      onMouseLeave={() => setHoveredSample(null)}
                    />
                  ) : (
                    <polygon
                      points={`${x},${y - (isActive ? 7 : 6)} ${x + (isActive ? 6.5 : 5.5)},${y + (isActive ? 5.5 : 4.5)} ${x - (isActive ? 6.5 : 5.5)},${y + (isActive ? 5.5 : 4.5)}`}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth={1.2}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredSample(s)}
                      onMouseLeave={() => setHoveredSample(null)}
                    />
                  )}
                  <text
                    x={x}
                    y={y - 9}
                    textAnchor="middle"
                    fontSize={8.5}
                    fill="currentColor"
                    className="font-mono"
                  >
                    {s.sampleId}
                  </text>
                </g>
              );
            })}

            {/* Axis Titles */}
            <text x={192} y={160} textAnchor="middle" fontSize={9.5} fill="currentColor" className="font-mono">
              PC1 ({profile.pcoaVariancePct[0].toFixed(1)}% variance)
            </text>
            <text
              x={14}
              y={76}
              textAnchor="middle"
              fontSize={9.5}
              fill="currentColor"
              className="font-mono"
              transform="rotate(-90 14 76)"
            >
              PC2 ({profile.pcoaVariancePct[1].toFixed(1)}%)
            </text>
          </svg>
        </div>

        {/* Plot 4: Differential Abundance (ANCOM-BC2 — Strictly Separated Enriched vs Depleted) */}
        <div className="border border-slate-200 rounded-md p-3.5 bg-white flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h4 className="text-xs font-semibold text-slate-900">
                Differential Abundance (ANCOM-BC2 Log2FC)
              </h4>
              <p className="text-[11px] text-slate-500">
                Enriched in Flight (▲ {enrichedTaxa.length}) vs Depleted in Flight (▼ {depletedTaxa.length}) strictly separated
              </p>
            </div>
            <span className="text-[10px] font-mono text-slate-500 shrink-0">q ≤ 0.05</span>
          </div>

          <div className="space-y-3 flex-1">
            {/* Enriched in Spaceflight */}
            <div>
              <div className="text-[11px] font-semibold text-teal-800 mb-1.5">
                ▲ Enriched in Spaceflight (log2FC &gt; 0)
              </div>
              <div className="space-y-1.5">
                {enrichedTaxa.map((item) => {
                  const pctWidth = Math.max(8, (Math.abs(item.log2fc) / maxAbsFc) * 100);
                  return (
                    <div key={item.taxon} className="grid grid-cols-[135px_1fr_92px] items-center gap-2 text-[11px]">
                      <span className="italic text-slate-800 truncate" title={item.taxon}>
                        {item.taxon}
                      </span>
                      <div className="h-3.5 bg-slate-100 rounded-xs overflow-hidden">
                        <div
                          className="h-full bg-teal-700 rounded-xs"
                          style={{ width: `${pctWidth}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-right tabular-nums text-teal-700">
                        +{item.log2fc.toFixed(2)} (q={item.qValue.toFixed(3)})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Depleted in Spaceflight */}
            <div className="pt-2 border-t border-slate-200">
              <div className="text-[11px] font-semibold text-rose-800 mb-1.5">
                ▼ Depleted in Spaceflight (log2FC &lt; 0)
              </div>
              <div className="space-y-1.5">
                {depletedTaxa.map((item) => {
                  const pctWidth = Math.max(8, (Math.abs(item.log2fc) / maxAbsFc) * 100);
                  return (
                    <div key={item.taxon} className="grid grid-cols-[135px_1fr_92px] items-center gap-2 text-[11px]">
                      <span className="italic text-slate-800 truncate" title={item.taxon}>
                        {item.taxon}
                      </span>
                      <div className="h-3.5 bg-slate-100 rounded-xs overflow-hidden flex justify-end">
                        <div
                          className="h-full bg-rose-700 rounded-xs"
                          style={{ width: `${pctWidth}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-right tabular-nums text-rose-700">
                        {item.log2fc.toFixed(2)} (q={item.qValue.toFixed(3)})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
