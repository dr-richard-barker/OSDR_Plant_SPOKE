import { useEffect, useMemo, useRef, useState } from 'react';
import cytoscape, { type Core } from 'cytoscape';
import {
  BarChart3,
  Check,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  GitBranch,
  Maximize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react';
import {
  GRAPH_EDGES,
  GRAPH_NODES,
  OBO_ONTOLOGY_TERMS,
  traversePoToHierarchy,
  type GraphEdgeData,
  type GraphNodeData,
  type NodeLabel,
} from '../data/plantGraphData';
import {
  MICROBIOME_STUDY_DATASETS,
  getMicrobiomeDatasetForNode,
} from '../data/microbiomeData';
import { buildGraphPreviewJsonString, downloadSingleTextFile } from '../utils/exportRepoZip';
import { getNodeSourceLinks } from '../utils/nodeSourceLinks';
import { MicrobiomePlotPanel } from './MicrobiomePlotPanel';

const NODE_COLORS: Record<NodeLabel, string> = {
  Study: '#0f766e',
  Mission: '#334155',
  Assay: '#0369a1',
  Gene: '#0d9488',
  MGene: '#0284c7',
  Orthogroup: '#4338ca',
  Anatomy: '#15803d',
  Condition: '#b45309',
  Trait: '#047857',
  Stress: '#be123c',
  MethylationRegion: '#7c3aed',
};

const NODE_SHAPES: Record<NodeLabel, string> = {
  Study: 'round-rectangle',
  Mission: 'hexagon',
  Assay: 'rectangle',
  Gene: 'ellipse',
  MGene: 'ellipse',
  Orthogroup: 'diamond',
  Anatomy: 'round-triangle',
  Condition: 'round-pentagon',
  Trait: 'tag',
  Stress: 'vee',
  MethylationRegion: 'barrel',
};

const ROOT_CURIE_OPTIONS = [
  { curie: '', label: 'All ontology hierarchies' },
  { curie: 'PO:0025025', label: 'PO:0025025 · root system' },
  { curie: 'PO:0020123', label: 'PO:0020123 · root cap' },
  { curie: 'PO:0000025', label: 'PO:0000025 · root tip' },
  { curie: 'PO:0009006', label: 'PO:0009006 · shoot system' },
  { curie: 'PO:0000003', label: 'PO:0000003 · whole plant' },
  { curie: 'PECO:0007191', label: 'PECO:0007191 · gravity exposure' },
  { curie: 'TO:0000387', label: 'TO:0000387 · plant morphology' },
  { curie: 'TO:0000227', label: 'TO:0000227 · root length' },
];

const SPECIES_FILTER_OPTIONS = [
  { taxId: 0, label: 'All 11 Whitelisted Taxa' },
  { taxId: 3702, label: 'Arabidopsis thaliana (3702)' },
  { taxId: 15368, label: 'Brachypodium distachyon (15368)' },
  { taxId: 4530, label: 'Oryza sativa (4530)' },
  { taxId: 4236, label: 'Lactuca sativa (4236)' },
  { taxId: 3711, label: 'Brassica rapa (3711)' },
  { taxId: 3726, label: 'Raphanus sativus (3726)' },
];

type LayoutMode = 'cose' | 'breadthfirst' | 'concentric';

export function KnowledgeGraphExplorer({ theme = 'light' }: { theme?: 'light' | 'dark' }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);

  const [selectedTaxId, setSelectedTaxId] = useState<number>(0);
  const [rootCurie, setRootCurie] = useState<string>('PO:0025025');
  const [maxHops, setMaxHops] = useState<number>(4);
  const [traversalDirection, setTraversalDirection] = useState<'descendants' | 'ancestors' | 'both'>(
    'descendants'
  );
  const [includePartOf, setIncludePartOf] = useState<boolean>(true);
  const [dimNonPath, setDimNonPath] = useState<boolean>(true);
  const [highlightRollupStudies, setHighlightRollupStudies] = useState<boolean>(true);
  const [isSteppingHops, setIsSteppingHops] = useState<boolean>(false);
  const [activeBranchCurie, setActiveBranchCurie] = useState<string | null>(null);
  const [showUpDe, setShowUpDe] = useState<boolean>(true);
  const [showDownDe, setShowDownDe] = useState<boolean>(true);
  const [maxAdjP, setMaxAdjP] = useState<number>(0.1);

  const [dmrContexts, setDmrContexts] = useState<Record<'CG' | 'CHG' | 'CHH', boolean>>({
    CG: true,
    CHG: true,
    CHH: true,
  });
  const [showHyperDm, setShowHyperDm] = useState<boolean>(true);
  const [showHypoDm, setShowHypoDm] = useState<boolean>(true);
  const [promoterOnly, setPromoterOnly] = useState<boolean>(false);
  const [teOnly, setTeOnly] = useState<boolean>(false);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>('cose');
  const [selectedElement, setSelectedElement] = useState<
    { kind: 'node'; data: GraphNodeData } | { kind: 'edge'; data: GraphEdgeData } | null
  >(null);
  const [hoveredNode, setHoveredNode] = useState<{
    node: GraphNodeData;
    x: number;
    y: number;
  } | null>(null);
  const [contextWindow, setContextWindow] = useState<{
    node: GraphNodeData;
    x: number;
    y: number;
  } | null>(null);
  const [isRightBarExpanded, setIsRightBarExpanded] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTrayTab, setActiveTrayTab] = useState<'de' | 'dm' | 'microbiome'>('de');
  const [activeMicrobiomeStudyId, setActiveMicrobiomeStudyId] = useState<string>('OSD-313');
  const [isMicrobiomeExpanded, setIsMicrobiomeExpanded] = useState<boolean>(false);

  const openMicrobiomePlots = (studyId: string, expand = true) => {
    setActiveMicrobiomeStudyId(studyId);
    setActiveTrayTab('microbiome');
    setIsMicrobiomeExpanded(expand);
    setContextWindow(null);
  };

  useEffect(() => {
    const onKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === 'Escape') {
        setContextWindow(null);
        setIsMicrobiomeExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isSteppingHops || !rootCurie) return;
    const timer = window.setInterval(() => {
      setMaxHops((prev) => {
        if (prev >= 6) {
          setIsSteppingHops(false);
          return 6;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isSteppingHops, rootCurie]);

  const oboTraversal = useMemo(() => {
    if (!rootCurie) return [];
    const baseOpts = {
      maxHops,
      ontologies: ['PO', 'TO', 'PECO', 'PSO'] as Array<'PO' | 'TO' | 'PECO' | 'PSO'>,
      includePartOf,
    };

    if (traversalDirection !== 'both') {
      return traversePoToHierarchy(rootCurie, {
        ...baseOpts,
        direction: traversalDirection,
      }).terms.map((t) => ({
        ...t,
        branchSide: (t.min_hops === 0 ? 'root' : traversalDirection) as
          | 'root'
          | 'descendants'
          | 'ancestors',
      }));
    }

    const descTerms = traversePoToHierarchy(rootCurie, {
      ...baseOpts,
      direction: 'descendants',
    }).terms;
    const ancTerms = traversePoToHierarchy(rootCurie, {
      ...baseOpts,
      direction: 'ancestors',
    }).terms;

    const merged = new Map<
      string,
      (typeof descTerms)[number] & { branchSide: 'root' | 'descendants' | 'ancestors' }
    >();
    for (const t of descTerms) {
      merged.set(t.curie, {
        ...t,
        branchSide: t.min_hops === 0 ? 'root' : 'descendants',
      });
    }
    for (const t of ancTerms) {
      if (!merged.has(t.curie)) {
        merged.set(t.curie, {
          ...t,
          branchSide: t.min_hops === 0 ? 'root' : 'ancestors',
        });
      }
    }
    return Array.from(merged.values()).sort(
      (a, b) => a.min_hops - b.min_hops || a.curie.localeCompare(b.curie)
    );
  }, [rootCurie, maxHops, traversalDirection, includePartOf]);

  const pathHighlightState = useMemo(() => {
    const nodeHopMap = new Map<string, number>();
    const nodeSideMap = new Map<string, 'root' | 'descendants' | 'ancestors'>();
    const descEdgePairs = new Set<string>();
    const ancEdgePairs = new Set<string>();
    const branchNodeIds = new Set<string>();
    const branchEdgePairs = new Set<string>();

    for (const term of oboTraversal) {
      nodeHopMap.set(`obo:${term.curie}`, term.min_hops);
      nodeSideMap.set(`obo:${term.curie}`, term.branchSide);
      const targetSet = term.branchSide === 'ancestors' ? ancEdgePairs : descEdgePairs;
      for (let i = 0; i < term.node_path.length - 1; i += 1) {
        const src = `obo:${term.node_path[i]}`;
        const dst = `obo:${term.node_path[i + 1]}`;
        targetSet.add(`${src}->${dst}`);
      }
    }

    const activeBranchTerm = activeBranchCurie
      ? oboTraversal.find((t) => t.curie === activeBranchCurie)
      : undefined;
    if (activeBranchTerm) {
      for (const curie of activeBranchTerm.node_path) {
        branchNodeIds.add(`obo:${curie}`);
      }
      for (let i = 0; i < activeBranchTerm.node_path.length - 1; i += 1) {
        const src = `obo:${activeBranchTerm.node_path[i]}`;
        const dst = `obo:${activeBranchTerm.node_path[i + 1]}`;
        branchEdgePairs.add(`${src}->${dst}`);
      }
    }

    const highlightedEdgeIds = new Set<string>();
    const ancestorEdgeIds = new Set<string>();
    const branchEdgeIds = new Set<string>();
    const rollupStudyNodeIds = new Set<string>();
    const rollupEdgeIds = new Set<string>();

    for (const edge of GRAPH_EDGES) {
      if (edge.type === 'IS_A' || edge.type === 'PART_OF') {
        if (!includePartOf && edge.type === 'PART_OF') continue;
        const forward = `${edge.source}->${edge.target}`;
        const reverse = `${edge.target}->${edge.source}`;
        const inDesc = descEdgePairs.has(forward) || descEdgePairs.has(reverse);
        const inAnc = ancEdgePairs.has(forward) || ancEdgePairs.has(reverse);
        if (inDesc || inAnc) {
          highlightedEdgeIds.add(edge.id);
          if (inAnc && !inDesc && traversalDirection === 'both') {
            ancestorEdgeIds.add(edge.id);
          }
        }
        if (branchEdgePairs.has(forward) || branchEdgePairs.has(reverse)) {
          branchEdgeIds.add(edge.id);
        }
      } else if (
        edge.type === 'STUDIED_ANATOMY' ||
        edge.type === 'HAS_CONDITION' ||
        edge.type === 'MEASURED_TRAIT' ||
        edge.type === 'EXPOSED_TO_STRESS'
      ) {
        if (nodeHopMap.has(edge.target)) {
          rollupStudyNodeIds.add(edge.source);
          rollupEdgeIds.add(edge.id);
        }
      }
    }

    return {
      rootNodeId: rootCurie ? `obo:${rootCurie}` : '',
      nodeHopMap,
      nodeSideMap,
      highlightedEdgeIds,
      ancestorEdgeIds,
      branchNodeIds,
      branchEdgeIds,
      rollupStudyNodeIds,
      rollupEdgeIds,
      activeBranchTerm,
    };
  }, [oboTraversal, rootCurie, activeBranchCurie, includePartOf, traversalDirection]);

  const filteredGraph = useMemo(() => {
    const nodeById = new Map(GRAPH_NODES.map((n) => [n.id, n]));

    // Filter edges according to DE/DM direction, adj_p_value, DMR context & genomic feature
    const validEdges = GRAPH_EDGES.filter((edge) => {
      if (edge.type === 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG') {
        if (edge.adj_p_value !== undefined && edge.adj_p_value > maxAdjP) return false;
        if (edge.de_direction === 'UP' && !showUpDe) return false;
        if (edge.de_direction === 'DOWN' && !showDownDe) return false;
      }
      if (edge.type === 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR') {
        if (edge.context && !dmrContexts[edge.context]) return false;
        if (edge.dm_direction === 'HYPER' && !showHyperDm) return false;
        if (edge.dm_direction === 'HYPO' && !showHypoDm) return false;
        const targetNode = nodeById.get(edge.target);
        if (targetNode) {
          if (promoterOnly && !targetNode.in_promoter) return false;
          if (teOnly && !targetNode.in_te) return false;
        }
      }
      if (edge.type === 'MAPS_TO_GENE') {
        const srcNode = nodeById.get(edge.source);
        if (srcNode?.label === 'MethylationRegion') {
          if (srcNode.context && !dmrContexts[srcNode.context]) return false;
          if (promoterOnly && !srcNode.in_promoter) return false;
          if (teOnly && !srcNode.in_te) return false;
        }
      }
      return true;
    });

    // Species filter
    let keptNodeIds = new Set<string>();
    if (selectedTaxId === 0) {
      GRAPH_NODES.forEach((n) => {
        if (n.label === 'MethylationRegion') {
          if (n.context && !dmrContexts[n.context]) return;
          if (promoterOnly && !n.in_promoter) return;
          if (teOnly && !n.in_te) return;
        }
        keptNodeIds.add(n.id);
      });
    } else {
      const seedIds = new Set<string>();
      GRAPH_NODES.forEach((n) => {
        if (n.taxId === selectedTaxId) {
          if (n.label === 'MethylationRegion') {
            if (n.context && !dmrContexts[n.context]) return;
            if (promoterOnly && !n.in_promoter) return;
            if (teOnly && !n.in_te) return;
          }
          seedIds.add(n.id);
        }
      });
      // Expand 2 hops to include linked Missions, Orthogroups, TAIR Gene hubs, and OBO hierarchy
      keptNodeIds = new Set(seedIds);
      for (let step = 0; step < 2; step += 1) {
        for (const e of validEdges) {
          if (keptNodeIds.has(e.source) || keptNodeIds.has(e.target)) {
            const sNode = nodeById.get(e.source);
            const tNode = nodeById.get(e.target);
            if (sNode?.label === 'MethylationRegion') {
              if (sNode.context && !dmrContexts[sNode.context]) continue;
              if (promoterOnly && !sNode.in_promoter) continue;
              if (teOnly && !sNode.in_te) continue;
            }
            if (tNode?.label === 'MethylationRegion') {
              if (tNode.context && !dmrContexts[tNode.context]) continue;
              if (promoterOnly && !tNode.in_promoter) continue;
              if (teOnly && !tNode.in_te) continue;
            }
            keptNodeIds.add(e.source);
            keptNodeIds.add(e.target);
          }
        }
      }
    }

    const edges = validEdges.filter((e) => keptNodeIds.has(e.source) && keptNodeIds.has(e.target));
    const connectedIds = new Set<string>();
    edges.forEach((e) => {
      connectedIds.add(e.source);
      connectedIds.add(e.target);
    });
    const nodes = GRAPH_NODES.filter((n) => keptNodeIds.has(n.id) && connectedIds.has(n.id));

    return { nodes, edges };
  }, [
    selectedTaxId,
    showUpDe,
    showDownDe,
    maxAdjP,
    dmrContexts,
    showHyperDm,
    showHypoDm,
    promoterOnly,
    teOnly,
  ]);

  const directionalEvidence = useMemo(() => {
    const nodeById = new Map(GRAPH_NODES.map((n) => [n.id, n]));
    const deEdges = filteredGraph.edges.filter(
      (e) => e.type === 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG'
    );
    const dmEdges = filteredGraph.edges.filter(
      (e) => e.type === 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR'
    );

    const upregulated = deEdges
      .filter((e) => e.de_direction === 'UP')
      .map((e) => ({
        edge: e,
        assay: nodeById.get(e.source)?.displayName ?? e.source,
        gene: nodeById.get(e.target)?.displayName ?? e.target,
        species: nodeById.get(e.target)?.speciesName ?? 'Arabidopsis thaliana',
      }));
    const downregulated = deEdges
      .filter((e) => e.de_direction === 'DOWN')
      .map((e) => ({
        edge: e,
        assay: nodeById.get(e.source)?.displayName ?? e.source,
        gene: nodeById.get(e.target)?.displayName ?? e.target,
        species: nodeById.get(e.target)?.speciesName ?? 'Arabidopsis thaliana',
      }));
    const hypermethylated = dmEdges
      .filter((e) => e.dm_direction === 'HYPER')
      .map((e) => ({
        edge: e,
        assay: nodeById.get(e.source)?.displayName ?? e.source,
        dmr: nodeById.get(e.target),
      }));
    const hypomethylated = dmEdges
      .filter((e) => e.dm_direction === 'HYPO')
      .map((e) => ({
        edge: e,
        assay: nodeById.get(e.source)?.displayName ?? e.source,
        dmr: nodeById.get(e.target),
      }));

    return { upregulated, downregulated, hypermethylated, hypomethylated };
  }, [filteredGraph.edges]);

  useEffect(() => {
    if (!containerRef.current) return;

    const elements = [
      ...filteredGraph.nodes.map((n) => ({
        data: {
          ...n,
          renderLabel: n.displayName,
          color: NODE_COLORS[n.label],
          shape: NODE_SHAPES[n.label],
        },
      })),
      ...filteredGraph.edges.map((e) => ({
        data: {
          ...e,
          edgeColor:
            e.type === 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG'
              ? e.de_direction === 'UP'
                ? '#0f766e'
                : '#b91c1c'
              : e.type === 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR'
                ? e.dm_direction === 'HYPER'
                  ? '#7c3aed'
                  : '#0369a1'
                : e.type === 'IS_A' || e.type === 'PART_OF'
                  ? '#15803d'
                  : '#94a3b8',
          shortLabel:
            e.type === 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG'
              ? `${e.de_direction} (${e.log2fc?.toFixed(2)})`
              : e.type === 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR'
                ? `${e.dm_direction} ${e.context}`
                : e.type === 'IN_ORTHOGROUP_PGiOG'
                  ? 'IN_ORTHOGROUP'
                  : e.type === 'ORTHOLOG_OF_MGtG'
                    ? 'ORTHOLOG'
                    : e.type,
        },
      })),
    ];

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      minZoom: 0.25,
      maxZoom: 3,
      wheelSensitivity: 0.25,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(renderLabel)',
            'font-family': 'IBM Plex Sans, sans-serif',
            'font-size': 10,
            'font-weight': 500,
            color: '#0f172a',
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.88,
            'text-background-padding': '2px',
            'background-color': 'data(color)',
            shape: 'data(shape)' as never,
            width: 26,
            height: 26,
            'border-width': 1.5,
            'border-color': '#ffffff',
            'transition-property': 'opacity, width, height, border-color, border-width',
            'transition-duration': 160,
          },
        },
        {
          selector: 'edge',
          style: {
            label: 'data(shortLabel)',
            'font-family': 'IBM Plex Mono, monospace',
            'font-size': 8,
            color: '#475569',
            'text-rotation': 'autorotate',
            'text-background-color': '#f8fafc',
            'text-background-opacity': 0.9,
            'text-background-padding': '1px',
            'curve-style': 'bezier',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.8,
            width: 1.5,
            'line-color': 'data(edgeColor)',
            'target-arrow-color': 'data(edgeColor)',
            'transition-property': 'opacity, width, line-color',
            'transition-duration': 160,
          },
        },
        {
          selector: 'edge[type = "IS_A"], edge[type = "PART_OF"]',
          style: {
            'line-style': 'dashed',
            width: 2,
          },
        },
        // Visual path highlighting classes for recursive -[:IS_A|PART_OF*0..6]-> traversals
        {
          selector: '.dimmed',
          style: {
            opacity: 0.16,
          },
        },
        {
          selector: 'node.obo-traversed',
          style: {
            opacity: 1,
            width: 31,
            height: 31,
            'border-width': 3,
            'border-color': '#0f766e',
            'underlay-color': '#14b8a6',
            'underlay-padding': 4,
            'underlay-opacity': 0.16,
            'font-weight': 700,
            color: '#0f172a',
            'z-index': 25,
          },
        },
        {
          selector: 'node.obo-hop-1',
          style: {
            width: 35,
            height: 35,
            'border-width': 3.5,
            'underlay-opacity': 0.22,
          },
        },
        {
          selector: 'node.obo-hop-deep',
          style: {
            width: 28,
            height: 28,
            'border-width': 2.5,
            'underlay-opacity': 0.12,
          },
        },
        {
          selector: 'node.obo-ancestor-node',
          style: {
            'border-color': '#4338ca',
            'underlay-color': '#6366f1',
          },
        },
        {
          selector: 'node.obo-root',
          style: {
            opacity: 1,
            width: 40,
            height: 40,
            'border-width': 4,
            'border-color': '#0f172a',
            'underlay-color': '#0f766e',
            'underlay-padding': 8,
            'underlay-opacity': 0.28,
            'font-size': 11,
            'font-weight': 700,
            'z-index': 35,
          },
        },
        {
          selector: 'edge.obo-path-edge',
          style: {
            opacity: 1,
            width: 3.5,
            'line-color': '#0f766e',
            'target-arrow-color': '#0f766e',
            'arrow-scale': 1.2,
            'font-size': 9,
            'font-weight': 600,
            color: '#0f766e',
            'underlay-color': '#14b8a6',
            'underlay-padding': 3,
            'underlay-opacity': 0.16,
            'z-index': 20,
          },
        },
        {
          selector: 'edge.obo-ancestor-edge',
          style: {
            'line-color': '#4338ca',
            'target-arrow-color': '#4338ca',
            color: '#4338ca',
            'underlay-color': '#6366f1',
          },
        },
        {
          selector: 'edge.obo-path-edge[type = "IS_A"]',
          style: {
            'line-style': 'solid',
          },
        },
        {
          selector: 'edge.obo-path-edge[type = "PART_OF"]',
          style: {
            'line-style': 'dashed',
            'line-dash-pattern': [6, 3],
          },
        },
        {
          selector: 'node.obo-rollup-study',
          style: {
            opacity: 0.96,
            width: 30,
            height: 30,
            'border-width': 2.5,
            'border-color': '#0f766e',
            'underlay-color': '#0f766e',
            'underlay-padding': 3,
            'underlay-opacity': 0.12,
            'z-index': 18,
          },
        },
        {
          selector: 'edge.obo-rollup-edge',
          style: {
            opacity: 0.85,
            width: 2.2,
            'line-color': '#0d9488',
            'target-arrow-color': '#0d9488',
            'line-style': 'dotted',
            'z-index': 16,
          },
        },
        {
          selector: 'node.obo-branch-node',
          style: {
            opacity: 1,
            'border-color': '#d97706',
            'border-width': 4,
            'underlay-color': '#f59e0b',
            'underlay-padding': 7,
            'underlay-opacity': 0.28,
            'z-index': 40,
          },
        },
        {
          selector: 'edge.obo-branch-edge',
          style: {
            opacity: 1,
            width: 4.5,
            'line-color': '#d97706',
            'target-arrow-color': '#d97706',
            'arrow-scale': 1.35,
            color: '#b45309',
            'underlay-color': '#f59e0b',
            'underlay-padding': 4,
            'underlay-opacity': 0.22,
            'z-index': 38,
          },
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 3.5,
            'border-color': '#0f766e',
          },
        },
      ],
      layout:
        layoutMode === 'cose'
          ? {
              name: 'cose',
              animate: false,
              nodeRepulsion: () => 9000,
              idealEdgeLength: () => 95,
              padding: 36,
            }
          : layoutMode === 'breadthfirst'
            ? {
                name: 'breadthfirst',
                directed: true,
                spacingFactor: 1.25,
                padding: 36,
                animate: false,
              }
            : {
                name: 'concentric',
                minNodeSpacing: 40,
                padding: 36,
                animate: false,
              },
    });

    cy.on('mouseover', 'node', (evt) => {
      const nodeId = evt.target.id();
      const found = GRAPH_NODES.find((n) => n.id === nodeId);
      if (found) {
        const pos = evt.target.renderedPosition();
        setHoveredNode({ node: found, x: pos.x, y: pos.y });
      }
    });

    cy.on('mouseout', 'node', () => {
      setHoveredNode(null);
    });

    cy.on('cxttap', 'node', (evt) => {
      evt.originalEvent?.preventDefault?.();
      const nodeId = evt.target.id();
      const found = GRAPH_NODES.find((n) => n.id === nodeId);
      if (found) {
        const pos = evt.target.renderedPosition();
        setHoveredNode(null);
        setContextWindow({ node: found, x: pos.x, y: pos.y });
      }
    });

    cy.on('pan zoom', () => {
      setHoveredNode(null);
    });

    cy.on('tap', 'node', (evt) => {
      setContextWindow(null);
      const nodeId = evt.target.id();
      const found = GRAPH_NODES.find((n) => n.id === nodeId);
      if (found) setSelectedElement({ kind: 'node', data: found });
    });

    cy.on('tap', 'edge', (evt) => {
      setContextWindow(null);
      const edgeId = evt.target.id();
      const found = GRAPH_EDGES.find((e) => e.id === edgeId);
      if (found) setSelectedElement({ kind: 'edge', data: found });
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        setContextWindow(null);
        setSelectedElement(null);
      }
    });

    cyRef.current = cy;
    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [filteredGraph, layoutMode]);

  // Reactive Cytoscape canvas theme synchronization (no layout recalculation)
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const isDark = theme === 'dark';
    const styleApi = cy.style() as unknown as {
      selector: (s: string) => { style: (p: Record<string, unknown>) => unknown };
      update: () => void;
    };
    styleApi.selector('node').style({
      color: isDark ? '#f1f5f9' : '#0f172a',
      'text-background-color': isDark ? '#0f172a' : '#ffffff',
      'border-color': isDark ? '#0f172a' : '#ffffff',
    });
    styleApi.selector('edge').style({
      color: isDark ? '#94a3b8' : '#475569',
      'text-background-color': isDark ? '#0b1120' : '#f8fafc',
    });
    styleApi.selector('node.obo-traversed').style({
      color: isDark ? '#f8fafc' : '#0f172a',
      'border-color': isDark ? '#2dd4bf' : '#0f766e',
    });
    styleApi.selector('node.obo-root').style({
      color: isDark ? '#ffffff' : '#0f172a',
      'border-color': isDark ? '#f8fafc' : '#0f172a',
    });
    styleApi.selector('edge.obo-path-edge').style({
      'line-color': isDark ? '#14b8a6' : '#0f766e',
      'target-arrow-color': isDark ? '#14b8a6' : '#0f766e',
      color: isDark ? '#2dd4bf' : '#0f766e',
    });
    styleApi.selector('edge.obo-ancestor-edge').style({
      'line-color': isDark ? '#818cf8' : '#4338ca',
      'target-arrow-color': isDark ? '#818cf8' : '#4338ca',
      color: isDark ? '#a5b4fc' : '#4338ca',
    });
    styleApi.selector('edge.obo-branch-edge').style({
      'line-color': isDark ? '#f59e0b' : '#d97706',
      'target-arrow-color': isDark ? '#f59e0b' : '#d97706',
      color: isDark ? '#fbbf24' : '#b45309',
    });
    styleApi.update();
  }, [theme, filteredGraph, layoutMode]);

  // Reactive visual path highlighting pass (no layout recalculation or flicker)
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.batch(() => {
      cy.elements().removeClass(
        'dimmed obo-root obo-traversed obo-hop-1 obo-hop-deep obo-ancestor-node obo-path-edge obo-ancestor-edge obo-rollup-study obo-rollup-edge obo-branch-node obo-branch-edge'
      );

      cy.nodes().forEach((ele) => {
        const baseName = String(ele.data('displayName') ?? '');
        const hop = pathHighlightState.nodeHopMap.get(ele.id());
        if (hop !== undefined) {
          ele.data('renderLabel', `${baseName} [h=${hop}]`);
        } else {
          ele.data('renderLabel', baseName);
        }
      });

      if (!pathHighlightState.rootNodeId || pathHighlightState.nodeHopMap.size === 0) {
        return;
      }

      if (dimNonPath) {
        cy.elements().addClass('dimmed');
      }

      pathHighlightState.nodeHopMap.forEach((hop, nodeId) => {
        const node = cy.getElementById(nodeId);
        if (node.nonempty()) {
          node.removeClass('dimmed');
          if (hop === 0) {
            node.addClass('obo-root');
          } else {
            node.addClass('obo-traversed');
            if (hop === 1) node.addClass('obo-hop-1');
            else if (hop >= 3) node.addClass('obo-hop-deep');
            if (
              traversalDirection === 'both' &&
              pathHighlightState.nodeSideMap.get(nodeId) === 'ancestors'
            ) {
              node.addClass('obo-ancestor-node');
            }
          }
        }
      });

      pathHighlightState.highlightedEdgeIds.forEach((edgeId) => {
        const edge = cy.getElementById(edgeId);
        if (edge.nonempty()) {
          edge.removeClass('dimmed');
          edge.addClass('obo-path-edge');
          if (pathHighlightState.ancestorEdgeIds.has(edgeId)) {
            edge.addClass('obo-ancestor-edge');
          }
        }
      });

      if (highlightRollupStudies) {
        pathHighlightState.rollupStudyNodeIds.forEach((studyId) => {
          const study = cy.getElementById(studyId);
          if (study.nonempty()) {
            study.removeClass('dimmed');
            study.addClass('obo-rollup-study');
          }
        });
        pathHighlightState.rollupEdgeIds.forEach((edgeId) => {
          const edge = cy.getElementById(edgeId);
          if (edge.nonempty()) {
            edge.removeClass('dimmed');
            edge.addClass('obo-rollup-edge');
          }
        });
      }

      if (pathHighlightState.branchNodeIds.size > 0) {
        pathHighlightState.branchNodeIds.forEach((nodeId) => {
          const node = cy.getElementById(nodeId);
          if (node.nonempty()) {
            node.removeClass('dimmed');
            node.addClass('obo-branch-node');
          }
        });
        pathHighlightState.branchEdgeIds.forEach((edgeId) => {
          const edge = cy.getElementById(edgeId);
          if (edge.nonempty()) {
            edge.removeClass('dimmed');
            edge.addClass('obo-branch-edge');
          }
        });
      }
    });
  }, [pathHighlightState, dimNonPath, highlightRollupStudies, traversalDirection, filteredGraph, layoutMode]);

  const handleZoom = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({
      level: cy.zoom() * factor,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  };

  const handleFit = () => {
    cyRef.current?.fit(undefined, 36);
  };

  const handleFitHighlightedPath = () => {
    const cy = cyRef.current;
    if (!cy) return;
    const highlighted = cy.elements(
      '.obo-root, .obo-traversed, .obo-path-edge, .obo-rollup-study, .obo-rollup-edge'
    );
    if (highlighted.nonempty()) {
      cy.fit(highlighted, 56);
    } else {
      cy.fit(undefined, 36);
    }
  };

  const handleToggleHopPlayback = () => {
    if (isSteppingHops) {
      setIsSteppingHops(false);
      return;
    }
    setMaxHops(0);
    setIsSteppingHops(true);
  };

  const handleResetFilters = () => {
    setSelectedTaxId(0);
    setRootCurie('PO:0025025');
    setMaxHops(4);
    setTraversalDirection('descendants');
    setIncludePartOf(true);
    setDimNonPath(true);
    setHighlightRollupStudies(true);
    setIsSteppingHops(false);
    setActiveBranchCurie(null);
    setShowUpDe(true);
    setShowDownDe(true);
    setMaxAdjP(0.1);
    setDmrContexts({ CG: true, CHG: true, CHH: true });
    setShowHyperDm(true);
    setShowHypoDm(true);
    setPromoterOnly(false);
    setTeOnly(false);
  };

  const selectedTermInfo = useMemo(() => {
    if (selectedElement?.kind !== 'node' || !selectedElement.data.ontology) return null;
    return OBO_ONTOLOGY_TERMS.find((t) => t.curie === selectedElement.data.identifier) ?? null;
  }, [selectedElement]);

  return (
    <div className="flex flex-1 min-h-0 bg-slate-50">
      {/* Left Control & Parameter Column */}
      <aside className="w-[330px] shrink-0 bg-white border-r border-slate-200 flex flex-col overflow-y-auto">
        <div className="p-5 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Graph Query Parameters</h2>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Filter species, OBO traversal depth, directional DE, and methylation contexts.
          </p>
        </div>

        <div className="p-5 space-y-6 flex-1">
          {/* Species Whitelist Filter */}
          <section className="space-y-2">
            <label
              htmlFor="species-select"
              className="block text-xs font-semibold text-slate-700"
            >
              Species Whitelist (NCBI TaxID)
            </label>
            <select
              id="species-select"
              value={selectedTaxId}
              onChange={(e) => setSelectedTaxId(Number(e.target.value))}
              className="w-full h-9 px-3 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {SPECIES_FILTER_OPTIONS.map((opt) => (
                <option key={opt.taxId} value={opt.taxId}>
                  {opt.label}
                </option>
              ))}
            </select>
          </section>

          {/* OBO Hierarchy Traversal */}
          <section className="space-y-3 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <label htmlFor="obo-root" className="text-xs font-semibold text-slate-700">
                OBO Path Highlight
              </label>
              <span className="text-xs font-mono tabular-nums text-teal-700">
                *0..{maxHops} hops
              </span>
            </div>
            <select
              id="obo-root"
              value={rootCurie}
              onChange={(e) => {
                setIsSteppingHops(false);
                setRootCurie(e.target.value);
                setActiveBranchCurie(null);
              }}
              className="w-full h-9 px-3 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {ROOT_CURIE_OPTIONS.map((opt) => (
                <option key={opt.curie} value={opt.curie}>
                  {opt.label}
                </option>
              ))}
              {rootCurie && !ROOT_CURIE_OPTIONS.some((opt) => opt.curie === rootCurie) && (
                <option value={rootCurie}>
                  {rootCurie} ·{' '}
                  {OBO_ONTOLOGY_TERMS.find((t) => t.curie === rootCurie)?.name ?? 'selected term'}
                </option>
              )}
            </select>
            {rootCurie && (
              <>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['descendants', 'ancestors', 'both'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => {
                        setTraversalDirection(dir);
                        setActiveBranchCurie(null);
                      }}
                      className={`py-1 text-xs font-medium rounded-md transition-colors capitalize cursor-pointer ${
                        traversalDirection === dir
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>
                      {includePartOf ? 'IS_A | PART_OF' : 'IS_A only'} depth
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleHopPlayback}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                        title="Step through hops 0 to 6"
                      >
                        {isSteppingHops ? (
                          <>
                            <Pause className="w-3 h-3" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            Step 0→6
                          </>
                        )}
                      </button>
                      <span className="font-mono tabular-nums text-slate-800">{maxHops} / 6</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={maxHops}
                    onChange={(e) => {
                      setIsSteppingHops(false);
                      setMaxHops(Number(e.target.value));
                    }}
                    aria-label="OBO traversal depth"
                    className="w-full accent-teal-700 cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePartOf}
                      onChange={(e) => setIncludePartOf(e.target.checked)}
                      className="accent-teal-700 rounded"
                    />
                    PART_OF
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={highlightRollupStudies}
                      onChange={(e) => setHighlightRollupStudies(e.target.checked)}
                      className="accent-teal-700 rounded"
                    />
                    Rollup Studies
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dimNonPath}
                      onChange={(e) => setDimNonPath(e.target.checked)}
                      className="accent-teal-700 rounded"
                    />
                    Dim non-path
                  </label>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-md p-2.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                    <span>
                      Traversed ({oboTraversal.length} terms · {pathHighlightState.highlightedEdgeIds.size} edges)
                    </span>
                    {activeBranchCurie && (
                      <button
                        type="button"
                        onClick={() => setActiveBranchCurie(null)}
                        className="text-amber-700 hover:text-amber-900 cursor-pointer"
                      >
                        Clear trace
                      </button>
                    )}
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {oboTraversal.map((t) => {
                      const isBranchSelected = activeBranchCurie === t.curie;
                      return (
                        <button
                          key={t.curie}
                          type="button"
                          onClick={() => {
                            const next = isBranchSelected ? null : t.curie;
                            setActiveBranchCurie(next);
                            const cy = cyRef.current;
                            if (cy && next) {
                              const ele = cy.getElementById(`obo:${next}`);
                              if (ele.nonempty()) {
                                cy.animate({ center: { eles: ele }, duration: 180 });
                              }
                            }
                          }}
                          className={`w-full text-left px-2 py-1 rounded flex items-center justify-between text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                            isBranchSelected
                              ? 'bg-amber-100 text-amber-950 font-semibold'
                              : 'text-slate-700 hover:bg-slate-200/70'
                          }`}
                        >
                          <span className="truncate pr-2">
                            {t.curie} {t.name}
                          </span>
                          <span
                            className={`shrink-0 ${
                              isBranchSelected ? 'text-amber-800' : 'text-teal-700'
                            }`}
                          >
                            h={t.min_hops}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {pathHighlightState.activeBranchTerm && (
                    <div className="pt-2 border-t border-slate-200 text-[10px] font-mono text-amber-900 leading-relaxed break-all">
                      {pathHighlightState.activeBranchTerm.node_path.map((c, idx) => (
                        <span key={`${c}-${idx}`}>
                          {c}
                          {idx < pathHighlightState.activeBranchTerm!.relation_path.length
                            ? ` -[:${pathHighlightState.activeBranchTerm!.relation_path[idx]}]-> `
                            : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Differential Expression Controls */}
          <section className="space-y-3 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Differential Expression (DESeq2)
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                padj ≤ {maxAdjP.toFixed(3)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowUpDe((v) => !v)}
                className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  showUpDe
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                ▲ Upregulated
              </button>
              <button
                type="button"
                onClick={() => setShowDownDe((v) => !v)}
                className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  showDownDe
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                ▼ Downregulated
              </button>
            </div>
            <input
              type="range"
              min={0.001}
              max={0.1}
              step={0.005}
              value={maxAdjP}
              onChange={(e) => setMaxAdjP(Number(e.target.value))}
              aria-label="Adjusted p-value cutoff"
              className="w-full accent-teal-700 cursor-pointer"
            />
          </section>

          {/* Epigenomics DMR Controls */}
          <section className="space-y-3 pt-4 border-t border-slate-200">
            <span className="block text-xs font-semibold text-slate-700">
              Methylation DMR Contexts (WGBS)
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['CG', 'CHG', 'CHH'] as const).map((ctx) => (
                <button
                  key={ctx}
                  type="button"
                  onClick={() =>
                    setDmrContexts((prev) => ({ ...prev, [ctx]: !prev[ctx] }))
                  }
                  className={`py-1.5 text-xs font-mono font-medium rounded-md border transition-colors cursor-pointer ${
                    dmrContexts[ctx]
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {ctx}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowHyperDm((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  showHyperDm
                    ? 'bg-violet-700 text-white border-violet-700'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                ▲ Hypermethylated
              </button>
              <button
                type="button"
                onClick={() => setShowHypoDm((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  showHypoDm
                    ? 'bg-sky-700 text-white border-sky-700'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                ▼ Hypomethylated
              </button>
            </div>
            <div className="flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={promoterOnly}
                  onChange={(e) => setPromoterOnly(e.target.checked)}
                  className="accent-teal-700 rounded"
                />
                Promoter only
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={teOnly}
                  onChange={(e) => setTeOnly(e.target.checked)}
                  className="accent-teal-700 rounded"
                />
                TE overlap
              </label>
            </div>
          </section>

          {/* Layout Selector */}
          <section className="space-y-2 pt-4 border-t border-slate-200">
            <span className="block text-xs font-semibold text-slate-700">
              Cytoscape Layout
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['cose', 'breadthfirst', 'concentric'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLayoutMode(mode)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors capitalize cursor-pointer ${
                    layoutMode === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </section>
        </div>
      </aside>

      {/* Main Canvas Stage + Bottom Evidence Tray */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Canvas + Inspector Row */}
        <div className="flex-1 flex min-h-[380px] relative">
          <div className="flex-1 relative bg-slate-50">
            {/* Compact Canvas HUD */}
            <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-3 pointer-events-none">
              <div className="pointer-events-auto flex flex-col gap-1.5">
                <div className="bg-white/95 border border-slate-200 rounded-md px-3 py-1.5 flex items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
                  <span>
                    Nodes: <strong className="text-slate-900">{filteredGraph.nodes.length}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Edges: <strong className="text-slate-900">{filteredGraph.edges.length}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Hub: TAIR10/Araport11</span>
                </div>
                {rootCurie && (
                  <div className="bg-white/95 border border-teal-200 rounded-md px-3 py-1 text-[11px] font-mono text-teal-900 tabular-nums">
                    {traversalDirection === 'descendants'
                      ? `(term)-[:${includePartOf ? 'IS_A|PART_OF' : 'IS_A'}*0..${maxHops}]->(${rootCurie})`
                      : traversalDirection === 'ancestors'
                        ? `(${rootCurie})-[:${includePartOf ? 'IS_A|PART_OF' : 'IS_A'}*0..${maxHops}]->(term)`
                        : `(term)<-[:${includePartOf ? 'IS_A|PART_OF' : 'IS_A'}*0..${maxHops}]->(${rootCurie})`}
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span>
                      {oboTraversal.length} terms / {pathHighlightState.highlightedEdgeIds.size} path edges
                      {highlightRollupStudies
                        ? ` / ${pathHighlightState.rollupStudyNodeIds.size} studies`
                        : ''}
                    </span>
                  </div>
                )}
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 bg-white/95 border border-slate-200 rounded-md p-1">
                {rootCurie && (
                  <>
                    <button
                      type="button"
                      onClick={handleFitHighlightedPath}
                      className="px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-50 rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      Fit Path
                    </button>
                    <div className="w-px h-4 bg-slate-200 mx-0.5" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleZoom(1.25)}
                  aria-label="Zoom in"
                  className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoom(0.8)}
                  aria-label="Zoom out"
                  className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleFit}
                  aria-label="Fit graph to viewport"
                  className="p-1.5 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <div className="w-px h-4 bg-slate-200 mx-0.5" />
                <button
                  type="button"
                  onClick={() =>
                    downloadSingleTextFile('graph-preview.json', buildGraphPreviewJsonString())
                  }
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
              </div>
            </div>

            {/* Legend Strip */}
            <div className="absolute bottom-3 left-3 z-10 bg-white/95 border border-slate-200 rounded-md px-3 py-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
              {(
                [
                  ['Study', '#0f766e'],
                  ['Gene (TAIR)', '#0d9488'],
                  ['MGene (Crop)', '#0284c7'],
                  ['Orthogroup', '#4338ca'],
                  ['Anatomy (PO)', '#15803d'],
                  ['Condition (PECO)', '#b45309'],
                  ['DMR (CG/CHG/CHH)', '#7c3aed'],
                ] as const
              ).map(([label, hex]) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 inline-block rounded-xs shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                  {label}
                </span>
              ))}
              {rootCurie && (
                <>
                  <span className="text-slate-300" aria-hidden="true">|</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-teal-800">
                    <span className="w-4 border-t-2 border-teal-700 inline-block" />
                    IS_A
                  </span>
                  {includePartOf && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-teal-800">
                      <span className="w-4 border-t-2 border-dashed border-teal-700 inline-block" />
                      PART_OF
                    </span>
                  )}
                  {traversalDirection === 'both' && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-indigo-700">
                      <span className="w-4 border-t-2 border-indigo-700 inline-block" />
                      Ancestor
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-amber-800">
                    <span className="w-4 border-t-2 border-amber-600 inline-block" />
                    Traced branch
                  </span>
                </>
              )}
            </div>

            <div
              ref={containerRef}
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full cursor-crosshair"
              aria-label="SPOKE-PlantLab Cytoscape Knowledge Graph"
            />

            {/* Hover Node Preview Window */}
            {hoveredNode && hoveredNode.node.id !== contextWindow?.node.id && (() => {
              const containerW = containerRef.current?.clientWidth ?? 800;
              const containerH = containerRef.current?.clientHeight ?? 500;
              const cardW = 264;
              const cardH = 148;
              const left = Math.min(Math.max(12, hoveredNode.x + 18), Math.max(12, containerW - cardW - 12));
              const top = Math.min(Math.max(52, hoveredNode.y - 16), Math.max(52, containerH - cardH - 44));
              const hop = pathHighlightState.nodeHopMap.get(hoveredNode.node.id);
              return (
                <div
                  style={{ left, top, width: cardW }}
                  className="pointer-events-none absolute z-20 bg-white/98 border border-slate-300 rounded-md shadow-md p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-teal-800">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: NODE_COLORS[hoveredNode.node.label] }}
                      />
                      {hoveredNode.node.label}
                    </span>
                    {hop !== undefined && (
                      <span className="font-mono text-[10px] text-teal-700 tabular-nums">
                        h={hop}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-semibold text-slate-900 leading-snug truncate">
                    {hoveredNode.node.displayName}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">
                    {hoveredNode.node.identifier}
                  </div>
                  {(hoveredNode.node.speciesName || hoveredNode.node.pathway || hoveredNode.node.context) && (
                    <div className="mt-1.5 text-[11px] text-slate-600 truncate">
                      {hoveredNode.node.speciesName
                        ? `${hoveredNode.node.speciesName} (${hoveredNode.node.taxId})`
                        : hoveredNode.node.context
                          ? `${hoveredNode.node.context} · ${hoveredNode.node.chromosome}`
                          : hoveredNode.node.pathway}
                    </div>
                  )}
                  <div className="mt-2 pt-1.5 border-t border-slate-200 text-[10px] text-slate-500">
                    Right-click node for info window &amp; source links
                  </div>
                </div>
              );
            })()}

            {/* Right-Click Anchored Node Information Window */}
            {contextWindow && (() => {
              const containerW = containerRef.current?.clientWidth ?? 800;
              const containerH = containerRef.current?.clientHeight ?? 500;
              const cardW = 324;
              const cardH = 340;
              const left = Math.min(
                Math.max(12, contextWindow.x + 16),
                Math.max(12, containerW - cardW - 12)
              );
              const top = Math.min(
                Math.max(52, contextWindow.y - 24),
                Math.max(52, containerH - cardH - 12)
              );
              const node = contextWindow.node;
              const links = getNodeSourceLinks(node);
              const hop = pathHighlightState.nodeHopMap.get(node.id);
              const isObo = Boolean(node.ontology);

              return (
                <div
                  style={{ left, top, width: cardW }}
                  onContextMenu={(e) => e.preventDefault()}
                  className="pointer-events-auto absolute z-30 bg-white border border-slate-300 rounded-md shadow-lg flex flex-col max-h-[360px] overflow-hidden"
                  role="dialog"
                  aria-label={`Node information for ${node.displayName}`}
                >
                  {/* Header */}
                  <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-teal-800">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: NODE_COLORS[node.label] }}
                        />
                        <span>{node.label}</span>
                        {hop !== undefined && (
                          <span className="text-slate-500 font-normal">· h={hop}</span>
                        )}
                      </div>
                      <h4 className="mt-0.5 text-xs font-semibold text-slate-900 truncate">
                        {node.displayName}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setContextWindow(null)}
                      aria-label="Close node window"
                      className="p-0.5 text-slate-400 hover:text-slate-800 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Body */}
                  <div className="p-3.5 space-y-2.5 overflow-y-auto text-xs flex-1">
                    <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-2 py-1">
                      <span className="font-mono text-[11px] text-slate-800 truncate">
                        {node.identifier}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(node.identifier);
                            setCopiedId(node.id);
                            setTimeout(() => setCopiedId(null), 1600);
                          } catch {
                            // Ignore clipboard error
                          }
                        }}
                        className="text-[10px] font-mono text-slate-500 hover:text-teal-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedId === node.id ? (
                          <Check className="w-3 h-3 text-teal-700" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedId === node.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    {node.speciesName && (
                      <div className="text-[11px] text-slate-700 font-mono tabular-nums">
                        <span className="text-slate-500 font-sans">Organism: </span>
                        {node.speciesName} (TaxID {node.taxId})
                      </div>
                    )}
                    {node.pathway && (
                      <div className="text-[11px] text-slate-700">
                        <span className="text-slate-500">Pathway: </span>
                        {node.pathway}
                      </div>
                    )}
                    {node.context && (
                      <div className="text-[11px] text-slate-700 font-mono tabular-nums">
                        {node.context} · {node.chromosome}:{node.start?.toLocaleString()}-
                        {node.end?.toLocaleString()}
                      </div>
                    )}
                    {node.description && (
                      <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-3">
                        {node.description}
                      </p>
                    )}

                    {/* Quick Source Data Links */}
                    {links.length > 0 && (
                      <div className="pt-2 border-t border-slate-200 space-y-1.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Source Data ({links.length})
                        </div>
                        <div className="space-y-1">
                          {links.slice(0, 3).map((link) => (
                            <a
                              key={link.url}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:border-teal-600 hover:bg-teal-50/40 text-[11px] text-slate-800 transition-colors"
                            >
                              <span className="truncate">
                                <span className="font-medium text-teal-800">{link.provider}:</span>{' '}
                                {link.label}
                              </span>
                              <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer Actions */}
                  <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                    {(() => {
                      const microbiomeDs = getMicrobiomeDatasetForNode(node);
                      if (microbiomeDs) {
                        return (
                          <button
                            type="button"
                            onClick={() => openMicrobiomePlots(microbiomeDs.studyId, true)}
                            className="px-2 py-1.5 text-[11px] font-medium text-teal-800 bg-white hover:bg-teal-50 border border-teal-300 rounded inline-flex items-center gap-1 cursor-pointer"
                          >
                            <BarChart3 className="w-3 h-3 text-teal-700" />
                            Plot Microbiome
                          </button>
                        );
                      }
                      if (isObo) {
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              setRootCurie(node.identifier);
                              setActiveBranchCurie(null);
                              setIsSteppingHops(false);
                              setContextWindow(null);
                            }}
                            className="px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded inline-flex items-center gap-1 cursor-pointer"
                          >
                            <GitBranch className="w-3 h-3 text-teal-700" />
                            Traverse
                          </button>
                        );
                      }
                      return (
                        <span className="text-[10px] font-mono text-slate-400">
                          {links.length} source {links.length === 1 ? 'link' : 'links'}
                        </span>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedElement({ kind: 'node', data: node });
                        setIsRightBarExpanded(true);
                        setContextWindow(null);
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-white bg-teal-700 hover:bg-teal-800 rounded inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PanelRightOpen className="w-3.5 h-3.5" />
                      Expand to Right Bar
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Right Expandable Source Data & Inspector Sidebar */}
          {selectedElement && (
            <aside
              className={`${
                isRightBarExpanded ? 'w-[420px]' : 'w-[336px]'
              } shrink-0 bg-white border-l border-slate-200 p-5 overflow-y-auto transition-[width] duration-150`}
            >
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-mono text-teal-700">
                    {selectedElement.kind === 'node' && (
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: NODE_COLORS[selectedElement.data.label] }}
                      />
                    )}
                    <span>
                      {selectedElement.kind === 'node'
                        ? selectedElement.data.label
                        : selectedElement.data.type}
                    </span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-slate-900 break-words">
                    {selectedElement.kind === 'node'
                      ? selectedElement.data.displayName
                      : `${selectedElement.data.source} → ${selectedElement.data.target}`}
                  </h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsRightBarExpanded((v) => !v)}
                    aria-label={isRightBarExpanded ? 'Narrow right sidebar' : 'Expand right sidebar'}
                    title={isRightBarExpanded ? 'Standard width' : 'Expand sidebar'}
                    className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    {isRightBarExpanded ? (
                      <PanelRightClose className="w-4 h-4" />
                    ) : (
                      <PanelRightOpen className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedElement(null)}
                    aria-label="Close inspector"
                    className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {selectedElement.kind === 'node' ? (
                <dl className="mt-4 space-y-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Identifier</dt>
                    <dd className="mt-0.5 font-mono text-slate-900 break-all">
                      {selectedElement.data.identifier}
                    </dd>
                  </div>
                  {selectedElement.data.iri && (
                    <div>
                      <dt className="text-slate-500">Persistent OBO PURL IRI</dt>
                      <dd className="mt-0.5 font-mono text-teal-700 break-all">
                        {selectedElement.data.iri}
                      </dd>
                    </div>
                  )}
                  {selectedElement.data.speciesName && (
                    <div>
                      <dt className="text-slate-500">Organism & NCBI TaxID</dt>
                      <dd className="mt-0.5 text-slate-900 font-mono tabular-nums">
                        {selectedElement.data.speciesName} ({selectedElement.data.taxId})
                      </dd>
                    </div>
                  )}
                  {selectedElement.data.hostOrganism && (
                    <div>
                      <dt className="text-slate-500">Host Organism (16S/ITS Support)</dt>
                      <dd className="mt-0.5 text-slate-900 font-mono tabular-nums">
                        {selectedElement.data.hostOrganism} · TaxID {selectedElement.data.hostTaxonomy}
                      </dd>
                    </div>
                  )}
                  {selectedElement.data.pathway && (
                    <div>
                      <dt className="text-slate-500">Plant Pathway</dt>
                      <dd className="mt-0.5 text-slate-900">{selectedElement.data.pathway}</dd>
                    </div>
                  )}
                  {selectedElement.data.context && (
                    <div>
                      <dt className="text-slate-500">Methylation Context & Region</dt>
                      <dd className="mt-0.5 font-mono text-slate-900">
                        {selectedElement.data.context} · {selectedElement.data.chromosome}:
                        {selectedElement.data.start?.toLocaleString()}-
                        {selectedElement.data.end?.toLocaleString()}
                      </dd>
                      <dd className="mt-1 text-slate-600 font-mono">
                        promoter={String(selectedElement.data.in_promoter)} · exon=
                        {String(selectedElement.data.in_exon)} · intron=
                        {String(selectedElement.data.in_intron)} · te=
                        {String(selectedElement.data.in_te)}
                      </dd>
                    </div>
                  )}
                  {selectedElement.data.description && (
                    <div>
                      <dt className="text-slate-500">Definition / Notes</dt>
                      <dd className="mt-0.5 text-slate-700 leading-relaxed">
                        {selectedElement.data.description}
                      </dd>
                    </div>
                  )}
                  {selectedTermInfo && (
                    <div className="pt-3 border-t border-slate-200 space-y-2.5">
                      <dt className="text-slate-500 font-medium">
                        Recursive Hierarchy Path Controls
                      </dt>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRootCurie(selectedTermInfo.curie);
                            setActiveBranchCurie(null);
                            setIsSteppingHops(false);
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          Traverse from here
                        </button>
                        {oboTraversal.some((t) => t.curie === selectedTermInfo.curie) && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveBranchCurie((prev) =>
                                prev === selectedTermInfo.curie ? null : selectedTermInfo.curie
                              )
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                              activeBranchCurie === selectedTermInfo.curie
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {activeBranchCurie === selectedTermInfo.curie
                              ? 'Clear branch trace'
                              : 'Trace branch'}
                          </button>
                        )}
                      </div>
                      {(() => {
                        const matched = oboTraversal.find(
                          (t) => t.curie === selectedTermInfo.curie
                        );
                        if (!matched) return null;
                        return (
                          <div className="bg-slate-50 border border-slate-200 rounded p-2 font-mono text-[11px] text-slate-800 space-y-1">
                            <div className="text-teal-800">
                              Distance from {rootCurie}: h={matched.min_hops}
                            </div>
                            <div className="text-[10px] text-slate-700 break-all leading-relaxed">
                              {matched.node_path.map((c, idx) => (
                                <span key={`${c}-${idx}`}>
                                  {c}
                                  {idx < matched.relation_path.length
                                    ? ` -[:${matched.relation_path[idx]}]-> `
                                    : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                  {selectedTermInfo && selectedTermInfo.parents.length > 0 && (
                    <div>
                      <dt className="text-slate-500">Direct OBO Parents</dt>
                      <dd className="mt-1 space-y-1 font-mono text-slate-800">
                        {selectedTermInfo.parents.map((p) => (
                          <div key={`${p.relation}-${p.target}`}>
                            {p.relation} → {p.target}
                          </div>
                        ))}
                      </dd>
                    </div>
                  )}

                  {/* Processed Microbiome Data Action Card */}
                  {(() => {
                    const microbiomeDs = getMicrobiomeDatasetForNode(selectedElement.data);
                    if (!microbiomeDs) return null;
                    return (
                      <div className="pt-3 border-t border-slate-200 space-y-2">
                        <dt className="text-slate-500 font-medium">
                          Processed 16S / ITS Microbiome Data
                        </dt>
                        <dd className="p-3 rounded-md border border-teal-200 bg-teal-50/40 space-y-2">
                          <div className="text-xs font-semibold text-slate-900">
                            {microbiomeDs.title}
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                            {microbiomeDs.niche} · 16S V4 &amp; ITS2 · n=6 (FLT vs GC)
                          </div>
                          <div className="flex items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => openMicrobiomePlots(microbiomeDs.studyId, true)}
                              className="px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                              Plot Microbiome Data
                            </button>
                            <button
                              type="button"
                              onClick={() => openMicrobiomePlots(microbiomeDs.studyId, false)}
                              className="px-2 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer"
                            >
                              Dock in Tray
                            </button>
                          </div>
                        </dd>
                      </div>
                    );
                  })()}

                  {/* Source Data Links Section */}
                  {(() => {
                    const sourceLinks = getNodeSourceLinks(selectedElement.data);
                    if (sourceLinks.length === 0) return null;
                    return (
                      <div className="pt-3 border-t border-slate-200 space-y-2">
                        <dt className="text-slate-500 font-medium">
                          Source Data &amp; External Repositories ({sourceLinks.length})
                        </dt>
                        <dd className="space-y-1.5">
                          {sourceLinks.map((link) => (
                            <a
                              key={link.url}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block p-2.5 rounded-md border border-slate-200 bg-slate-50 hover:border-teal-600 hover:bg-teal-50/40 transition-colors group"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-teal-800">
                                  {link.provider}
                                </span>
                                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-teal-700 shrink-0" />
                              </div>
                              <div className="mt-0.5 text-xs font-medium text-slate-900">
                                {link.label}
                              </div>
                              <div className="mt-0.5 font-mono text-[10px] text-slate-500 truncate">
                                {link.url}
                              </div>
                            </a>
                          ))}
                        </dd>
                      </div>
                    );
                  })()}

                  {/* Connected Graph Neighbors */}
                  {(() => {
                    const nodeId = selectedElement.data.id;
                    const nodeLookup = new Map(GRAPH_NODES.map((n) => [n.id, n]));
                    const neighbors = filteredGraph.edges
                      .filter((e) => e.source === nodeId || e.target === nodeId)
                      .map((e) => {
                        const isOut = e.source === nodeId;
                        const other = nodeLookup.get(isOut ? e.target : e.source);
                        return other ? { edge: e, other, isOut } : null;
                      })
                      .filter(
                        (
                          item
                        ): item is {
                          edge: GraphEdgeData;
                          other: GraphNodeData;
                          isOut: boolean;
                        } => item !== null
                      );

                    if (neighbors.length === 0) return null;
                    return (
                      <div className="pt-3 border-t border-slate-200 space-y-2">
                        <dt className="text-slate-500 font-medium">
                          Connected Graph Nodes ({neighbors.length})
                        </dt>
                        <dd className="space-y-1 max-h-48 overflow-y-auto">
                          {neighbors.map(({ edge, other, isOut }) => (
                            <button
                              key={edge.id}
                              type="button"
                              onClick={() => {
                                setSelectedElement({ kind: 'node', data: other });
                                const cy = cyRef.current;
                                if (cy) {
                                  const ele = cy.getElementById(other.id);
                                  if (ele.nonempty()) {
                                    cy.animate({ center: { eles: ele }, duration: 180 });
                                  }
                                }
                              }}
                              className="w-full text-left px-2 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 hover:border-teal-600/50 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                                <span className="truncate">
                                  {isOut ? `→ ${edge.type}` : `← ${edge.type}`}
                                </span>
                                <span className="shrink-0 text-teal-700">{other.label}</span>
                              </div>
                              <div className="text-xs font-medium text-slate-900 truncate">
                                {other.displayName}
                              </div>
                            </button>
                          ))}
                        </dd>
                      </div>
                    );
                  })()}
                </dl>
              ) : (
                <dl className="mt-4 space-y-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Relationship Type</dt>
                    <dd className="mt-0.5 font-mono text-slate-900">
                      {selectedElement.data.type}
                    </dd>
                  </div>
                  {selectedElement.data.log2fc !== undefined && (
                    <div>
                      <dt className="text-slate-500">Differential Expression</dt>
                      <dd className="mt-0.5 font-mono tabular-nums text-slate-900">
                        direction={selectedElement.data.de_direction} · log2FC=
                        {selectedElement.data.log2fc.toFixed(3)} · adj_p_value=
                        {selectedElement.data.adj_p_value}
                      </dd>
                    </div>
                  )}
                  {selectedElement.data.delta_beta !== undefined && (
                    <div>
                      <dt className="text-slate-500">Differential Methylation</dt>
                      <dd className="mt-0.5 font-mono tabular-nums text-slate-900">
                        direction={selectedElement.data.dm_direction} · context=
                        {selectedElement.data.context} · Δβ=
                        {selectedElement.data.delta_beta.toFixed(3)} · q=
                        {selectedElement.data.q_value}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </aside>
          )}
        </div>

        {/* Bottom Directional Evidence & Microbiome Plot Tray */}
        <section
          className={`${
            activeTrayTab === 'microbiome' ? 'h-[310px]' : 'h-[225px]'
          } shrink-0 bg-white border-t border-slate-200 flex flex-col transition-[height] duration-150`}
        >
          <div className="px-5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTrayTab('de')}
                className={`text-xs font-semibold pb-1 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  activeTrayTab === 'de'
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Differential Expression (UP {directionalEvidence.upregulated.length} / DOWN{' '}
                {directionalEvidence.downregulated.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTrayTab('dm')}
                className={`text-xs font-semibold pb-1 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  activeTrayTab === 'dm'
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Differential Methylation (HYPER {directionalEvidence.hypermethylated.length} / HYPO{' '}
                {directionalEvidence.hypomethylated.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTrayTab('microbiome')}
                className={`text-xs font-semibold pb-1 border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                  activeTrayTab === 'microbiome'
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-teal-700" />
                Microbiome Plots (16S/ITS · {MICROBIOME_STUDY_DATASETS.length} studies)
              </button>
            </div>
            <span className="text-xs text-slate-500 hidden xl:inline shrink-0">
              Strict directional separation enforced across all analytical outputs
            </span>
          </div>

          {activeTrayTab === 'microbiome' ? (
            <MicrobiomePlotPanel
              selectedStudyId={activeMicrobiomeStudyId}
              onSelectStudyId={setActiveMicrobiomeStudyId}
              isExpanded={false}
              onToggleExpand={() => setIsMicrobiomeExpanded(true)}
            />
          ) : (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            {activeTrayTab === 'de' ? (
              <>
                <div className="p-4">
                  <div className="text-xs font-semibold text-teal-800 mb-2">
                    ▲ Upregulated Genes (log2FC &gt; 0)
                  </div>
                  {directionalEvidence.upregulated.length === 0 ? (
                    <p className="text-xs text-slate-500">No upregulated edges match current filters.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 border-b border-slate-200">
                          <th className="pb-1.5 font-medium">Gene / MGene</th>
                          <th className="pb-1.5 font-medium">Assay</th>
                          <th className="pb-1.5 font-medium text-right">log2FC</th>
                          <th className="pb-1.5 font-medium text-right">adj p</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {directionalEvidence.upregulated.map((row) => (
                          <tr key={row.edge.id}>
                            <td className="py-1.5 text-slate-900">{row.gene}</td>
                            <td className="py-1.5 text-slate-600">{row.assay}</td>
                            <td className="py-1.5 text-right text-teal-700">
                              +{row.edge.log2fc?.toFixed(2)}
                            </td>
                            <td className="py-1.5 text-right text-slate-600">
                              {row.edge.adj_p_value?.toExponential(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div className="p-4">
                  <div className="text-xs font-semibold text-rose-800 mb-2">
                    ▼ Downregulated Genes (log2FC &lt; 0)
                  </div>
                  {directionalEvidence.downregulated.length === 0 ? (
                    <p className="text-xs text-slate-500">No downregulated edges match current filters.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 border-b border-slate-200">
                          <th className="pb-1.5 font-medium">Gene / MGene</th>
                          <th className="pb-1.5 font-medium">Assay</th>
                          <th className="pb-1.5 font-medium text-right">log2FC</th>
                          <th className="pb-1.5 font-medium text-right">adj p</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {directionalEvidence.downregulated.map((row) => (
                          <tr key={row.edge.id}>
                            <td className="py-1.5 text-slate-900">{row.gene}</td>
                            <td className="py-1.5 text-slate-600">{row.assay}</td>
                            <td className="py-1.5 text-right text-rose-700">
                              {row.edge.log2fc?.toFixed(2)}
                            </td>
                            <td className="py-1.5 text-right text-slate-600">
                              {row.edge.adj_p_value?.toExponential(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="p-4">
                  <div className="text-xs font-semibold text-violet-800 mb-2">
                    ▲ Hypermethylated DMRs (Δβ &gt; 0)
                  </div>
                  {directionalEvidence.hypermethylated.length === 0 ? (
                    <p className="text-xs text-slate-500">No hypermethylated DMRs match current filters.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 border-b border-slate-200">
                          <th className="pb-1.5 font-medium">Region</th>
                          <th className="pb-1.5 font-medium">Context</th>
                          <th className="pb-1.5 font-medium">Feature</th>
                          <th className="pb-1.5 font-medium text-right">Δβ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {directionalEvidence.hypermethylated.map((row) => (
                          <tr key={row.edge.id}>
                            <td className="py-1.5 text-slate-900">{row.dmr?.displayName}</td>
                            <td className="py-1.5 text-slate-700">{row.edge.context}</td>
                            <td className="py-1.5 text-slate-600">
                              {[
                                row.dmr?.in_promoter && 'promoter',
                                row.dmr?.in_exon && 'exon',
                                row.dmr?.in_intron && 'intron',
                                row.dmr?.in_te && 'TE',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </td>
                            <td className="py-1.5 text-right text-violet-700">
                              +{row.edge.delta_beta?.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div className="p-4">
                  <div className="text-xs font-semibold text-sky-800 mb-2">
                    ▼ Hypomethylated DMRs (Δβ &lt; 0)
                  </div>
                  {directionalEvidence.hypomethylated.length === 0 ? (
                    <p className="text-xs text-slate-500">No hypomethylated DMRs match current filters.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 border-b border-slate-200">
                          <th className="pb-1.5 font-medium">Region</th>
                          <th className="pb-1.5 font-medium">Context</th>
                          <th className="pb-1.5 font-medium">Feature</th>
                          <th className="pb-1.5 font-medium text-right">Δβ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {directionalEvidence.hypomethylated.map((row) => (
                          <tr key={row.edge.id}>
                            <td className="py-1.5 text-slate-900">{row.dmr?.displayName}</td>
                            <td className="py-1.5 text-slate-700">{row.edge.context}</td>
                            <td className="py-1.5 text-slate-600">
                              {[
                                row.dmr?.in_promoter && 'promoter',
                                row.dmr?.in_exon && 'exon',
                                row.dmr?.in_intron && 'intron',
                                row.dmr?.in_te && 'TE',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </td>
                            <td className="py-1.5 text-right text-sky-700">
                              {row.edge.delta_beta?.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )}
          </div>
          )}
        </section>
      </div>

      {/* Expanded Full-Workspace Microbiome Plot Overlay */}
      {isMicrobiomeExpanded && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Processed Microbiome Plots"
        >
          <div className="w-full max-w-6xl h-[86vh] bg-white border border-slate-300 rounded-md shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 bg-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Processed Spaceflight Plant Microbiome Plots (16S rRNA / ITS2)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsMicrobiomeExpanded(false)}
                aria-label="Close expanded microbiome plots"
                className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <MicrobiomePlotPanel
              selectedStudyId={activeMicrobiomeStudyId}
              onSelectStudyId={setActiveMicrobiomeStudyId}
              isExpanded={true}
              onToggleExpand={() => setIsMicrobiomeExpanded(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
