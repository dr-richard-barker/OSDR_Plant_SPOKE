export type ExampleNodeKind =
  | 'study'
  | 'assay'
  | 'gene'
  | 'mgene'
  | 'orthogroup'
  | 'po'
  | 'to'
  | 'peco'
  | 'pso'
  | 'dmr'
  | 'taxon_up'
  | 'taxon_down'
  | 'hardware';

export interface ExampleGraphNode {
  id: string;
  label: string;
  sublabel?: string;
  kind: ExampleNodeKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  detail: string;
}

export interface ExampleGraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  tone: 'neutral' | 'up' | 'down' | 'hyper' | 'hypo' | 'ortho' | 'isa' | 'partof' | 'stress';
  dashed?: boolean;
  curveOffset?: number;
  labelOffsetY?: number;
}

export interface ExampleZoneBand {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tint: 'slate' | 'teal' | 'rose' | 'violet' | 'indigo' | 'amber';
}

export interface ExampleLegendItem {
  label: string;
  color: string;
  kind: 'box' | 'solid-line' | 'dashed-line';
}

export interface PublicationExample {
  id: string;
  figureNumber: number;
  shortTitle: string;
  question: string;
  subtitle: string;
  summary: string;
  takeaways: string[];
  figureCaption: string;
  mcpTool: string;
  cypher: string;
  width: number;
  height: number;
  zones: ExampleZoneBand[];
  nodes: ExampleGraphNode[];
  edges: ExampleGraphEdge[];
  legend: ExampleLegendItem[];
}

export const NODE_STYLE_MAP: Record<
  ExampleNodeKind,
  { fill: string; stroke: string; text: string; subtext: string; tag: string }
> = {
  study: { fill: '#f0fdfa', stroke: '#0f766e', text: '#0f172a', subtext: '#115e59', tag: 'Study' },
  assay: { fill: '#f0f9ff', stroke: '#0369a1', text: '#0f172a', subtext: '#075985', tag: 'Assay' },
  gene: { fill: '#ccfbf1', stroke: '#0d9488', text: '#0f172a', subtext: '#115e59', tag: 'Gene (TAIR)' },
  mgene: { fill: '#e0f2fe', stroke: '#0284c7', text: '#0f172a', subtext: '#075985', tag: 'MGene (Crop)' },
  orthogroup: { fill: '#eef2ff', stroke: '#4338ca', text: '#1e1b4b', subtext: '#3730a3', tag: 'Orthogroup' },
  po: { fill: '#f0fdf4', stroke: '#15803d', text: '#0f172a', subtext: '#166534', tag: 'PO Anatomy' },
  to: { fill: '#ecfdf5', stroke: '#047857', text: '#0f172a', subtext: '#065f46', tag: 'TO Trait' },
  peco: { fill: '#fffbeb', stroke: '#b45309', text: '#0f172a', subtext: '#92400e', tag: 'PECO Exposure' },
  pso: { fill: '#fff1f2', stroke: '#be123c', text: '#0f172a', subtext: '#9f1239', tag: 'PSO Stress' },
  dmr: { fill: '#f5f3ff', stroke: '#7c3aed', text: '#1e1b4b', subtext: '#5b21b6', tag: 'DMR (WGBS)' },
  taxon_up: { fill: '#f0fdfa', stroke: '#0f766e', text: '#0f172a', subtext: '#115e59', tag: 'Enriched Taxon' },
  taxon_down: { fill: '#fff1f2', stroke: '#be123c', text: '#0f172a', subtext: '#9f1239', tag: 'Depleted Taxon' },
  hardware: { fill: '#f8fafc', stroke: '#475569', text: '#0f172a', subtext: '#334155', tag: 'Hardware' },
};

export const EDGE_TONE_COLOR: Record<ExampleGraphEdge['tone'], string> = {
  neutral: '#64748b',
  up: '#0f766e',
  down: '#be123c',
  hyper: '#7c3aed',
  hypo: '#0369a1',
  ortho: '#4338ca',
  isa: '#15803d',
  partof: '#0d9488',
  stress: '#b45309',
};

export const ZONE_TINT_STYLES: Record<
  ExampleZoneBand['tint'],
  { fill: string; stroke: string; title: string }
> = {
  slate: { fill: '#f8fafc', stroke: '#cbd5e1', title: '#475569' },
  teal: { fill: '#f0fdfa', stroke: '#99f6e4', title: '#115e59' },
  rose: { fill: '#fff1f2', stroke: '#fecdd3', title: '#9f1239' },
  violet: { fill: '#f5f3ff', stroke: '#ddd6fe', title: '#5b21b6' },
  indigo: { fill: '#eef2ff', stroke: '#c7d2fe', title: '#3730a3' },
  amber: { fill: '#fffbeb', stroke: '#fde68a', title: '#92400e' },
};

export const PUBLICATION_EXAMPLES: PublicationExample[] = [
  {
    id: 'fig1-cross-species-orthology',
    figureNumber: 1,
    shortTitle: 'Cross-Species Orthology Translation',
    question: 'Which spaceflight responses are conserved across model plants and food crops vs. lineage-specific?',
    subtitle: 'TAIR10/Araport11 Canonical Hub & PLAZA 5.0 Orthogroup Bridge Across 5 Spaceflight Taxa',
    summary:
      'Re-anchoring the canonical Gene hub from Homo sapiens to Arabidopsis thaliana (TAIR10/Araport11) and bridging crop MGenes through PLAZA 5.0 Orthogroups preserves plant-exclusive pathways—auxin gravitropic polarity (PIN1), xyloglucan cell-wall remodeling (XTH23), and heat-shock/oxidative defense (HSP70)—revealing directionally conserved transcriptional signatures across monocots and dicots.',
    takeaways: [
      'Auxin efflux orthogroup PLAZA5:HOM05M000142 (PIN1) is consistently downregulated in Arabidopsis (OSD-120, -1.42 log2FC) and monocot Brachypodium distachyon (OSD-46, -1.61 log2FC), supporting conserved gravitropic auxin attenuation.',
      'Cell-wall remodeling orthogroup PLAZA5:HOM05M000891 (XTH23) is consistently upregulated across Arabidopsis (OSD-37, +2.34), Oryza sativa (OSD-218, +1.91), and Lactuca sativa (OSD-313, +1.82).',
      'Heat-shock orthogroup PLAZA5:HOM05M001204 (HSP70) shows strong shared upregulation across Arabidopsis (+3.18) and Brachypodium (+2.74), indicating core orbital stress activation.',
    ],
    figureCaption:
      'Figure 1. Cross-species spaceflight expression conservation mediated by TAIR10/Araport11 canonical Gene hubs and PLAZA 5.0 Orthogroups (IN_ORTHOGROUP_PGiOG). Upregulated (teal, log2FC > 0) and downregulated (crimson, log2FC < 0) DESeq2 edges (adj_p_value ≤ 0.1) are strictly separated.',
    mcpTool: 'plant_phenomics_orthogroups(root_curie="PO:0000003", max_hops=6)',
    cypher: `MATCH (s:Study)-[:HAS_ASSAY]->(a:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
WHERE de.adj_p_value <= 0.1 AND s.tax_id IN [3702, 15368, 4530, 4236, 3711]
MATCH (g)-[:IN_ORTHOGROUP_PGiOG]->(og:Orthogroup)
RETURN og.identifier AS orthogroup,
       collect(DISTINCT s.tax_id) AS species_taxids,
       collect(DISTINCT CASE WHEN de.log2fc > 0 THEN g.identifier END) AS up_genes,
       collect(DISTINCT CASE WHEN de.log2fc < 0 THEN g.identifier END) AS down_genes
ORDER BY size(species_taxids) DESC;`,
    width: 960,
    height: 460,
    zones: [
      { label: 'NASA OSDR Spaceflight Studies', x: 20, y: 22, w: 185, h: 416, tint: 'slate' },
      { label: 'TAIR10 Canonical Gene Hub (3702)', x: 235, y: 22, w: 185, h: 416, tint: 'teal' },
      { label: 'PLAZA 5.0 Orthogroups', x: 455, y: 22, w: 195, h: 416, tint: 'indigo' },
      { label: 'Spaceflight Crop Orthologs (MGene)', x: 685, y: 22, w: 255, h: 416, tint: 'slate' },
    ],
    nodes: [
      { id: 's120', label: 'OSD-120 (APEX-03)', sublabel: 'A. thaliana · Veggie', kind: 'study', x: 112, y: 108, w: 158, h: 46, detail: 'Arabidopsis thaliana (TaxID 3702) root/shoot transcriptomics in Veggie.' },
      { id: 's37', label: 'OSD-37 (BRIC-19)', sublabel: 'A. thaliana · BRIC', kind: 'study', x: 112, y: 232, w: 158, h: 46, detail: 'Etiolated Arabidopsis thaliana seedlings in BRIC-19 canisters.' },
      { id: 's38', label: 'OSD-38 (BRIC-16)', sublabel: 'A. thaliana · BRIC', kind: 'study', x: 112, y: 358, w: 158, h: 46, detail: 'Arabidopsis spaceflight stress & chaperone RNA-seq + WGBS study.' },

      { id: 'g_pin1', label: 'PIN1', sublabel: 'TAIR:AT1G73590', kind: 'gene', x: 328, y: 108, w: 152, h: 46, detail: 'Auxin efflux carrier controlling root gravitropic polarity.' },
      { id: 'g_xth23', label: 'XTH23', sublabel: 'TAIR:AT4G25810', kind: 'gene', x: 328, y: 232, w: 152, h: 46, detail: 'Xyloglucan endotransglucosylase/hydrolase cell-wall remodeling enzyme.' },
      { id: 'g_hsp70', label: 'HSP70', sublabel: 'TAIR:AT3G12580', kind: 'gene', x: 328, y: 358, w: 152, h: 46, detail: 'Chaperone and reactive-oxygen stress response hub.' },

      { id: 'og_pin1', label: 'HOM05M000142', sublabel: 'PIN Auxin Efflux Family', kind: 'orthogroup', x: 552, y: 108, w: 164, h: 48, detail: 'PLAZA 5.0 monocot/dicot orthogroup unifying PIN1 homologs.' },
      { id: 'og_xth', label: 'HOM05M000891', sublabel: 'XTH Cell-Wall Family', kind: 'orthogroup', x: 552, y: 232, w: 164, h: 48, detail: 'PLAZA 5.0 orthogroup unifying plant cell-wall remodeling genes.' },
      { id: 'og_hsp', label: 'HOM05M001204', sublabel: 'HSP70 Stress Family', kind: 'orthogroup', x: 552, y: 358, w: 164, h: 48, detail: 'PLAZA 5.0 orthogroup unifying conserved heat-shock chaperones.' },

      { id: 'mg_bdi1', label: 'Bradi1g45020 (OSD-46)', sublabel: 'B. distachyon (15368) · ▼ -1.61', kind: 'mgene', x: 812, y: 78, w: 222, h: 42, detail: 'Conserved PIN1 ortholog downregulated in Brachypodium roots (padj=0.021).' },
      { id: 'mg_osa1', label: 'Os02g0743400 (OSD-218)', sublabel: 'O. sativa (4530) · ▼ -1.28', kind: 'mgene', x: 812, y: 136, w: 222, h: 42, detail: 'Rice PIN1 ortholog showing reduced expression under microgravity.' },
      { id: 'mg_lsa', label: 'Lsat_1_v5_gn_4 (OSD-313)', sublabel: 'L. sativa (4236) · ▲ +1.82', kind: 'mgene', x: 812, y: 204, w: 222, h: 42, detail: 'Lettuce XTH23 ortholog upregulated in VEG-03 flight leaves (padj=0.032).' },
      { id: 'mg_bra', label: 'BraA09g015210 (OSD-253)', sublabel: 'B. rapa (3711) · ▲ +1.54', kind: 'mgene', x: 812, y: 262, w: 222, h: 42, detail: 'Brassica rapa XTH23 ortholog showing cell-wall remodeling activation.' },
      { id: 'mg_bdi2', label: 'Bradi2g04120 (OSD-46)', sublabel: 'B. distachyon (15368) · ▲ +2.74', kind: 'mgene', x: 812, y: 334, w: 222, h: 42, detail: 'Brachypodium HSP70 ortholog strongly upregulated (padj=9.0e-4).' },
      { id: 'mg_osa2', label: 'Os01g0600900 (OSD-218)', sublabel: 'O. sativa (4530) · ▲ +2.15', kind: 'mgene', x: 812, y: 392, w: 222, h: 42, detail: 'Rice HSP70 ortholog co-induced under orbital stress.' },
    ],
    edges: [
      { id: 'f1e1', source: 's120', target: 'g_pin1', label: 'DOWN -1.42', tone: 'down' },
      { id: 'f1e2', source: 's37', target: 'g_xth23', label: 'UP +2.34', tone: 'up' },
      { id: 'f1e3', source: 's38', target: 'g_hsp70', label: 'UP +3.18', tone: 'up' },
      { id: 'f1e4', source: 'g_pin1', target: 'og_pin1', label: 'IN_ORTHOGROUP', tone: 'ortho' },
      { id: 'f1e5', source: 'g_xth23', target: 'og_xth', label: 'IN_ORTHOGROUP', tone: 'ortho' },
      { id: 'f1e6', source: 'g_hsp70', target: 'og_hsp', label: 'IN_ORTHOGROUP', tone: 'ortho' },
      { id: 'f1e7', source: 'og_pin1', target: 'mg_bdi1', label: 'DOWN', tone: 'down', curveOffset: -10 },
      { id: 'f1e8', source: 'og_pin1', target: 'mg_osa1', label: 'DOWN', tone: 'down', curveOffset: 10 },
      { id: 'f1e9', source: 'og_xth', target: 'mg_lsa', label: 'UP', tone: 'up', curveOffset: -10 },
      { id: 'f1e10', source: 'og_xth', target: 'mg_bra', label: 'UP', tone: 'up', curveOffset: 10 },
      { id: 'f1e11', source: 'og_hsp', target: 'mg_bdi2', label: 'UP', tone: 'up', curveOffset: -10 },
      { id: 'f1e12', source: 'og_hsp', target: 'mg_osa2', label: 'UP', tone: 'up', curveOffset: 10 },
    ],
    legend: [
      { label: 'Study', color: '#0f766e', kind: 'box' },
      { label: 'TAIR10 Gene Hub', color: '#0d9488', kind: 'box' },
      { label: 'PLAZA 5.0 Orthogroup', color: '#4338ca', kind: 'box' },
      { label: 'Crop MGene', color: '#0284c7', kind: 'box' },
      { label: 'Upregulated (log2FC > 0)', color: '#0f766e', kind: 'solid-line' },
      { label: 'Downregulated (log2FC < 0)', color: '#be123c', kind: 'solid-line' },
    ],
  },

  {
    id: 'fig2-recursive-po-to-hierarchy',
    figureNumber: 2,
    shortTitle: 'Recursive PO & TO Ontology Rollups',
    question: 'How do organ- and tissue-level responses scale across plant anatomy and developmental traits?',
    subtitle: 'Bounded Neo4j Variable-Length Traversal (-[:IS_A|PART_OF*0..6]->) Across PO & TO DAGs',
    summary:
      'NASA OSDR studies annotate plant tissues at heterogeneous granularities—ranging from micro-dissected root caps to whole root systems. Executing read-only recursive -[:IS_A|PART_OF*0..6]-> paths rolls fine-grained studies into canonical parent organs while distinguishing taxonomic inheritance (IS_A, solid) from mereological containment (PART_OF, dashed).',
    takeaways: [
      'A single query anchored at PO:0025025 (root system, h=0) automatically aggregates OSD-412 (h=0), OSD-218 primary root (h=2), OSD-46 root tip (h=3), and OSD-120 root cap (h=4).',
      'Separating IS_A (solid) from PART_OF (dashed) preserves structural biology semantics—showing that root cap is PART_OF root tip, which is PART_OF primary root, which IS_A root.',
      'Parallel Trait Ontology (TO) rollups link TO:0000227 (root length) and TO:0000299 (photosynthetic rate) into TO:0000387 (plant morphology) for cross-organ phenotype comparisons.',
    ],
    figureCaption:
      'Figure 2. Recursive Plant Ontology (PO) and Plant Trait Ontology (TO) hierarchy traversal implemented in mcp_plantlab/tools/plant_phenomics.py. Hop depth is strictly clamped to 0..6 under RoutingControl.READ.',
    mcpTool: 'plant_ontology_hierarchy(root_curie="PO:0025025", max_hops=6, direction="descendants")',
    cypher: `MATCH (root)
WHERE (root:Anatomy OR root:Trait) AND root.identifier = 'PO:0025025'
MATCH path = (term)-[:IS_A|PART_OF*0..6]->(root)
WITH term, min(length(path)) AS hop_depth
MATCH (s:Study)-[:STUDIED_ANATOMY|MEASURED_TRAIT]->(term)
RETURN s.identifier AS study, term.identifier AS curie, term.name AS label, hop_depth
ORDER BY hop_depth ASC;`,
    width: 960,
    height: 460,
    zones: [
      { label: 'Fine-Grained Studies (h=4 → h=2)', x: 20, y: 22, w: 430, h: 270, tint: 'teal' },
      { label: 'Organ & Whole-Plant Rollup (h=1 → h=0)', x: 475, y: 22, w: 465, h: 270, tint: 'slate' },
      { label: 'Parallel Plant Trait Ontology (TO) Hierarchy', x: 20, y: 312, w: 920, h: 126, tint: 'indigo' },
    ],
    nodes: [
      { id: 'po_cap', label: 'root cap', sublabel: 'PO:0020123 · [h=4]', kind: 'po', x: 112, y: 88, w: 152, h: 46, detail: 'Gravity-sensing columella statolith tissue (studied by OSD-120).' },
      { id: 'po_tip', label: 'root tip', sublabel: 'PO:0000025 · [h=3]', kind: 'po', x: 112, y: 214, w: 152, h: 46, detail: 'Apical root meristem & elongation zone (studied by OSD-46).' },
      { id: 'po_prim', label: 'primary root', sublabel: 'PO:0020127 · [h=2]', kind: 'po', x: 345, y: 150, w: 154, h: 46, detail: 'Embryonic radicle-derived primary root axis (studied by OSD-218).' },
      { id: 'po_root', label: 'root', sublabel: 'PO:0009005 · [h=1]', kind: 'po', x: 568, y: 150, w: 146, h: 46, detail: 'Canonical vascular plant root organ class.' },
      { id: 'po_rsys', label: 'root system', sublabel: 'PO:0025025 · [h=0 ANCHOR]', kind: 'po', x: 810, y: 102, w: 186, h: 48, detail: 'Traversal anchor aggregating all root sub-structures & OSD-412.' },
      { id: 'po_whole', label: 'whole plant', sublabel: 'PO:0000003 · [ancestor]', kind: 'po', x: 810, y: 222, w: 186, h: 46, detail: 'Superclass linking root system and shoot system hierarchies.' },

      { id: 'st_120', label: 'OSD-120 (Arabidopsis)', sublabel: 'PIN1 ▼ -1.42 · NAC ▲ +1.95', kind: 'study', x: 345, y: 66, w: 162, h: 40, detail: 'Mapped directly to PO:0020123 root cap (rolled up 4 hops).' },
      { id: 'st_46', label: 'OSD-46 (Brachypodium)', sublabel: 'Bradi1g45020 ▼ -1.61', kind: 'study', x: 345, y: 236, w: 162, h: 40, detail: 'Mapped directly to PO:0000025 root tip (rolled up 3 hops).' },

      { id: 'to_rlen', label: 'root length', sublabel: 'TO:0000227 · [h=2]', kind: 'to', x: 148, y: 382, w: 186, h: 44, detail: 'Primary quantitative root growth trait measured in OSD-120 & OSD-46.' },
      { id: 'to_rarch', label: 'root architecture', sublabel: 'TO:0000043 · [h=1]', kind: 'to', x: 472, y: 382, w: 196, h: 44, detail: 'Intermediate trait grouping root length, branching, and skewing.' },
      { id: 'to_morph', label: 'plant morphology', sublabel: 'TO:0000387 · [h=0]', kind: 'to', x: 800, y: 382, w: 196, h: 44, detail: 'Canonical Plant Trait Ontology root for morphological spaceflight traits.' },
    ],
    edges: [
      { id: 'f2e1', source: 'po_cap', target: 'po_tip', label: 'PART_OF', tone: 'partof', dashed: true },
      { id: 'f2e2', source: 'po_tip', target: 'po_prim', label: 'PART_OF', tone: 'partof', dashed: true, curveOffset: 10 },
      { id: 'f2e3', source: 'po_prim', target: 'po_root', label: 'IS_A', tone: 'isa' },
      { id: 'f2e4', source: 'po_root', target: 'po_rsys', label: 'PART_OF', tone: 'partof', dashed: true, curveOffset: -12 },
      { id: 'f2e5', source: 'po_rsys', target: 'po_whole', label: 'PART_OF', tone: 'partof', dashed: true },
      { id: 'f2e6', source: 'st_120', target: 'po_cap', label: 'STUDIED_ANATOMY', tone: 'neutral', curveOffset: -14 },
      { id: 'f2e7', source: 'st_46', target: 'po_tip', label: 'STUDIED_ANATOMY', tone: 'neutral', curveOffset: 14 },
      { id: 'f2e8', source: 'to_rlen', target: 'to_rarch', label: 'IS_A', tone: 'isa' },
      { id: 'f2e9', source: 'to_rarch', target: 'to_morph', label: 'IS_A', tone: 'isa' },
    ],
    legend: [
      { label: 'PO Anatomy Term', color: '#15803d', kind: 'box' },
      { label: 'TO Trait Term', color: '#047857', kind: 'box' },
      { label: 'Rolled-Up Study', color: '#0f766e', kind: 'box' },
      { label: 'IS_A (Taxonomic)', color: '#15803d', kind: 'solid-line' },
      { label: 'PART_OF (Mereological)', color: '#0d9488', kind: 'dashed-line' },
    ],
  },

  {
    id: 'fig3-epigenomics-de-dm-intersection',
    figureNumber: 3,
    shortTitle: 'Transcriptomics × CG/CHG/CHH Methylation',
    question: 'When does spaceflight DNA methylation (CG/CHG/CHH) actually align with transcriptional changes?',
    subtitle: 'Strict Directional Separation of Promoter, Gene-Body, and Transposable-Element DMRs',
    summary:
      'Plant epigenomes use three distinct cytosine contexts (CG, CHG, CHH) with opposite functional outcomes across promoters, exons, and transposable elements (TEs). SPOKE-PlantLab never collapses opposite signs—allowing clean detection of canonical promoter silencing, promoter demethylation activation, and TE derepression.',
    takeaways: [
      'Regime A (Canonical Repression): Promoter CHH hypermethylation (+0.34 Δβ, q=0.004) at AT1G73590 (PIN1) pairs with transcriptional downregulation (-1.42 log2FC).',
      'Regime B (Promoter Activation): Promoter CG hypomethylation (-0.29 Δβ, q=0.009) at AT4G25810 (XTH23) pairs with strong cell-wall upregulation (+2.34 log2FC).',
      'Regime C (TE Derepression): Adjacent transposable-element CHG hypomethylation (-0.31 Δβ, in_te=true) near AT3G12580 (HSP70) coincides with stress activation (+3.18 log2FC).',
    ],
    figureCaption:
      'Figure 3. Multi-omics intersection of WGBS differential methylation (MEASURED_DIFFERENTIAL_METHYLATION_ASmMR: HYPER violet, HYPO sky) with DESeq2 differential expression (UP teal, DOWN crimson) partitioned by sequence context (CG/CHG/CHH) and genomic feature.',
    mcpTool: 'plant_epigenomics_dmrs(contexts=["CG","CHG","CHH"], in_promoter=True, max_q_value=0.05)',
    cypher: `MATCH (a1:Assay)-[dm:MEASURED_DIFFERENTIAL_METHYLATION_ASmMR]->(mr:MethylationRegion)-[:MAPS_TO_GENE]->(g:Gene)
MATCH (a2:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
WHERE dm.q_value <= 0.05 AND de.adj_p_value <= 0.1
RETURN g.identifier AS gene, mr.context AS context,
       mr.in_promoter AS promoter, mr.in_te AS te,
       dm.direction AS dm_dir, dm.delta_beta AS delta_beta,
       de.direction AS de_dir, de.log2fc AS log2fc;`,
    width: 960,
    height: 460,
    zones: [
      { label: 'Paired Multi-Omics Assays', x: 20, y: 22, w: 195, h: 416, tint: 'slate' },
      { label: 'WGBS MethylationRegion (CG / CHG / CHH)', x: 255, y: 22, w: 325, h: 416, tint: 'violet' },
      { label: 'Directional Transcriptional Outcome', x: 625, y: 22, w: 315, h: 416, tint: 'teal' },
    ],
    nodes: [
      { id: 'a_wgbs', label: 'OSD-37 WGBS', sublabel: 'Whole-Genome Bisulfite', kind: 'assay', x: 118, y: 124, w: 162, h: 48, detail: 'Single-base resolution CG, CHG, and CHH methylation profiling.' },
      { id: 'a_rnaseq', label: 'OSD-37 / OSD-120', sublabel: 'Paired RNA-Seq (DESeq2)', kind: 'assay', x: 118, y: 334, w: 162, h: 48, detail: 'Matched spaceflight vs. ground-control differential expression.' },

      { id: 'dmr_chh', label: 'Chr1:27.658Mb · CHH', sublabel: 'in_promoter=true · ▲ HYPER +0.34', kind: 'dmr', x: 418, y: 96, w: 264, h: 52, detail: 'RdDM-associated CHH hypermethylation in the PIN1 promoter (q=0.004).' },
      { id: 'dmr_cg', label: 'Chr4:13.128Mb · CG', sublabel: 'in_promoter=true · ▼ HYPO -0.29', kind: 'dmr', x: 418, y: 228, w: 264, h: 52, detail: 'Promoter CG hypomethylation associated with XTH23 activation (q=0.009).' },
      { id: 'dmr_chg', label: 'Chr3:4.019Mb · CHG', sublabel: 'in_te=true (Gypsy) · ▼ HYPO -0.31', kind: 'dmr', x: 418, y: 362, w: 264, h: 52, detail: 'Transposable-element CHG demethylation flanking HSP70 locus (q=0.012).' },

      { id: 'out_pin1', label: 'PIN1 (AT1G73590)', sublabel: '▼ DOWN -1.42 · Promoter Silencing', kind: 'gene', x: 782, y: 96, w: 254, h: 52, detail: 'Canonical discordant methylation-expression silencing pattern.' },
      { id: 'out_xth23', label: 'XTH23 (AT4G25810)', sublabel: '▲ UP +2.34 · Promoter Demethylation', kind: 'gene', x: 782, y: 228, w: 254, h: 52, detail: 'Loss of promoter CG methylation accompanies cell-wall loosening.' },
      { id: 'out_hsp70', label: 'HSP70 (AT3G12580)', sublabel: '▲ UP +3.18 · TE Derepression', kind: 'gene', x: 782, y: 362, w: 254, h: 52, detail: 'Adjacent TE CHG hypomethylation aligns with heat-shock induction.' },
    ],
    edges: [
      { id: 'f3e1', source: 'a_wgbs', target: 'dmr_chh', label: 'HYPER +0.34', tone: 'hyper', curveOffset: -10 },
      { id: 'f3e2', source: 'a_wgbs', target: 'dmr_cg', label: 'HYPO -0.29', tone: 'hypo', curveOffset: 8 },
      { id: 'f3e3', source: 'a_wgbs', target: 'dmr_chg', label: 'HYPO -0.31', tone: 'hypo', curveOffset: 24 },
      { id: 'f3e4', source: 'dmr_chh', target: 'out_pin1', label: 'MAPS_TO_GENE', tone: 'hyper' },
      { id: 'f3e5', source: 'dmr_cg', target: 'out_xth23', label: 'MAPS_TO_GENE', tone: 'hypo' },
      { id: 'f3e6', source: 'dmr_chg', target: 'out_hsp70', label: 'MAPS_TO_GENE', tone: 'hypo' },
      { id: 'f3e7', source: 'a_rnaseq', target: 'out_pin1', label: 'DE DOWN -1.42', tone: 'down', dashed: true, curveOffset: -94 },
      { id: 'f3e8', source: 'a_rnaseq', target: 'out_xth23', label: 'DE UP +2.34', tone: 'up', dashed: true, curveOffset: 26 },
      { id: 'f3e9', source: 'a_rnaseq', target: 'out_hsp70', label: 'DE UP +3.18', tone: 'up', dashed: true, curveOffset: 118 },
    ],
    legend: [
      { label: 'WGBS DMR Node', color: '#7c3aed', kind: 'box' },
      { label: 'Target Gene Hub', color: '#0d9488', kind: 'box' },
      { label: 'Hypermethylated (Δβ > 0)', color: '#7c3aed', kind: 'solid-line' },
      { label: 'Hypomethylated (Δβ < 0)', color: '#0369a1', kind: 'solid-line' },
      { label: 'DE Upregulated', color: '#0f766e', kind: 'dashed-line' },
      { label: 'DE Downregulated', color: '#be123c', kind: 'dashed-line' },
    ],
  },

  {
    id: 'fig4-microgravity-vs-hardware',
    figureNumber: 4,
    shortTitle: 'Microgravity vs. Hardware Confounders',
    question: 'Which biological signals are driven by microgravity vs. growth hardware and lighting environments?',
    subtitle: 'PECO & PSO Environmental Factor Partitioning Across BRIC, Veggie, and APH Habitats',
    summary:
      'Spaceflight plant experiments differ sharply in enclosure ventilation, light spectra, and root-zone containment. Explicitly modeling PECO conditions and PSO stress nodes lets investigators factor out dark-canister etiolation (BRIC) and LED photomorphogenesis (Veggie/APH) to isolate the true conserved microgravity core.',
    takeaways: [
      'True Microgravity Core (PECO:0007192): Auxin polarity (PIN1 ▼) and cell-wall remodeling (XTH23 ▲) recur across dark BRIC canisters, Veggie pillows, and closed-loop APH chambers.',
      'Dark-Canister Hardware Confounder (BRIC): Repression of photosystem antenna gene LHCB1 (-1.87 log2FC) is specific to dark BRIC-19 canisters rather than lit Veggie/APH habitats.',
      'Closed-Habitat & LED Regimes (PECO:0007224 / PSO:0000021): Red/blue LED spectra and low convective airflow drive shared oxidative-stress signatures (HSP70 ▲) requiring flight hardware controls.',
    ],
    figureCaption:
      'Figure 4. Separating conserved microgravity-driven molecular signatures from hardware-specific confounders using Plant Experimental Conditions Ontology (PECO) and Plant Stress Ontology (PSO) links.',
    mcpTool: 'plant_phenomics_assays(root_curie="PECO:0007191", max_hops=4, max_adj_p=0.1)',
    cypher: `MATCH (cond)-[:IS_A*0..4]->(root:Condition {identifier: 'PECO:0007191'})
MATCH (s:Study)-[:HAS_CONDITION]->(cond)
MATCH (s)-[:HAS_ASSAY]->(a:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
WHERE de.adj_p_value <= 0.1
RETURN s.hardware AS hardware, cond.identifier AS peco,
       g.identifier AS gene, de.direction AS direction, de.log2fc AS log2fc;`,
    width: 960,
    height: 460,
    zones: [
      { label: 'Flight Hardware & PECO / PSO Regimes', x: 20, y: 22, w: 235, h: 416, tint: 'amber' },
      { label: 'Annotated Spaceflight Studies', x: 295, y: 22, w: 235, h: 416, tint: 'slate' },
      { label: 'Conserved Microgravity Core vs. Confounders', x: 575, y: 22, w: 365, h: 416, tint: 'teal' },
    ],
    nodes: [
      { id: 'hw_bric', label: 'BRIC Canister (Dark)', sublabel: 'PECO:0007192 · Microgravity', kind: 'hardware', x: 138, y: 92, w: 202, h: 48, detail: 'Passive dark Petri-dish flight hardware (etiolated seedlings).' },
      { id: 'hw_veg', label: 'Veggie Open Cabin', sublabel: 'PECO:0007224 · Red/Blue LED', kind: 'peco', x: 138, y: 214, w: 202, h: 48, detail: 'ISS cabin-air LED growth pillows (APEX-03 & VEG-03).' },
      { id: 'hw_aph', label: 'APH Closed Chamber', sublabel: 'PECO:0007192 + CO₂/RH Ctrl', kind: 'peco', x: 138, y: 316, w: 202, h: 48, detail: 'Environmentally controlled Advanced Plant Habitat.' },
      { id: 'pso_ox', label: 'Oxidative Stress', sublabel: 'PSO:0000021 · Hypoxia/ROS', kind: 'pso', x: 138, y: 400, w: 202, h: 44, detail: 'Boundary-layer gas diffusion stress in microgravity.' },

      { id: 'f4_s37', label: 'OSD-37 (BRIC-19)', sublabel: 'A. thaliana · Dark', kind: 'study', x: 412, y: 92, w: 184, h: 46, detail: 'Dark canister seedlings; combines microgravity + dark etiolation.' },
      { id: 'f4_s120', label: 'OSD-120 / OSD-313', sublabel: 'A. thaliana · L. sativa', kind: 'study', x: 412, y: 214, w: 184, h: 46, detail: 'Lit Veggie habitats with active LED photomorphogenesis.' },
      { id: 'f4_s46', label: 'OSD-46 / OSD-218', sublabel: 'B. distachyon · O. sativa', kind: 'study', x: 412, y: 334, w: 184, h: 46, detail: 'Closed-loop APH monocot/dicot habitats.' },

      { id: 'sig_dark', label: 'LHCB1 (AT1G29930)', sublabel: '▼ -1.87 · Hardware-Specific (Dark BRIC)', kind: 'pso', x: 758, y: 92, w: 306, h: 52, detail: 'Light-harvesting complex repression driven by dark BRIC enclosure.' },
      { id: 'sig_core1', label: 'PIN1 / XTH23 Core', sublabel: 'PIN1 ▼ (-1.42/-1.61) · XTH23 ▲ (+2.34/+1.82)', kind: 'gene', x: 758, y: 214, w: 306, h: 56, detail: 'Hardware-invariant microgravity mechanosensing & cell-wall signature.' },
      { id: 'sig_stress', label: 'HSP70 / ROS Module', sublabel: '▲ +3.18 / +2.74 · Shared Flight Stress', kind: 'to', x: 758, y: 344, w: 306, h: 52, detail: 'Co-activated across microgravity & boundary-layer oxidative stress.' },
    ],
    edges: [
      { id: 'f4e1', source: 'hw_bric', target: 'f4_s37', label: 'HAS_CONDITION', tone: 'stress' },
      { id: 'f4e2', source: 'hw_veg', target: 'f4_s120', label: 'HAS_CONDITION', tone: 'stress' },
      { id: 'f4e3', source: 'hw_aph', target: 'f4_s46', label: 'HAS_CONDITION', tone: 'stress' },
      { id: 'f4e4', source: 'pso_ox', target: 'f4_s46', label: 'EXPOSED_TO_STRESS', tone: 'down', dashed: true, curveOffset: 10 },
      { id: 'f4e5', source: 'f4_s37', target: 'sig_dark', label: 'BRIC-only ▼', tone: 'down' },
      { id: 'f4e6', source: 'f4_s37', target: 'sig_core1', label: 'Shared Core', tone: 'up', curveOffset: 14 },
      { id: 'f4e7', source: 'f4_s120', target: 'sig_core1', label: 'Shared Core', tone: 'up' },
      { id: 'f4e8', source: 'f4_s46', target: 'sig_core1', label: 'Shared Core', tone: 'up', curveOffset: -14 },
      { id: 'f4e9', source: 'f4_s46', target: 'sig_stress', label: 'UP +2.74', tone: 'stress' },
    ],
    legend: [
      { label: 'Flight Hardware / PECO', color: '#b45309', kind: 'box' },
      { label: 'PSO Stress / Confounder', color: '#be123c', kind: 'box' },
      { label: 'Microgravity Core', color: '#0d9488', kind: 'box' },
      { label: 'Conserved Microgravity Link', color: '#0f766e', kind: 'solid-line' },
      { label: 'Confounder / Stress Link', color: '#be123c', kind: 'dashed-line' },
    ],
  },

  {
    id: 'fig5-host-microbiome-covariation',
    figureNumber: 5,
    shortTitle: 'Host–Microbiome Co-Variation (16S/ITS)',
    question: 'How do spaceflight host transcriptomic/epigenomic changes co-vary with phyllosphere and rhizosphere microbiome shifts?',
    subtitle: 'Linking Host Organism Metadata (host_taxonomy) with Processed 16S V4 & ITS2 ANCOM-BC2 Shifts',
    summary:
      'Retaining host_organism and host_taxonomy on Study nodes bridges host crop gene expression with phyllosphere (Lactuca sativa, OSD-313) and rhizosphere (Raphanus sativus, OSD-412) microbial community trajectories—separating opportunistic spaceflight-enriched taxa from depleted beneficial symbionts.',
    takeaways: [
      'Phyllosphere (OSD-313, Veggie): Lettuce cell-wall/defense gene upregulation (Lsat_1_v5_gn_4_109120, +1.82) coincides with enrichment of Burkholderia (+1.19), Stenotrophomonas (+1.48), and Fusarium (+1.62) alongside depletion of Methylobacterium (-1.04).',
      'Rhizosphere (OSD-412, APH): Reduced root-zone alpha diversity in spaceflight (Shannon p=0.019; PERMANOVA R²=0.52) reflects enrichment of Stenotrophomonas (+1.54) and Fusarium (+1.44) with loss of beneficial Trichoderma (-1.31) and Bacillus (-0.98).',
      'Enables integrated crew food-safety and bioregenerative life-support risk modeling directly within the plant multi-omics knowledge graph.',
    ],
    figureCaption:
      'Figure 5. Host–microbiome co-variation graph linking crop host_taxonomy, PO anatomical niches, and strictly separated spaceflight-enriched (teal, log2FC > 0) vs. spaceflight-depleted (crimson, log2FC < 0) 16S/ITS taxa (ANCOM-BC2, q ≤ 0.05).',
    mcpTool: 'plant_phenomics_assays(root_curie="PO:0000003", tax_ids=[4236, 3726], max_hops=6)',
    cypher: `MATCH (s:Study)-[:STUDIED_ANATOMY]->(po:Anatomy)
WHERE s.host_taxonomy IN [4236, 3726]
MATCH (s)-[:HAS_ASSAY]->(a:Assay)
OPTIONAL MATCH (a)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(mg:MGene)
RETURN s.identifier AS study, s.host_organism AS host, s.host_taxonomy AS host_taxid,
       po.identifier AS niche_po, a.assay_type AS assay, mg.identifier AS host_gene, de.log2fc;`,
    width: 960,
    height: 460,
    zones: [
      { label: 'Host Crop Microbiome Studies', x: 20, y: 22, w: 215, h: 416, tint: 'slate' },
      { label: 'PO Niche & Host/Amplicon Assays', x: 265, y: 22, w: 235, h: 416, tint: 'indigo' },
      { label: '▲ Enriched in Spaceflight (log2FC > 0)', x: 530, y: 22, w: 410, h: 196, tint: 'teal' },
      { label: '▼ Depleted in Spaceflight (log2FC < 0)', x: 530, y: 242, w: 410, h: 196, tint: 'rose' },
    ],
    nodes: [
      { id: 'm_s313', label: 'OSD-313 (VEG-03)', sublabel: 'host: L. sativa (4236) · Veggie', kind: 'study', x: 128, y: 126, w: 184, h: 52, detail: 'Red Romaine Lettuce phyllosphere RNA-seq + 16S/ITS amplicon study.' },
      { id: 'm_s412', label: 'OSD-412 (APH-02)', sublabel: 'host: R. sativus (3726) · APH', kind: 'study', x: 128, y: 334, w: 184, h: 52, detail: 'Radish rhizosphere 16S V4 & ITS2 amplicon profiling in APH.' },

      { id: 'm_po_leaf', label: 'Phyllosphere (Leaf)', sublabel: 'PO:0025034 · Lsat XTH ▲ +1.82', kind: 'po', x: 382, y: 126, w: 198, h: 52, detail: 'Host leaf niche showing paired cell-wall defense activation.' },
      { id: 'm_po_root', label: 'Rhizosphere (Root)', sublabel: 'PO:0025025 · PERMANOVA R²=0.52', kind: 'po', x: 382, y: 334, w: 198, h: 52, detail: 'Root-zone niche with significant community turnover (p=0.009).' },

      { id: 'tx_burk', label: 'Burkholderia-Caballeronia', sublabel: '16S · Phyllo ▲ +1.19 · Rhizo ▲ +0.96', kind: 'taxon_up', x: 735, y: 74, w: 356, h: 42, detail: 'Consistently enriched in both lettuce leaves and radish roots (q ≤ 0.008).' },
      { id: 'tx_steno', label: 'Stenotrophomonas', sublabel: '16S · Phyllo ▲ +1.48 · Rhizo ▲ +1.54', kind: 'taxon_up', x: 735, y: 128, w: 356, h: 42, detail: 'Opportunistic gammaproteobacterium strongly enriched in spaceflight.' },
      { id: 'tx_fus', label: 'Fusarium (Fungi)', sublabel: 'ITS2 · Phyllo ▲ +1.62 · Rhizo ▲ +1.44', kind: 'taxon_up', x: 735, y: 182, w: 356, h: 42, detail: 'Opportunistic fungal genus elevated across Veggie and APH habitats.' },

      { id: 'tx_meth', label: 'Methylobacterium', sublabel: '16S · Phyllosphere ▼ -1.04 (q=0.011)', kind: 'taxon_down', x: 735, y: 294, w: 356, h: 42, detail: 'Beneficial pink-pigmented phyllosphere commensal depleted in flight.' },
      { id: 'tx_tric', label: 'Trichoderma (Fungi)', sublabel: 'ITS2 · Rhizosphere ▼ -1.31 (q=0.005)', kind: 'taxon_down', x: 735, y: 348, w: 356, h: 42, detail: 'Beneficial rhizosphere biocontrol fungus strongly depleted in APH.' },
      { id: 'tx_bac', label: 'Bacillus & Pantoea', sublabel: '16S · Rhizosphere ▼ -0.98 / -1.24', kind: 'taxon_down', x: 735, y: 402, w: 356, h: 42, detail: 'Plant growth-promoting root bacteria reduced in spaceflight.' },
    ],
    edges: [
      { id: 'f5e1', source: 'm_s313', target: 'm_po_leaf', label: '16S/ITS + RNA', tone: 'neutral' },
      { id: 'f5e2', source: 'm_s412', target: 'm_po_root', label: '16S V4 + ITS2', tone: 'neutral' },
      { id: 'f5e3', source: 'm_po_leaf', target: 'tx_burk', label: '▲ +1.19', tone: 'up', curveOffset: -12 },
      { id: 'f5e4', source: 'm_po_leaf', target: 'tx_steno', label: '▲ +1.48', tone: 'up' },
      { id: 'f5e5', source: 'm_po_leaf', target: 'tx_fus', label: '▲ +1.62', tone: 'up', curveOffset: 12 },
      { id: 'f5e6', source: 'm_po_leaf', target: 'tx_meth', label: '▼ -1.04', tone: 'down', curveOffset: 22 },
      { id: 'f5e7', source: 'm_po_root', target: 'tx_steno', label: '▲ +1.54', tone: 'up', dashed: true, curveOffset: -36 },
      { id: 'f5e8', source: 'm_po_root', target: 'tx_tric', label: '▼ -1.31', tone: 'down' },
      { id: 'f5e9', source: 'm_po_root', target: 'tx_bac', label: '▼ -0.98', tone: 'down', curveOffset: 14 },
    ],
    legend: [
      { label: 'Microbiome Study', color: '#0f766e', kind: 'box' },
      { label: 'PO Anatomical Niche', color: '#15803d', kind: 'box' },
      { label: 'Enriched in FLT (log2FC > 0)', color: '#0f766e', kind: 'solid-line' },
      { label: 'Depleted in FLT (log2FC < 0)', color: '#be123c', kind: 'solid-line' },
      { label: 'Cross-Niche Shared Shift', color: '#0f766e', kind: 'dashed-line' },
    ],
  },
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function computeEdgePath(
  src: ExampleGraphNode,
  dst: ExampleGraphNode,
  curveOffset = 0
): { d: string; midX: number; midY: number } {
  const srcW = (src.w ?? 160) / 2;
  const srcH = (src.h ?? 46) / 2;
  const dstW = (dst.w ?? 160) / 2;
  const dstH = (dst.h ?? 46) / 2;

  const dx = dst.x - src.x;
  const dy = dst.y - src.y;

  let startX = src.x;
  let startY = src.y;
  let endX = dst.x;
  let endY = dst.y;

  if (Math.abs(dx) >= Math.abs(dy)) {
    startX = src.x + (dx >= 0 ? srcW : -srcW);
    endX = dst.x + (dx >= 0 ? -dstW - 4 : dstW + 4);
  } else {
    startY = src.y + (dy >= 0 ? srcH : -srcH);
    endY = dst.y + (dy >= 0 ? -dstH - 4 : dstH + 4);
  }

  const ctrlX = (startX + endX) / 2;
  const ctrlY = (startY + endY) / 2 + curveOffset;

  const midX = 0.25 * startX + 0.5 * ctrlX + 0.25 * endX;
  const midY = 0.25 * startY + 0.5 * ctrlY + 0.25 * endY;

  return {
    d: `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
    midX,
    midY,
  };
}

/**
 * Generates a standalone, white-paper publication-ready vector SVG (for journals, Illustrator,
 * Inkscape, LaTeX, or 300 DPI PNG rasterization) with figure header, legend, and FAIR attribution.
 */
export function buildPublicationSvgString(example: PublicationExample): string {
  const headerH = 68;
  const footerH = 54;
  const totalW = example.width;
  const totalH = example.height + headerH + footerH;
  const nodeById = new Map(example.nodes.map((n) => [n.id, n]));

  const markerDefs = Object.entries(EDGE_TONE_COLOR)
    .map(
      ([tone, color]) =>
        `<marker id="arrow-${tone}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="${color}"/></marker>`
    )
    .join('\n    ');

  const zonesMarkup = example.zones
    .map((z) => {
      const style = ZONE_TINT_STYLES[z.tint];
      return `
    <g>
      <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="8" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1.2"/>
      <text x="${z.x + 12}" y="${z.y + 18}" font-family="IBM Plex Sans, -apple-system, BlinkMacSystemFont, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.4" fill="${style.title}">${escapeXml(z.label.toUpperCase())}</text>
    </g>`;
    })
    .join('');

  const edgesMarkup = example.edges
    .map((edge) => {
      const src = nodeById.get(edge.source);
      const dst = nodeById.get(edge.target);
      if (!src || !dst) return '';
      const color = EDGE_TONE_COLOR[edge.tone];
      const { d, midX, midY } = computeEdgePath(src, dst, edge.curveOffset ?? 0);
      const labelY = midY + (edge.labelOffsetY ?? 0);
      const pillW = Math.max(46, edge.label.length * 5.8 + 10);
      return `
    <g>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="2" ${edge.dashed ? 'stroke-dasharray="6 4"' : ''} marker-end="url(#arrow-${edge.tone})"/>
      <rect x="${(midX - pillW / 2).toFixed(1)}" y="${(labelY - 8.5).toFixed(1)}" width="${pillW.toFixed(1)}" height="16" rx="3" fill="#ffffff" stroke="${color}" stroke-opacity="0.35" stroke-width="0.8"/>
      <text x="${midX.toFixed(1)}" y="${(labelY + 3).toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" font-weight="600" fill="${color}">${escapeXml(edge.label)}</text>
    </g>`;
    })
    .join('');

  const nodesMarkup = example.nodes
    .map((node) => {
      const style = NODE_STYLE_MAP[node.kind];
      const w = node.w ?? 160;
      const h = node.h ?? 46;
      const rx = node.kind === 'orthogroup' ? 12 : node.kind === 'gene' || node.kind === 'mgene' ? 20 : 6;
      const left = node.x - w / 2;
      const top = node.y - h / 2;
      return `
    <g>
      <rect x="${left.toFixed(1)}" y="${top.toFixed(1)}" width="${w}" height="${h}" rx="${rx}" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1.8"/>
      <text x="${node.x}" y="${(node.sublabel ? node.y - 3 : node.y + 4).toFixed(1)}" text-anchor="middle" font-family="IBM Plex Sans, -apple-system, BlinkMacSystemFont, sans-serif" font-size="11.5" font-weight="700" fill="${style.text}">${escapeXml(node.label)}</text>
      ${
        node.sublabel
          ? `<text x="${node.x}" y="${(node.y + 12).toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.2" fill="${style.subtext}">${escapeXml(node.sublabel)}</text>`
          : ''
      }
    </g>`;
    })
    .join('');

  let legendCursorX = 22;
  const legendMarkup = example.legend
    .map((item) => {
      const startX = legendCursorX;
      const itemWidth = item.label.length * 6.2 + 34;
      legendCursorX += itemWidth;
      const swatch =
        item.kind === 'box'
          ? `<rect x="${startX}" y="12" width="11" height="11" rx="2" fill="${item.color}"/>`
          : `<line x1="${startX}" y1="17.5" x2="${startX + 16}" y2="17.5" stroke="${item.color}" stroke-width="2.4" ${item.kind === 'dashed-line' ? 'stroke-dasharray="4 2.5"' : ''}/>`;
      const textX = item.kind === 'box' ? startX + 16 : startX + 21;
      return `${swatch}<text x="${textX}" y="21" font-family="IBM Plex Sans, sans-serif" font-size="10" font-weight="500" fill="#334155">${escapeXml(item.label)}</text>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <defs>
    ${markerDefs}
  </defs>
  <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#ffffff"/>
  <rect x="0" y="0" width="${totalW}" height="${headerH}" fill="#f8fafc"/>
  <line x1="0" y1="${headerH}" x2="${totalW}" y2="${headerH}" stroke="#e2e8f0" stroke-width="1"/>
  <text x="22" y="26" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#0f766e">SPOKE-PLANTLAB · FIGURE ${example.figureNumber}</text>
  <text x="22" y="48" font-family="IBM Plex Sans, -apple-system, BlinkMacSystemFont, sans-serif" font-size="15" font-weight="700" fill="#0f172a">${escapeXml(example.subtitle)}</text>

  <g transform="translate(0, ${headerH})">
    ${zonesMarkup}
    ${edgesMarkup}
    ${nodesMarkup}
  </g>

  <g transform="translate(0, ${headerH + example.height})">
    <line x1="0" y1="0" x2="${totalW}" y2="0" stroke="#e2e8f0" stroke-width="1"/>
    ${legendMarkup}
    <text x="${totalW - 22}" y="42" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9" fill="#64748b">SPOKE-PlantLab &amp; mcp-plantlab · R. J. Barker (ORCID 0000-0001-5681-9857) · BSD-3-Clause</text>
  </g>
</svg>
`;
}

export function buildExampleGraphJson(example: PublicationExample): string {
  return JSON.stringify(
    {
      schema: 'spoke-plantlab-example-graph/v1',
      figure: example.figureNumber,
      id: example.id,
      question: example.question,
      subtitle: example.subtitle,
      caption: example.figureCaption,
      mcp_tool: example.mcpTool,
      cypher_query: example.cypher,
      attribution: {
        author: 'Richard J. Barker',
        orcid: '0000-0001-5681-9857',
        affiliation: 'Purdue University',
        license: 'BSD-3-Clause',
      },
      elements: {
        nodes: example.nodes,
        edges: example.edges,
      },
    },
    null,
    2
  );
}
