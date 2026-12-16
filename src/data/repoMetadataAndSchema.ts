export interface RepoFileSpec {
  path: string;
  category: 'FAIR Metadata' | 'Config Tables' | 'Neo4j Schema' | 'Python ETL' | 'MCP Server' | 'Docs & CI';
  language: 'json' | 'yaml' | 'toml' | 'tsv' | 'cypher' | 'python' | 'html' | 'makefile' | 'text';
  summary: string;
  content: string;
}

export const METADATA_AND_SCHEMA_FILES: RepoFileSpec[] = [
  {
    path: '.zenodo.json',
    category: 'FAIR Metadata',
    language: 'json',
    summary: 'Zenodo DOI webhook metadata overriding GitHub release defaults with ORCID, BSD-3-Clause, and provenance.',
    content: `{
  "title": "SPOKE-Plant-GeneLab: A FAIR Multi-Omics Knowledge Graph for Spaceflight Plant and Crop Biology",
  "upload_type": "software",
  "license": "BSD-3-Clause",
  "creators": [
    {
      "name": "Barker, Richard J.",
      "affiliation": "Purdue University",
      "orcid": "0000-0001-5681-9857"
    }
  ],
  "keywords": [
    "NASA OSDR",
    "GeneLab",
    "Knowledge Graph",
    "Astrobotany",
    "Space Biology",
    "Plant Ontology",
    "Multi-Omics",
    "FAIR Data",
    "MCP"
  ],
  "related_identifiers": [
    {
      "identifier": "https://github.com/BaranziniLab/spoke_genelab",
      "relation": "isDerivedFrom",
      "scheme": "url"
    },
    {
      "identifier": "https://github.com/sbl-sdsc/mcp-genelab",
      "relation": "isDerivedFrom",
      "scheme": "url"
    }
  ]
}
`,
  },
  {
    path: 'CITATION.cff',
    category: 'FAIR Metadata',
    language: 'yaml',
    summary: 'Citation File Format v1.2.0 synchronized with .zenodo.json for GitHub citation & BibTeX export.',
    content: `cff-version: 1.2.0
message: "If you use spoke-plantlab or mcp-plantlab in your research, please cite this software."
title: "SPOKE-Plant-GeneLab: A FAIR Multi-Omics Knowledge Graph and MCP Server for Spaceflight Plant and Crop Biology"
version: 0.1.0
date-released: 2026-12-16
license: BSD-3-Clause
authors:
  - family-names: Barker
    given-names: Richard J.
    affiliation: Purdue University
    orcid: "https://orcid.org/0000-0001-5681-9857"
keywords:
  - NASA OSDR
  - GeneLab
  - Knowledge Graph
  - Astrobotany
  - Plant Ontology
  - Multi-Omics
  - FAIR Data
  - Model Context Protocol
references:
  - type: software
    title: "spoke_genelab"
    repository-code: "https://github.com/BaranziniLab/spoke_genelab"
  - type: software
    title: "mcp-genelab"
    repository-code: "https://github.com/sbl-sdsc/mcp-genelab"
`,
  },
  {
    path: 'LICENSE',
    category: 'FAIR Metadata',
    language: 'text',
    summary: 'SPDX BSD-3-Clause license header preserving upstream BaranziniLab attribution and Purdue additions.',
    content: `SPDX-License-Identifier: BSD-3-Clause

Copyright (c) 2026, Richard J. Barker, Purdue University (ORCID: 0000-0001-5681-9857)
Derived from BaranziniLab/spoke_genelab and sbl-sdsc/mcp-genelab.

Licensed under the 3-Clause BSD License.
See https://opensource.org/license/bsd-3-clause for the full license text.
`,
  },
  {
    path: 'pyproject.toml',
    category: 'FAIR Metadata',
    language: 'toml',
    summary: 'Python 3.12+ build configuration pinning Neo4j, MCP, HTTPX, Pydantic, Polars, and Pytest dependencies.',
    content: `[build-system]
requires = ["hatchling>=1.25.0"]
build-backend = "hatchling.build"

[project]
name = "spoke-plantlab"
version = "0.1.0"
description = "FAIR plant and crop multi-omics knowledge graph builder and read-only MCP server derived from SPOKE-GeneLab."
readme = "README.md"
license = { text = "BSD-3-Clause" }
requires-python = ">=3.12"
authors = [
  { name = "Richard J. Barker", email = "Dr.Richard.Barker@gmail.com" }
]
keywords = ["NASA OSDR", "Plant Ontology", "Knowledge Graph", "Neo4j", "MCP", "FAIR"]
dependencies = [
  "httpx>=0.28.0",
  "mcp>=1.6.0",
  "neo4j>=5.27.0",
  "polars>=1.19.0",
  "pydantic>=2.10.0",
  "pyyaml>=6.0.2",
  "rdflib>=7.1.1"
]

[project.optional-dependencies]
dev = [
  "cffconvert>=2.0.0",
  "mypy>=1.14.0",
  "pytest>=8.3.4",
  "ruff>=0.9.0"
]

[project.scripts]
spoke-plantlab-obo = "kg_builder.ontologies.load_obo_ontologies:main"
spoke-plantlab-osdr = "kg_builder.ingest_osdr_plants:main"
spoke-plantlab-pages = "kg_builder.scripts.export_pages_graph:main"
mcp-plantlab = "mcp_plantlab.server:main"

[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-q"
`,
  },
  {
    path: 'Makefile',
    category: 'FAIR Metadata',
    language: 'makefile',
    summary: 'Deterministic one-command build orchestrating OBO parsing, OSDR ETL, Pages export, and offline tests.',
    content: `.PHONY: all ontologies ingest pages test validate-fair

PYTHON ?= python3

all: ontologies ingest pages test

ontologies:
\t$(PYTHON) -m kg_builder.ontologies.load_obo_ontologies --out-dir dist/neo4j_import/ontologies

ingest:
\t$(PYTHON) -m kg_builder.ingest_osdr_plants --config-dir config --out-dir dist/neo4j_import/osdr

pages:
\t$(PYTHON) -m kg_builder.scripts.export_pages_graph --import-dir dist/neo4j_import --out-file docs/assets/graph-preview.json

test:
\tpytest tests/test_schema_and_fair.py

validate-fair:
\t$(PYTHON) -c "import json, yaml; json.load(open('.zenodo.json')); yaml.safe_load(open('CITATION.cff')); print('FAIR metadata OK')"
`,
  },
  {
    path: 'ro-crate-metadata.json',
    category: 'FAIR Metadata',
    language: 'json',
    summary: 'RO-Crate 1.1 dataset descriptor enabling direct R/Python (DESeq2, WGCNA, TOAST2) ingestion without Neo4j.',
    content: `{
  "@context": "https://w3id.org/ro/crate/1.1/context",
  "@graph": [
    {
      "@type": "CreativeWork",
      "@id": "ro-crate-metadata.json",
      "conformsTo": { "@id": "https://w3id.org/ro/crate/1.1" },
      "about": { "@id": "./" }
    },
    {
      "@type": "Dataset",
      "@id": "./",
      "name": "SPOKE-Plant-GeneLab Knowledge Graph Release Bundle",
      "description": "FAIR Neo4j bulk-import tables, Parquet/TSV edge lists, OBO Foundry PURL mappings, and SHA-256 provenance manifest for spaceflight plant multi-omics.",
      "license": "https://opensource.org/licenses/BSD-3-Clause",
      "author": { "@id": "https://orcid.org/0000-0001-5681-9857" },
      "hasPart": [
        { "@id": "config/plant_taxa_whitelist.tsv" },
        { "@id": "config/po_peco_mapping.tsv" },
        { "@id": "config/orthology_plaza_v5.tsv" },
        { "@id": "kg/v0.1.0/metadata/schema.json" },
        { "@id": "fair_manifest_sha256.json" }
      ]
    },
    {
      "@type": "Person",
      "@id": "https://orcid.org/0000-0001-5681-9857",
      "name": "Richard J. Barker",
      "affiliation": "Purdue University"
    }
  ]
}
`,
  },
  {
    path: 'config/plant_taxa_whitelist.tsv',
    category: 'Config Tables',
    language: 'tsv',
    summary: '11-species spaceflight plant & crop NCBI Taxonomy whitelist with genome assembly and host-microbiome flag.',
    content: `ncbi_taxid\tscientific_name\tcommon_name\treference_genome\tplaza_code\tmicrobiome_host_supported
3702\tArabidopsis thaliana\tThale cress\tTAIR10/Araport11\tath\ttrue
15368\tBrachypodium distachyon\tPurple false brome\tBdistachyon_314_v3.1\tbdi\ttrue
4530\tOryza sativa\tRice\tIRGSP-1.0\tosa\ttrue
4081\tSolanum lycopersicum\tTomato\tSL4.0\tsly\ttrue
3711\tBrassica rapa\tField mustard\tBrapa_3.0\tbra\ttrue
4236\tLactuca sativa\tLettuce\tLsat_Salinas_v8\tlsa\ttrue
4565\tTriticum aestivum\tBread wheat\tIWGSC_RefSeq_v2.1\ttae\ttrue
4577\tZea mays\tMaize\tZm-B73-REFERENCE-NAM-5.0\tzma\ttrue
3847\tGlycine max\tSoybean\tWm82.a4.v1\tgma\ttrue
4072\tCapsicum annuum\tChile pepper\tUCD10Xv1.1\tcan\ttrue
3726\tRaphanus sativus\tRadish\tRs1.0\trsa\ttrue
`,
  },
  {
    path: 'config/po_peco_mapping.tsv',
    category: 'Config Tables',
    language: 'tsv',
    summary: 'OSDR ISA-Tab factor/material string crosswalk to persistent OBO Foundry PURL IRIs (PO, PECO, TO, PSO).',
    content: `osdr_raw_term\tontology\tcurie\tlabel\tpersistent_iri
root tip\tPO\tPO:0000025\troot tip\thttp://purl.obolibrary.org/obo/PO_0000025
root cap\tPO\tPO:0020123\troot cap\thttp://purl.obolibrary.org/obo/PO_0020123
primary root\tPO\tPO:0020127\tprimary root\thttp://purl.obolibrary.org/obo/PO_0020127
root system\tPO\tPO:0025025\troot system\thttp://purl.obolibrary.org/obo/PO_0025025
shoot system\tPO\tPO:0009006\tshoot system\thttp://purl.obolibrary.org/obo/PO_0009006
leaf\tPO\tPO:0025034\tleaf\thttp://purl.obolibrary.org/obo/PO_0025034
hypocotyl\tPO\tPO:0020100\thypocotyl\thttp://purl.obolibrary.org/obo/PO_0020100
seed\tPO\tPO:0009010\tseed\thttp://purl.obolibrary.org/obo/PO_0009010
BRIC\tPECO\tPECO:0007192\tspaceflight microgravity (BRIC/Veggie/APH)\thttp://purl.obolibrary.org/obo/PECO_0007192
Veggie\tPECO\tPECO:0007192\tspaceflight microgravity (BRIC/Veggie/APH)\thttp://purl.obolibrary.org/obo/PECO_0007192
APH\tPECO\tPECO:0007192\tspaceflight microgravity (BRIC/Veggie/APH)\thttp://purl.obolibrary.org/obo/PECO_0007192
clinostat\tPECO\tPECO:0007195\tsimulated microgravity (RPM/clinostat)\thttp://purl.obolibrary.org/obo/PECO_0007195
RPM\tPECO\tPECO:0007195\tsimulated microgravity (RPM/clinostat)\thttp://purl.obolibrary.org/obo/PECO_0007195
red/blue LED\tPECO\tPECO:0007224\tred/blue LED light regime\thttp://purl.obolibrary.org/obo/PECO_0007224
hypomagnetic\tPECO\tPECO:0007268\thypomagnetic field exposure\thttp://purl.obolibrary.org/obo/PECO_0007268
root length\tTO\tTO:0000227\troot length\thttp://purl.obolibrary.org/obo/TO_0000227
Fv/Fm\tTO\tTO:0000299\tphotosynthetic efficiency\thttp://purl.obolibrary.org/obo/TO_0000299
oxidative stress\tPSO\tPSO:0000021\toxidative & cell-wall remodeling stress\thttp://purl.obolibrary.org/obo/PSO_0000021
`,
  },
  {
    path: 'config/orthology_plaza_v5.tsv',
    category: 'Config Tables',
    language: 'tsv',
    summary: 'PLAZA 5.0 crop-to-Arabidopsis (TAIR10/Araport11) orthology and Orthogroup lookup table.',
    content: `orthogroup_id\ttair_id\tsymbol\tcrop_gene_id\tncbi_taxid\tspecies_name\tconfidence
HOM05M000142\tAT1G73590\tPIN1\tBradi1g45020\t15368\tBrachypodium distachyon\t0.98
HOM05M000142\tAT1G73590\tPIN1\tOs02g0743400\t4530\tOryza sativa\t0.97
HOM05M000142\tAT1G73590\tPIN1\tSolyc03g118740.3\t4081\tSolanum lycopersicum\t0.96
HOM05M000891\tAT4G25810\tXTH23\tBraA09g015210.3C\t3711\tBrassica rapa\t0.99
HOM05M000891\tAT4G25810\tXTH23\tLsat_1_v5_gn_4_109120\t4236\tLactuca sativa\t0.93
HOM05M000891\tAT4G25810\tXTH23\tTraesCS2A02G141200\t4565\tTriticum aestivum\t0.91
HOM05M001204\tAT1G29930\tCAB1\tZm00001eb071890\t4577\tZea mays\t0.95
HOM05M001204\tAT1G29930\tCAB1\tOs01g0600900\t4530\tOryza sativa\t0.97
HOM05M000419\tAT3G12580\tHSP70\tGlyma.09G073600\t3847\tGlycine max\t0.98
HOM05M000419\tAT3G12580\tHSP70\tBradi2g04120\t15368\tBrachypodium distachyon\t0.96
HOM05M002310\tAT1G01010\tNAC001\tCA01g04120\t4072\tCapsicum annuum\t0.92
HOM05M002310\tAT1G01010\tNAC001\tRsa1.0_00421.1_g00008\t3726\tRaphanus sativus\t0.95
`,
  },
  {
    path: 'kg_builder/schema/01_constraints_and_indexes.cypher',
    category: 'Neo4j Schema',
    language: 'cypher',
    summary: 'Neo4j 5.x uniqueness constraints and composite indexes preserving mcp-genelab label compatibility.',
    content: `// SPOKE-PlantLab Neo4j 5.x Constraints & Indexes
// Preserves sbl-sdsc/mcp-genelab labels (Study, Mission, Assay, MGene, Gene, Anatomy, CellType)
// while anchoring Gene to TAIR10/Araport11 and Anatomy/Condition/Trait/Stress to OBO PURL IRIs.

CREATE CONSTRAINT study_identifier_unique IF NOT EXISTS
FOR (s:Study) REQUIRE s.identifier IS UNIQUE;

CREATE CONSTRAINT mission_identifier_unique IF NOT EXISTS
FOR (m:Mission) REQUIRE m.identifier IS UNIQUE;

CREATE CONSTRAINT assay_identifier_unique IF NOT EXISTS
FOR (a:Assay) REQUIRE a.identifier IS UNIQUE;

CREATE CONSTRAINT gene_tair_unique IF NOT EXISTS
FOR (g:Gene) REQUIRE g.identifier IS UNIQUE;

CREATE CONSTRAINT mgene_identifier_unique IF NOT EXISTS
FOR (mg:MGene) REQUIRE mg.identifier IS UNIQUE;

CREATE CONSTRAINT orthogroup_identifier_unique IF NOT EXISTS
FOR (og:Orthogroup) REQUIRE og.identifier IS UNIQUE;

CREATE CONSTRAINT anatomy_curie_unique IF NOT EXISTS
FOR (an:Anatomy) REQUIRE an.identifier IS UNIQUE;

CREATE CONSTRAINT condition_curie_unique IF NOT EXISTS
FOR (c:Condition) REQUIRE c.identifier IS UNIQUE;

CREATE CONSTRAINT trait_curie_unique IF NOT EXISTS
FOR (t:Trait) REQUIRE t.identifier IS UNIQUE;

CREATE CONSTRAINT stress_curie_unique IF NOT EXISTS
FOR (st:Stress) REQUIRE st.identifier IS UNIQUE;

CREATE CONSTRAINT methylation_region_unique IF NOT EXISTS
FOR (mr:MethylationRegion) REQUIRE mr.identifier IS UNIQUE;

CREATE INDEX study_host_taxonomy_idx IF NOT EXISTS
FOR (s:Study) ON (s.host_taxonomy, s.host_organism);

CREATE INDEX obo_iri_anatomy_idx IF NOT EXISTS
FOR (an:Anatomy) ON (an.iri);

CREATE INDEX obo_iri_condition_idx IF NOT EXISTS
FOR (c:Condition) ON (c.iri);

CREATE INDEX dmr_context_feature_idx IF NOT EXISTS
FOR (mr:MethylationRegion) ON (mr.context, mr.in_promoter, mr.in_te);
`,
  },
  {
    path: 'kg_builder/schema/02_seed_ontologies.cypher',
    category: 'Neo4j Schema',
    language: 'cypher',
    summary: 'Seeds core PO, TO, PECO, and PSO OBO Foundry nodes and IS_A / PART_OF hierarchy edges.',
    content: `// Seed core Plant Ontology (PO), Plant Experimental Conditions (PECO),
// Plant Trait Ontology (TO), and Plant Stress Ontology (PSO) hierarchy.

UNWIND [
  {curie: 'PO:0000003', label: 'whole plant', iri: 'http://purl.obolibrary.org/obo/PO_0000003'},
  {curie: 'PO:0025025', label: 'root system', iri: 'http://purl.obolibrary.org/obo/PO_0025025'},
  {curie: 'PO:0009005', label: 'root', iri: 'http://purl.obolibrary.org/obo/PO_0009005'},
  {curie: 'PO:0020127', label: 'primary root', iri: 'http://purl.obolibrary.org/obo/PO_0020127'},
  {curie: 'PO:0000025', label: 'root tip', iri: 'http://purl.obolibrary.org/obo/PO_0000025'},
  {curie: 'PO:0020123', label: 'root cap', iri: 'http://purl.obolibrary.org/obo/PO_0020123'},
  {curie: 'PO:0009006', label: 'shoot system', iri: 'http://purl.obolibrary.org/obo/PO_0009006'},
  {curie: 'PO:0025034', label: 'leaf', iri: 'http://purl.obolibrary.org/obo/PO_0025034'},
  {curie: 'PO:0020100', label: 'hypocotyl', iri: 'http://purl.obolibrary.org/obo/PO_0020100'},
  {curie: 'PO:0009010', label: 'seed', iri: 'http://purl.obolibrary.org/obo/PO_0009010'}
] AS po
MERGE (a:Anatomy {identifier: po.curie})
SET a.name = po.label, a.iri = po.iri, a.ontology = 'PO';

MATCH (rc:Anatomy {identifier: 'PO:0020123'}), (rt:Anatomy {identifier: 'PO:0000025'})
MERGE (rc)-[:PART_OF]->(rt);

MATCH (rt:Anatomy {identifier: 'PO:0000025'}), (pr:Anatomy {identifier: 'PO:0020127'})
MERGE (rt)-[:PART_OF]->(pr);

MATCH (pr:Anatomy {identifier: 'PO:0020127'}), (r:Anatomy {identifier: 'PO:0009005'})
MERGE (pr)-[:IS_A]->(r);

MATCH (r:Anatomy {identifier: 'PO:0009005'}), (rs:Anatomy {identifier: 'PO:0025025'})
MERGE (r)-[:PART_OF]->(rs);

MATCH (rs:Anatomy {identifier: 'PO:0025025'}), (wp:Anatomy {identifier: 'PO:0000003'})
MERGE (rs)-[:PART_OF]->(wp);

MATCH (lf:Anatomy {identifier: 'PO:0025034'}), (sh:Anatomy {identifier: 'PO:0009006'})
MERGE (lf)-[:PART_OF]->(sh);

MATCH (hy:Anatomy {identifier: 'PO:0020100'}), (sh:Anatomy {identifier: 'PO:0009006'})
MERGE (hy)-[:PART_OF]->(sh);

MATCH (sh:Anatomy {identifier: 'PO:0009006'}), (wp:Anatomy {identifier: 'PO:0000003'})
MERGE (sh)-[:PART_OF]->(wp);
`,
  },
  {
    path: 'kg/v0.1.0/metadata/schema.json',
    category: 'Neo4j Schema',
    language: 'json',
    summary: 'Versioned node & relationship metadata definition for SPOKE-Plant-GeneLab v0.1.0.',
    content: `{
  "schema_version": "0.1.0",
  "derived_from": "BaranziniLab/spoke_genelab",
  "canonical_gene_hub": "TAIR10/Araport11 (Arabidopsis thaliana, TaxID: 3702)",
  "orthology_reference": "PLAZA 5.0 (IN_ORTHOGROUP_PGiOG)",
  "ontologies": ["PO", "TO", "PECO", "PSO"],
  "species_whitelist_taxids": [3702, 15368, 4530, 4081, 3711, 4236, 4565, 4577, 3847, 4072, 3726],
  "nodes": {
    "Study": ["identifier", "title", "tax_id", "host_organism", "host_taxonomy", "hardware"],
    "Mission": ["identifier", "name", "flight_program"],
    "Assay": ["identifier", "assay_type", "technology", "tax_id"],
    "Gene": ["identifier", "symbol", "tair_locus", "pathway"],
    "MGene": ["identifier", "species_tax_id", "gene_id"],
    "Orthogroup": ["identifier", "plaza_version", "pathway"],
    "Anatomy": ["identifier", "name", "iri", "ontology"],
    "Condition": ["identifier", "name", "iri", "ontology"],
    "Trait": ["identifier", "name", "iri", "ontology"],
    "Stress": ["identifier", "name", "iri", "ontology"],
    "MethylationRegion": ["identifier", "context", "chromosome", "start", "end", "in_promoter", "in_exon", "in_intron", "in_te"]
  },
  "relationships": {
    "MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG": {
      "properties": ["log2fc", "adj_p_value", "direction"],
      "constraints": "adj_p_value <= 0.1; direction strictly UP or DOWN"
    },
    "MEASURED_DIFFERENTIAL_METHYLATION_ASmMR": {
      "properties": ["delta_beta", "q_value", "context", "direction"],
      "constraints": "context in [CG, CHG, CHH]; direction strictly HYPER or HYPO"
    },
    "IN_ORTHOGROUP_PGiOG": {
      "from": ["Gene", "MGene"],
      "to": ["Orthogroup"]
    },
    "IS_A": { "from": ["Anatomy", "Condition", "Trait", "Stress"], "to": ["Anatomy", "Condition", "Trait", "Stress"] },
    "PART_OF": { "from": ["Anatomy"], "to": ["Anatomy"] }
  }
}
`,
  },
  {
    path: '.github/workflows/ci-fair-and-tests.yml',
    category: 'Docs & CI',
    language: 'yaml',
    summary: 'GitHub Actions CI validating CITATION.cff, .zenodo.json, and offline pytest schema/FAIR suite.',
    content: `name: CI FAIR Metadata & Offline Tests

on:
  push:
    branches: [main]
  pull_request:

jobs:
  fair-and-pytest:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - name: Install package and dev dependencies
        run: pip install -e ".[dev]"
      - name: Validate CITATION.cff
        run: cffconvert --validate
      - name: Validate .zenodo.json schema
        run: |
          python -c "
          import json
          meta = json.load(open('.zenodo.json', encoding='utf-8'))
          assert meta['license'] == 'BSD-3-Clause'
          assert any(c.get('orcid') == '0000-0001-5681-9857' for c in meta['creators'])
          print('.zenodo.json validated successfully')
          "
      - name: Run offline pytest suite
        run: pytest tests/test_schema_and_fair.py -v
`,
  },
  {
    path: '.github/workflows/deploy-pages.yml',
    category: 'Docs & CI',
    language: 'yaml',
    summary: 'GitHub Actions workflow regenerating graph-preview.json and deploying static docs/ to GitHub Pages.',
    content: `name: Deploy SPOKE-PlantLab Explorer to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build-and-deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - name: Export preview graph JSON
        run: python -m kg_builder.scripts.export_pages_graph --out-file docs/assets/graph-preview.json
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: docs
      - id: deployment
        uses: actions/deploy-pages@v4
`,
  },
];
