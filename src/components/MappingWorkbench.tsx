import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  OBO_ONTOLOGY_TERMS,
  ORTHOLOGY_MAPPINGS,
  SPECIES_WHITELIST,
  normalizeOsdrString,
} from '../data/plantGraphData';
import { downloadSingleTextFile } from '../utils/exportRepoZip';

const SAMPLE_QUERIES = [
  'root tip',
  'BRIC',
  'Veggie LED',
  'clinostat',
  'primary root',
  'hypomagnetic',
  'oxidative burst',
];

export function MappingWorkbench() {
  const [speciesSearch, setSpeciesSearch] = useState('');
  const [osdrInput, setOsdrInput] = useState('root tip');
  const [orthologyFilter, setOrthologyFilter] = useState('');

  const filteredSpecies = useMemo(() => {
    const q = speciesSearch.trim().toLowerCase();
    if (!q) return SPECIES_WHITELIST;
    return SPECIES_WHITELIST.filter(
      (s) =>
        s.scientificName.toLowerCase().includes(q) ||
        s.commonName.toLowerCase().includes(q) ||
        String(s.taxId).includes(q) ||
        s.genomeAssembly.toLowerCase().includes(q)
    );
  }, [speciesSearch]);

  const normalizationResult = useMemo(() => normalizeOsdrString(osdrInput), [osdrInput]);

  const filteredOrthology = useMemo(() => {
    const q = orthologyFilter.trim().toLowerCase();
    if (!q) return ORTHOLOGY_MAPPINGS;
    return ORTHOLOGY_MAPPINGS.filter(
      (m) =>
        m.tairId.toLowerCase().includes(q) ||
        m.symbol.toLowerCase().includes(q) ||
        m.orthogroupId.toLowerCase().includes(q) ||
        m.cropGeneId.toLowerCase().includes(q) ||
        m.speciesName.toLowerCase().includes(q) ||
        m.pathway.toLowerCase().includes(q)
    );
  }, [orthologyFilter]);

  const handleExportTaxaTsv = () => {
    const header =
      'ncbi_taxid\tscientific_name\tcommon_name\treference_genome\tplaza_code\tmicrobiome_host_supported';
    const rows = SPECIES_WHITELIST.map(
      (s) =>
        `${s.taxId}\t${s.scientificName}\t${s.commonName}\t${s.genomeAssembly}\t${s.plazaCode}\t${s.microbiomeHostSupported}`
    );
    downloadSingleTextFile('plant_taxa_whitelist.tsv', [header, ...rows].join('\n') + '\n');
  };

  const handleExportOrthologyTsv = () => {
    const header = 'orthogroup_id\ttair_id\tsymbol\tcrop_gene_id\tncbi_taxid\tspecies_name\tconfidence';
    const rows = ORTHOLOGY_MAPPINGS.map(
      (m) =>
        `${m.orthogroupId}\t${m.tairId}\t${m.symbol}\t${m.cropGeneId}\t${m.speciesTaxId}\t${m.speciesName}\t${m.confidence}`
    );
    downloadSingleTextFile('orthology_plaza_v5.tsv', [header, ...rows].join('\n') + '\n');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-10">
        {/* Intro Strip */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Plant Taxonomy, OBO Ontology &amp; TAIR10 Orthology Refactor
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
              Replaces mammalian spoke_genelab assumptions with 11 spaceflight plant/crop NCBI TaxIDs,
              OBO Foundry persistent PURL IRIs (PO, TO, PECO, PSO), and PLAZA 5.0 Orthogroups anchored
              to Arabidopsis thaliana TAIR10/Araport11 Gene hubs.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
            11 Taxa · {OBO_ONTOLOGY_TERMS.length} OBO Terms · {ORTHOLOGY_MAPPINGS.length} Orthologs
          </div>
        </header>

        {/* Section 1: Interactive OSDR -> OBO PURL Normalizer */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                01. OSDR ISA-Tab Term to OBO Foundry PURL Resolver
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Test raw OSDR factor or material strings (hardware, anatomical structures, traits, stress)
                against the PO / PECO / TO / PSO crosswalk and inspect IS_A / PART_OF lineage.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={osdrInput}
                onChange={(e) => setOsdrInput(e.target.value)}
                placeholder="Type an OSDR tissue, hardware, or stress string (e.g., BRIC, root tip, clinostat)..."
                className="w-full h-10 pl-9 pr-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SAMPLE_QUERIES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setOsdrInput(sample)}
                  className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    osdrInput.toLowerCase() === sample.toLowerCase()
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
            {normalizationResult.matches.length === 0 ? (
              <div className="p-4 text-xs text-slate-500">
                No OBO Foundry term matched &ldquo;{osdrInput}&rdquo;. Try a structure (leaf, root cap,
                seed) or hardware term (BRIC, Veggie, APH, RPM, hypomagnetic).
              </div>
            ) : (
              normalizationResult.matches.map(({ term, matchedOn, ancestors }) => (
                <div key={term.curie} className="p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span className="font-semibold text-teal-700">{term.curie}</span>
                      <span aria-hidden="true">·</span>
                      <span>{term.ontology}</span>
                      <span aria-hidden="true">·</span>
                      <span>Matched {matchedOn}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{term.name}</div>
                    <p className="text-xs text-slate-600">{term.definition}</p>
                    <div className="text-xs font-mono text-slate-500 break-all">{term.iri}</div>
                  </div>
                  <div className="lg:w-[360px] shrink-0 bg-slate-50 border border-slate-200 rounded p-3">
                    <div className="text-[11px] font-semibold text-slate-600 mb-1">
                      Ancestor Lineage (IS_A / PART_OF)
                    </div>
                    {ancestors.length === 0 ? (
                      <div className="text-xs font-mono text-slate-500">Ontology root node</div>
                    ) : (
                      <div className="space-y-1 font-mono text-xs text-slate-800">
                        {ancestors.map((hop, idx) => (
                          <div key={`${term.curie}-${idx}`}>{hop}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Section 2: 11-Species Whitelist & Taxonomy Registry */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                02. Species Whitelist &amp; Host-Microbiome Taxonomy Registry
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Retains host_organism and host_taxonomy on Study nodes for phyllosphere and rhizosphere
                16S/ITS amplicon compatibility.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={speciesSearch}
                onChange={(e) => setSpeciesSearch(e.target.value)}
                placeholder="Filter species or TaxID..."
                className="h-9 px-3 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={handleExportTaxaTsv}
                className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export TSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-4 font-medium">NCBI TaxID</th>
                  <th className="py-2 pr-4 font-medium">Scientific Name</th>
                  <th className="py-2 pr-4 font-medium">Common Name</th>
                  <th className="py-2 pr-4 font-medium">Reference Genome</th>
                  <th className="py-2 pr-4 font-medium">PLAZA Code</th>
                  <th className="py-2 pr-4 font-medium">Category</th>
                  <th className="py-2 font-medium">16S/ITS Host</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSpecies.map((sp) => (
                  <tr key={sp.taxId} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-mono tabular-nums font-semibold text-teal-700">
                      {sp.taxId}
                    </td>
                    <td className="py-2.5 pr-4 font-medium italic text-slate-900">
                      {sp.scientificName}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{sp.commonName}</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-700">{sp.genomeAssembly}</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">{sp.plazaCode}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{sp.role}</td>
                    <td className="py-2.5 font-mono text-slate-700">
                      {sp.microbiomeHostSupported ? 'host_taxonomy enabled' : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 3: PLAZA 5.0 Orthology Hub Pivot (MGene -> TAIR10 Gene) */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                03. PLAZA 5.0 Orthogroup &amp; TAIR10/Araport11 Gene Hub Pivot
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Preserves plant-specific pathways (cell wall biosynthesis, photosynthesis, auxin polarity,
                statolith signaling) by anchoring crop MGenes to TAIR AGI loci and IN_ORTHOGROUP_PGiOG.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={orthologyFilter}
                onChange={(e) => setOrthologyFilter(e.target.value)}
                placeholder="Filter TAIR, crop gene, or pathway..."
                className="h-9 px-3 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={handleExportOrthologyTsv}
                className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export TSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-4 font-medium">PLAZA 5.0 Orthogroup</th>
                  <th className="py-2 pr-4 font-medium">TAIR10 Hub (Gene)</th>
                  <th className="py-2 pr-4 font-medium">Crop MGene</th>
                  <th className="py-2 pr-4 font-medium">Crop Species</th>
                  <th className="py-2 pr-4 font-medium">Plant Pathway</th>
                  <th className="py-2 font-medium text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrthology.map((row) => (
                  <tr key={`${row.orthogroupId}-${row.cropGeneId}`} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-mono text-indigo-700">{row.orthogroupId}</td>
                    <td className="py-2.5 pr-4 font-mono text-teal-800 font-medium">
                      {row.tairId} ({row.symbol})
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-900">{row.cropGeneId}</td>
                    <td className="py-2.5 pr-4 italic text-slate-700">{row.speciesName}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{row.pathway}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {row.confidence.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
