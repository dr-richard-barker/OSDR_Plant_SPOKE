import { useMemo, useState } from 'react';
import { Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  GRAPH_EDGES,
  GRAPH_NODES,
  traverseOboDescendants,
  traversePoToHierarchy,
  validateReadOnlyCypher,
} from '../data/plantGraphData';

type McpToolId = 'hierarchy' | 'phenomics' | 'epigenomics' | 'intersection' | 'writeguard';

const WRITE_GUARD_PRESETS = [
  {
    label: 'Safe: PO hierarchy rollup (READ)',
    query: `MATCH (root:Anatomy {identifier: 'PO:0025025'})\nMATCH (term)-[:IS_A|PART_OF*0..6]->(root)\nMATCH (s:Study)-[:STUDIED_ANATOMY]->(term)\nRETURN s.identifier, term.identifier, term.iri LIMIT 25;`,
  },
  {
    label: 'Blocked: MERGE mutation attempt',
    query: `MERGE (g:Gene {identifier: 'TAIR:AT1G01010'})\nSET g.pathway = 'unauthorized_edit'\nRETURN g;`,
  },
  {
    label: 'Blocked: DETACH DELETE attempt',
    query: `MATCH (s:Study {identifier: 'OSD-37'})\nDETACH DELETE s;`,
  },
];

export function McpToolSimulator() {
  const [activeTool, setActiveTool] = useState<McpToolId>('hierarchy');

  // Hierarchy traversal parameters (traverse_po_to_hierarchy)
  const [hierCurie, setHierCurie] = useState('PO:0025025');
  const [hierHops, setHierHops] = useState(6);
  const [hierDirection, setHierDirection] = useState<'descendants' | 'ancestors'>('descendants');
  const [hierIncludePartOf, setHierIncludePartOf] = useState(true);

  // Phenomics parameters
  const [rootCurie, setRootCurie] = useState('PO:0025025');
  const [hops, setHops] = useState(4);

  // Epigenomics parameters
  const [epiContexts, setEpiContexts] = useState<Record<'CG' | 'CHG' | 'CHH', boolean>>({
    CG: true,
    CHG: true,
    CHH: true,
  });
  const [epiPromoter, setEpiPromoter] = useState<'any' | 'true' | 'false'>('any');
  const [epiTe, setEpiTe] = useState<'any' | 'true' | 'false'>('any');

  // Orthogroup DE x DM Intersection
  const [orthogroupId, setOrthogroupId] = useState('PLAZA5:HOM05M000142');

  // Write-guard tester
  const [cypherDraft, setCypherDraft] = useState(WRITE_GUARD_PRESETS[0].query);

  const phenomicsOutput = useMemo(() => {
    const descendants = traverseOboDescendants(rootCurie, hops);
    const matchedNodeIds = new Set(descendants.map((d) => `obo:${d.curie}`));
    const nodeById = new Map(GRAPH_NODES.map((n) => [n.id, n]));

    const studyIds = new Set<string>();
    const studyToTerm = new Map<string, { curie: string; iri?: string }>();
    for (const e of GRAPH_EDGES) {
      if (
        (e.type === 'STUDIED_ANATOMY' ||
          e.type === 'HAS_CONDITION' ||
          e.type === 'MEASURED_TRAIT' ||
          e.type === 'EXPOSED_TO_STRESS') &&
        matchedNodeIds.has(e.target)
      ) {
        studyIds.add(e.source);
        const tNode = nodeById.get(e.target);
        if (tNode) studyToTerm.set(e.source, { curie: tNode.identifier, iri: tNode.iri });
      }
    }

    const assayToStudy = new Map<string, string>();
    for (const e of GRAPH_EDGES) {
      if (e.type === 'HAS_ASSAY' && studyIds.has(e.source)) {
        assayToStudy.set(e.target, e.source);
      }
    }

    const geneToOg = new Map<string, string>();
    for (const e of GRAPH_EDGES) {
      if (e.type === 'IN_ORTHOGROUP_PGiOG') {
        const ogNode = nodeById.get(e.target);
        if (ogNode) geneToOg.set(e.source, ogNode.identifier);
      }
    }

    const upregulated: Array<Record<string, unknown>> = [];
    const downregulated: Array<Record<string, unknown>> = [];

    for (const e of GRAPH_EDGES) {
      if (e.type === 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG' && assayToStudy.has(e.source)) {
        const studyId = assayToStudy.get(e.source)!;
        const studyNode = nodeById.get(studyId);
        const geneNode = nodeById.get(e.target);
        const term = studyToTerm.get(studyId);
        const row = {
          study_id: studyNode?.identifier,
          host_organism: studyNode?.hostOrganism,
          host_taxonomy: studyNode?.hostTaxonomy,
          matched_curie: term?.curie,
          matched_iri: term?.iri,
          gene_id: geneNode?.identifier,
          orthogroup_id: geneToOg.get(e.target) ?? null,
          log2fc: e.log2fc,
          adj_p_value: e.adj_p_value,
          direction: e.de_direction,
        };
        if (e.de_direction === 'UP') upregulated.push(row);
        else downregulated.push(row);
      }
    }

    const generatedCypher = `MATCH (root {identifier: '${rootCurie}'})
MATCH (term)-[:IS_A|PART_OF*0..${hops}]->(root)
MATCH (s:Study)-[:STUDIED_ANATOMY|HAS_CONDITION|MEASURED_TRAIT]->(term)
MATCH (s)-[:HAS_ASSAY]->(a:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
WHERE de.adj_p_value <= 0.1
OPTIONAL MATCH (g)-[:IN_ORTHOGROUP_PGiOG]->(og:Orthogroup)
RETURN s.identifier, term.identifier, term.iri, g.identifier, og.identifier, de.log2fc, de.adj_p_value, de.direction`;

    return {
      cypher: generatedCypher,
      response: {
        tool: 'plant_phenomics_assays',
        routing: 'RoutingControl.READ',
        root_curie: rootCurie,
        traversal_hops: hops,
        expanded_terms: descendants.map((d) => ({ curie: d.curie, name: d.name, hop: d.hop })),
        upregulated_count: upregulated.length,
        downregulated_count: downregulated.length,
        upregulated,
        downregulated,
      },
    };
  }, [rootCurie, hops]);

  const epigenomicsOutput = useMemo(() => {
    const activeCtx = (['CG', 'CHG', 'CHH'] as const).filter((c) => epiContexts[c]);
    const nodeById = new Map(GRAPH_NODES.map((n) => [n.id, n]));
    const dmrToGene = new Map<string, string>();
    for (const e of GRAPH_EDGES) {
      if (e.type === 'MAPS_TO_GENE') {
        dmrToGene.set(e.source, nodeById.get(e.target)?.identifier ?? e.target);
      }
    }

    const hypermethylated: Array<Record<string, unknown>> = [];
    const hypomethylated: Array<Record<string, unknown>> = [];

    for (const e of GRAPH_EDGES) {
      if (e.type !== 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR') continue;
      if (!e.context || !activeCtx.includes(e.context)) continue;
      const dmrNode = nodeById.get(e.target);
      if (!dmrNode) continue;
      if (epiPromoter !== 'any' && String(dmrNode.in_promoter) !== epiPromoter) continue;
      if (epiTe !== 'any' && String(dmrNode.in_te) !== epiTe) continue;

      const row = {
        assay_id: nodeById.get(e.source)?.identifier,
        dmr_id: dmrNode.identifier,
        context: dmrNode.context,
        in_promoter: dmrNode.in_promoter,
        in_exon: dmrNode.in_exon,
        in_intron: dmrNode.in_intron,
        in_te: dmrNode.in_te,
        delta_beta: e.delta_beta,
        q_value: e.q_value,
        direction: e.dm_direction,
        target_gene: dmrToGene.get(e.target) ?? null,
      };
      if (e.dm_direction === 'HYPER') hypermethylated.push(row);
      else hypomethylated.push(row);
    }

    const generatedCypher = `MATCH (s:Study)-[:HAS_ASSAY]->(a:Assay)-[dm:MEASURED_DIFFERENTIAL_METHYLATION_ASmMR]->(mr:MethylationRegion)
WHERE mr.context IN [${activeCtx.map((c) => `'${c}'`).join(', ')}]
  AND dm.q_value <= 0.05${epiPromoter !== 'any' ? `\n  AND mr.in_promoter = ${epiPromoter}` : ''}${epiTe !== 'any' ? `\n  AND mr.in_te = ${epiTe}` : ''}
OPTIONAL MATCH (mr)-[:MAPS_TO_GENE]->(g)
RETURN a.identifier, mr.identifier, mr.context, mr.in_promoter, mr.in_te, dm.delta_beta, dm.direction, g.identifier`;

    return {
      cypher: generatedCypher,
      response: {
        tool: 'plant_epigenomics_dmrs',
        routing: 'RoutingControl.READ',
        contexts: activeCtx,
        filters: { in_promoter: epiPromoter, in_te: epiTe },
        hypermethylated_count: hypermethylated.length,
        hypomethylated_count: hypomethylated.length,
        hypermethylated,
        hypomethylated,
      },
    };
  }, [epiContexts, epiPromoter, epiTe]);

  const intersectionOutput = useMemo(() => {
    const nodeById = new Map(GRAPH_NODES.map((n) => [n.id, n]));
    const ogNode = GRAPH_NODES.find((n) => n.identifier === orthogroupId);
    const memberIds = new Set<string>();
    if (ogNode) {
      for (const e of GRAPH_EDGES) {
        if (e.type === 'IN_ORTHOGROUP_PGiOG' && e.target === ogNode.id) {
          memberIds.add(e.source);
        }
      }
    }

    const quadrants = {
      up_de_hyper_dm: [] as Array<Record<string, unknown>>,
      up_de_hypo_dm: [] as Array<Record<string, unknown>>,
      down_de_hyper_dm: [] as Array<Record<string, unknown>>,
      down_de_hypo_dm: [] as Array<Record<string, unknown>>,
    };

    for (const geneId of memberIds) {
      const deList = GRAPH_EDGES.filter(
        (e) => e.type === 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG' && e.target === geneId
      );
      const dmrLinks = GRAPH_EDGES.filter(
        (e) => e.type === 'MAPS_TO_GENE' && e.target === geneId
      );
      for (const de of deList) {
        for (const link of dmrLinks) {
          const dm = GRAPH_EDGES.find(
            (e) => e.type === 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR' && e.target === link.source
          );
          if (!dm) continue;
          const dmrNode = nodeById.get(link.source);
          const geneNode = nodeById.get(geneId);
          const entry = {
            gene_id: geneNode?.identifier,
            species: geneNode?.speciesName,
            log2fc: de.log2fc,
            de_direction: de.de_direction,
            dmr_id: dmrNode?.identifier,
            context: dmrNode?.context,
            in_promoter: dmrNode?.in_promoter,
            in_te: dmrNode?.in_te,
            delta_beta: dm.delta_beta,
            dm_direction: dm.dm_direction,
          };
          const key = `${de.de_direction === 'UP' ? 'up_de' : 'down_de'}_${
            dm.dm_direction === 'HYPER' ? 'hyper_dm' : 'hypo_dm'
          }` as keyof typeof quadrants;
          quadrants[key].push(entry);
        }
      }
    }

    const generatedCypher = `MATCH (og:Orthogroup {identifier: '${orthogroupId}'})
MATCH (g)-[:IN_ORTHOGROUP_PGiOG]->(og)
MATCH (a1:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
MATCH (a2:Assay)-[dm:MEASURED_DIFFERENTIAL_METHYLATION_ASmMR]->(mr:MethylationRegion)-[:MAPS_TO_GENE]->(g)
WHERE de.adj_p_value <= 0.1 AND dm.q_value <= 0.05
RETURN g.identifier, de.log2fc, de.direction, mr.context, mr.in_promoter, dm.delta_beta, dm.direction`;

    return {
      cypher: generatedCypher,
      response: {
        tool: 'plant_orthogroup_de_dm_intersection',
        routing: 'RoutingControl.READ',
        orthogroup_id: orthogroupId,
        member_genes: Array.from(memberIds).map((id) => nodeById.get(id)?.identifier),
        quadrants,
      },
    };
  }, [orthogroupId]);

  const hierarchyOutput = useMemo(() => {
    const result = traversePoToHierarchy(hierCurie, {
      maxHops: hierHops,
      direction: hierDirection,
      ontologies: ['PO', 'TO'],
      includePartOf: hierIncludePartOf,
    });
    const relClause = hierIncludePartOf ? 'IS_A|PART_OF' : 'IS_A';
    const pathPattern =
      hierDirection === 'descendants'
        ? `(term)-[:${relClause}*0..${hierHops}]->(root)`
        : `(root)-[:${relClause}*0..${hierHops}]->(term)`;
    const cypher = `MATCH (root)
WHERE (root:Anatomy OR root:Trait)
  AND (root.identifier = '${hierCurie}' OR root.iri = '${result.root_iri}')
MATCH path = ${pathPattern}
WHERE (term:Anatomy OR term:Trait)
  AND term.ontology IN ['PO', 'TO']
WITH term, path ORDER BY length(path) ASC
WITH term, head(collect(path)) AS shortest_path
RETURN
  term.identifier AS curie,
  term.name AS name,
  term.iri AS iri,
  term.ontology AS ontology,
  length(shortest_path) AS min_hops,
  [rel IN relationships(shortest_path) | type(rel)] AS relation_path
ORDER BY min_hops ASC, curie ASC`;

    return {
      cypher,
      response: {
        tool: 'traverse_po_to_hierarchy',
        routing: 'RoutingControl.READ',
        ...result,
      },
    };
  }, [hierCurie, hierHops, hierDirection, hierIncludePartOf]);

  const writeGuardCheck = useMemo(() => validateReadOnlyCypher(cypherDraft), [cypherDraft]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-6">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              MCP-PlantLab Read-Only Tool Console
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
              Execute specialist phenomics, epigenomics, and orthogroup intersection tools over the
              local graph with strict Neo4j Bolt RoutingControl.READ and regex write-guard enforcement.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500">
            Transports: STDIO · Streamable HTTP · Read-Only Guard Active
          </div>
        </header>

        {/* Tool Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(
            [
              ['hierarchy', 'traverse_po_to_hierarchy'],
              ['phenomics', 'plant_phenomics_assays'],
              ['epigenomics', 'plant_epigenomics_dmrs'],
              ['intersection', 'orthogroup_de_dm_intersection'],
              ['writeguard', 'cypher_write_guard'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTool(id)}
              className={`px-3.5 py-2 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTool === id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Main 2-Column Tool Runner */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Parameter Controls */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            {activeTool === 'hierarchy' && (
              <>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Recursive PO &amp; TO Hierarchy Traversal
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Executes mcp_plantlab/tools/plant_phenomics.py::traverse_po_to_hierarchy using
                    bounded Neo4j variable-length paths (-[:IS_A|PART_OF*0..6]-&gt;).
                  </p>
                </div>
                <div className="space-y-2">
                  <label htmlFor="hier-curie" className="block text-xs font-semibold text-slate-700">
                    root_curie (PO or TO)
                  </label>
                  <select
                    id="hier-curie"
                    value={hierCurie}
                    onChange={(e) => setHierCurie(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-md bg-white"
                  >
                    <option value="PO:0025025">PO:0025025 (root system)</option>
                    <option value="PO:0020123">PO:0020123 (root cap — best for ancestors)</option>
                    <option value="PO:0000025">PO:0000025 (root tip)</option>
                    <option value="PO:0009006">PO:0009006 (shoot system)</option>
                    <option value="PO:0000003">PO:0000003 (whole plant)</option>
                    <option value="TO:0000387">TO:0000387 (plant morphology trait)</option>
                    <option value="TO:0000227">TO:0000227 (root length)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['descendants', 'ancestors'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setHierDirection(dir)}
                      className={`py-2 text-xs font-mono font-medium rounded-md border transition-colors cursor-pointer ${
                        hierDirection === dir
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">max_hops (clamped 0..6)</span>
                    <span className="font-mono tabular-nums text-teal-700">{hierHops}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={hierHops}
                    onChange={(e) => setHierHops(Number(e.target.value))}
                    className="w-full accent-teal-700 cursor-pointer"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hierIncludePartOf}
                    onChange={(e) => setHierIncludePartOf(e.target.checked)}
                    className="accent-teal-700 rounded"
                  />
                  Include PART_OF edges (IS_A|PART_OF)
                </label>
                <div className="pt-3 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Generated Read-Only Cypher
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-[11px] font-mono overflow-x-auto leading-relaxed">
                    {hierarchyOutput.cypher}
                  </pre>
                </div>
              </>
            )}

            {activeTool === 'phenomics' && (
              <>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Phenomics Hierarchy Rollup Tool
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Traverses bounded -[:IS_A|PART_OF*0..6]-&gt; edges from PO, TO, or PECO root terms
                    and returns strictly separated upregulated and downregulated DE sets.
                  </p>
                </div>
                <div className="space-y-2">
                  <label htmlFor="mcp-root-curie" className="block text-xs font-semibold text-slate-700">
                    root_curie
                  </label>
                  <select
                    id="mcp-root-curie"
                    value={rootCurie}
                    onChange={(e) => setRootCurie(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-md bg-white"
                  >
                    <option value="PO:0025025">PO:0025025 (root system)</option>
                    <option value="PO:0009006">PO:0009006 (shoot system)</option>
                    <option value="PO:0000003">PO:0000003 (whole plant)</option>
                    <option value="PECO:0007191">PECO:0007191 (gravity environment exposure)</option>
                    <option value="TO:0000387">TO:0000387 (plant morphology trait)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">max_hops (clamped 0..6)</span>
                    <span className="font-mono tabular-nums text-teal-700">{hops}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={hops}
                    onChange={(e) => setHops(Number(e.target.value))}
                    className="w-full accent-teal-700 cursor-pointer"
                  />
                </div>
                <div className="pt-3 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Generated Read-Only Cypher
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-[11px] font-mono overflow-x-auto leading-relaxed">
                    {phenomicsOutput.cypher}
                  </pre>
                </div>
              </>
            )}

            {activeTool === 'epigenomics' && (
              <>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Epigenomics CG / CHG / CHH DMR Tool
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Filters WGBS/RRBS MethylationRegion nodes by sequence context and promoter/TE
                    annotations while keeping hypermethylated and hypomethylated loci strictly separate.
                  </p>
                </div>
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-slate-700">contexts</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['CG', 'CHG', 'CHH'] as const).map((ctx) => (
                      <button
                        key={ctx}
                        type="button"
                        onClick={() =>
                          setEpiContexts((prev) => ({ ...prev, [ctx]: !prev[ctx] }))
                        }
                        className={`py-2 text-xs font-mono font-medium rounded-md border cursor-pointer ${
                          epiContexts[ctx]
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-300'
                        }`}
                      >
                        {ctx}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="epi-promoter" className="block text-xs font-semibold text-slate-700">
                      in_promoter
                    </label>
                    <select
                      id="epi-promoter"
                      value={epiPromoter}
                      onChange={(e) => setEpiPromoter(e.target.value as 'any' | 'true' | 'false')}
                      className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-md bg-white"
                    >
                      <option value="any">null (any)</option>
                      <option value="true">true</option>
                      <option value="false">false</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="epi-te" className="block text-xs font-semibold text-slate-700">
                      in_te
                    </label>
                    <select
                      id="epi-te"
                      value={epiTe}
                      onChange={(e) => setEpiTe(e.target.value as 'any' | 'true' | 'false')}
                      className="w-full h-9 px-2.5 text-xs font-mono border border-slate-300 rounded-md bg-white"
                    >
                      <option value="any">null (any)</option>
                      <option value="true">true</option>
                      <option value="false">false</option>
                    </select>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Generated Read-Only Cypher
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-[11px] font-mono overflow-x-auto leading-relaxed">
                    {epigenomicsOutput.cypher}
                  </pre>
                </div>
              </>
            )}

            {activeTool === 'intersection' && (
              <>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    PLAZA 5.0 Orthogroup DE × DM Intersection
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Intersects differentially expressed genes and overlapping DMRs across Arabidopsis
                    and crop orthologs, partitioning results into four non-mixed directional quadrants.
                  </p>
                </div>
                <div className="space-y-2">
                  <label htmlFor="og-select" className="block text-xs font-semibold text-slate-700">
                    orthogroup_id
                  </label>
                  <select
                    id="og-select"
                    value={orthogroupId}
                    onChange={(e) => setOrthogroupId(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono border border-slate-300 rounded-md bg-white"
                  >
                    <option value="PLAZA5:HOM05M000142">PLAZA5:HOM05M000142 (PIN1 family)</option>
                    <option value="PLAZA5:HOM05M000891">PLAZA5:HOM05M000891 (XTH23 cell wall)</option>
                    <option value="PLAZA5:HOM05M001204">PLAZA5:HOM05M001204 (CAB1 photosynthesis)</option>
                    <option value="PLAZA5:HOM05M000419">PLAZA5:HOM05M000419 (HSP70 chaperone)</option>
                  </select>
                </div>
                <div className="pt-3 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Generated Read-Only Cypher
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-[11px] font-mono overflow-x-auto leading-relaxed">
                    {intersectionOutput.cypher}
                  </pre>
                </div>
              </>
            )}

            {activeTool === 'writeguard' && (
              <>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Neo4j Bolt Read-Only Write-Guard Verifier
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Tests the server regex write-guard before RoutingControl.READ execution. Any
                    CREATE, MERGE, DELETE, DETACH, SET, REMOVE, DROP, or APOC mutation clause is rejected.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WRITE_GUARD_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCypherDraft(preset.query)}
                      className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={6}
                  value={cypherDraft}
                  onChange={(e) => setCypherDraft(e.target.value)}
                  className="w-full p-3 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <div
                  className={`p-3.5 rounded-md border text-xs flex items-start gap-2.5 ${
                    writeGuardCheck.allowed
                      ? 'bg-teal-50 border-teal-200 text-teal-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  {writeGuardCheck.allowed ? (
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-teal-700" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                  )}
                  <div>
                    <div className="font-semibold">
                      {writeGuardCheck.allowed ? 'ALLOWED (RoutingControl.READ)' : 'BLOCKED BY WRITE-GUARD'}
                    </div>
                    <p className="mt-0.5">{writeGuardCheck.reason}</p>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right: Live JSON Tool Response */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <Play className="w-3.5 h-3.5 text-teal-700" />
                MCP JSON Output
              </div>
              <span className="text-xs font-mono text-slate-500">
                Neo4j Bolt · RoutingControl.READ
              </span>
            </div>
            <pre className="p-5 text-xs font-mono text-slate-800 overflow-x-auto max-h-[560px] overflow-y-auto leading-relaxed">
              {JSON.stringify(
                activeTool === 'hierarchy'
                  ? hierarchyOutput.response
                  : activeTool === 'phenomics'
                    ? phenomicsOutput.response
                    : activeTool === 'epigenomics'
                      ? epigenomicsOutput.response
                      : activeTool === 'intersection'
                        ? intersectionOutput.response
                        : writeGuardCheck,
                null,
                2
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
