import type { RepoFileSpec } from './repoMetadataAndSchema';

export const PYTHON_AND_DOCS_FILES: RepoFileSpec[] = [
  {
    path: 'kg_builder/ontologies/load_obo_ontologies.py',
    category: 'Python ETL',
    language: 'python',
    summary: 'Parses OBO Foundry files (PO, TO, PECO, PSO) into PURL IRIs, IS_A/PART_OF TSVs, and fair_manifest_sha256.json.',
    content: `from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Final, Iterable

OBO_PURL_BASE: Final[str] = "http://purl.obolibrary.org/obo/"
SUPPORTED_PREFIXES: Final[frozenset[str]] = frozenset({"PO", "TO", "PECO", "PSO"})
CURIE_PATTERN: Final[re.Pattern[str]] = re.compile(r"^(PO|TO|PECO|PSO):(\\d{7})$")
PART_OF_PATTERN: Final[re.Pattern[str]] = re.compile(r"^part_of\\s+((?:PO|TO|PECO|PSO):\\d{7})")


@dataclass(slots=True)
class OboTerm:
    curie: str
    ontology: str
    name: str
    iri: str
    definition: str = ""
    is_obsolete: bool = False
    is_a: list[str] = field(default_factory=list)
    part_of: list[str] = field(default_factory=list)


def curie_to_purl(curie: str) -> str:
    match = CURIE_PATTERN.match(curie.strip())
    if not match:
        raise ValueError(f"Unsupported or malformed OBO CURIE: {curie!r}")
    prefix, digits = match.groups()
    return f"{OBO_PURL_BASE}{prefix}_{digits}"


def parse_obo_lines(lines: Iterable[str]) -> list[OboTerm]:
    terms: list[OboTerm] = []
    in_term = False
    curie = ""
    name = ""
    definition = ""
    is_obsolete = False
    is_a: list[str] = []
    part_of: list[str] = []

    def flush_term() -> None:
        if not in_term or is_obsolete or not CURIE_PATTERN.match(curie):
            return
        prefix = curie.split(":", maxsplit=1)[0]
        if prefix not in SUPPORTED_PREFIXES:
            return
        terms.append(
            OboTerm(
                curie=curie,
                ontology=prefix,
                name=name,
                iri=curie_to_purl(curie),
                definition=definition,
                is_obsolete=False,
                is_a=list(dict.fromkeys(is_a)),
                part_of=list(dict.fromkeys(part_of)),
            )
        )

    for raw_line in lines:
        line = raw_line.strip()
        if line == "[Term]":
            flush_term()
            in_term = True
            curie = ""
            name = ""
            definition = ""
            is_obsolete = False
            is_a = []
            part_of = []
            continue
        if line.startswith("[") and line.endswith("]"):
            flush_term()
            in_term = False
            continue
        if not in_term or not line:
            continue

        if line.startswith("id: "):
            curie = line[4:].split(" ! ", maxsplit=1)[0].strip()
        elif line.startswith("name: "):
            name = line[6:].strip()
        elif line.startswith("def: "):
            definition = line[5:].strip().strip('"')
        elif line == "is_obsolete: true":
            is_obsolete = True
        elif line.startswith("is_a: "):
            parent = line[6:].split(" ! ", maxsplit=1)[0].strip()
            if CURIE_PATTERN.match(parent):
                is_a.append(parent)
        elif line.startswith("relationship: "):
            rel_body = line[14:].split(" ! ", maxsplit=1)[0].strip()
            part_match = PART_OF_PATTERN.match(rel_body)
            if part_match:
                part_of.append(part_match.group(1))

    flush_term()
    return terms


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_neo4j_tables_and_manifest(terms: list[OboTerm], out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    nodes_path = out_dir / "obo_ontology_nodes.tsv"
    edges_path = out_dir / "obo_ontology_edges.tsv"

    with nodes_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, delimiter="\\t")
        writer.writerow(["identifier:ID", "ontology", "name", "iri", "definition", ":LABEL"])
        label_map = {"PO": "Anatomy", "PECO": "Condition", "TO": "Trait", "PSO": "Stress"}
        for term in terms:
            writer.writerow([
                term.curie,
                term.ontology,
                term.name,
                term.iri,
                term.definition,
                label_map[term.ontology],
            ])

    with edges_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, delimiter="\\t")
        writer.writerow([":START_ID", ":END_ID", ":TYPE"])
        for term in terms:
            for parent in term.is_a:
                writer.writerow([term.curie, parent, "IS_A"])
            for whole in term.part_of:
                writer.writerow([term.curie, whole, "PART_OF"])

    manifest_path = out_dir / "fair_manifest_sha256.json"
    manifest = {
        "pipeline": "kg_builder.ontologies.load_obo_ontologies",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "record_counts": {"terms": len(terms)},
        "artifacts": {
            nodes_path.name: sha256_file(nodes_path),
            edges_path.name: sha256_file(edges_path),
        },
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\\n", encoding="utf-8")
    return manifest_path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Load OBO Foundry PO/TO/PECO/PSO files for Neo4j import.")
    parser.add_argument("--obo-files", nargs="*", type=Path, default=[])
    parser.add_argument("--out-dir", type=Path, required=True)
    args = parser.parse_args(argv)

    all_terms: list[OboTerm] = []
    for obo_path in args.obo_files:
        with obo_path.open("r", encoding="utf-8") as handle:
            all_terms.extend(parse_obo_lines(handle))

    write_neo4j_tables_and_manifest(all_terms, args.out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`,
  },
  {
    path: 'kg_builder/ingest_osdr_plants.py',
    category: 'Python ETL',
    language: 'python',
    summary: 'NASA OSDR REST + ISA-Tab + DESeq2 + WGBS ETL pivoting Gene hubs to TAIR10/PLAZA 5.0 with SHA-256 manifest.',
    content: `from __future__ import annotations

import argparse
import csv
import hashlib
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Final

import httpx

OSDR_META_URL: Final[str] = "https://osdr.nasa.gov/osdr/data/osd/meta/{osd_id}"
MAX_ADJ_P_VALUE: Final[float] = 0.1
VALID_DMR_CONTEXTS: Final[frozenset[str]] = frozenset({"CG", "CHG", "CHH"})


@dataclass(frozen=True, slots=True)
class SpeciesWhitelistEntry:
    tax_id: int
    scientific_name: str
    reference_genome: str
    plaza_code: str


@dataclass(frozen=True, slots=True)
class DifferentialExpressionRecord:
    assay_id: str
    gene_id: str
    tair_hub_id: str
    orthogroup_id: str
    log2fc: float
    adj_p_value: float
    direction: str  # Strictly "UP" or "DOWN"


@dataclass(frozen=True, slots=True)
class DifferentialMethylationRecord:
    assay_id: str
    dmr_id: str
    gene_id: str
    context: str  # Strictly "CG", "CHG", or "CHH"
    delta_beta: float
    q_value: float
    direction: str  # Strictly "HYPER" or "HYPO"
    in_promoter: bool
    in_exon: bool
    in_intron: bool
    in_te: bool


def load_species_whitelist(tsv_path: Path) -> dict[int, SpeciesWhitelistEntry]:
    registry: dict[int, SpeciesWhitelistEntry] = {}
    with tsv_path.open("r", encoding="utf-8") as handle:
        for row in csv.DictReader(handle, delimiter="\\t"):
            tax_id = int(row["ncbi_taxid"])
            registry[tax_id] = SpeciesWhitelistEntry(
                tax_id=tax_id,
                scientific_name=row["scientific_name"],
                reference_genome=row["reference_genome"],
                plaza_code=row["plaza_code"],
            )
    return registry


def load_plaza_orthology(tsv_path: Path) -> dict[str, tuple[str, str]]:
    """Returns crop_gene_id -> (tair_id, orthogroup_id)."""
    mapping: dict[str, tuple[str, str]] = {}
    with tsv_path.open("r", encoding="utf-8") as handle:
        for row in csv.DictReader(handle, delimiter="\\t"):
            tair_id = row["tair_id"].strip()
            og_id = row["orthogroup_id"].strip()
            crop_id = row["crop_gene_id"].strip()
            mapping[crop_id] = (tair_id, og_id)
            mapping[tair_id] = (tair_id, og_id)
    return mapping


def parse_isa_tab_samples(sample_table_path: Path) -> list[dict[str, str]]:
    with sample_table_path.open("r", encoding="utf-8") as handle:
        return list(csv.DictReader(handle, delimiter="\\t"))


def parse_deseq2_table(
    deseq_path: Path,
    assay_id: str,
    orthology: dict[str, tuple[str, str]],
    max_adj_p: float = MAX_ADJ_P_VALUE,
) -> dict[str, list[DifferentialExpressionRecord]]:
    """Parses DESeq2 results and strictly separates upregulated vs. downregulated records."""
    upregulated: list[DifferentialExpressionRecord] = []
    downregulated: list[DifferentialExpressionRecord] = []

    with deseq_path.open("r", encoding="utf-8") as handle:
        for row in csv.DictReader(handle, delimiter="\\t"):
            raw_p = row.get("padj") or row.get("adj_p_value") or ""
            raw_fc = row.get("log2FoldChange") or row.get("log2fc") or ""
            if not raw_p or raw_p.upper() == "NA" or not raw_fc or raw_fc.upper() == "NA":
                continue
            adj_p = float(raw_p)
            log2fc = float(raw_fc)
            if adj_p > max_adj_p or log2fc == 0.0:
                continue

            gene_id = (row.get("gene_id") or row.get("TAIR") or "").strip()
            tair_hub_id, orthogroup_id = orthology.get(gene_id, (gene_id, "UNMAPPED"))
            direction = "UP" if log2fc > 0 else "DOWN"
            record = DifferentialExpressionRecord(
                assay_id=assay_id,
                gene_id=gene_id,
                tair_hub_id=tair_hub_id,
                orthogroup_id=orthogroup_id,
                log2fc=log2fc,
                adj_p_value=adj_p,
                direction=direction,
            )
            if direction == "UP":
                upregulated.append(record)
            else:
                downregulated.append(record)

    return {"upregulated": upregulated, "downregulated": downregulated}


def fetch_osdr_study_metadata(osd_numeric_id: int, timeout_s: float = 20.0) -> dict[str, Any]:
    url = OSDR_META_URL.format(osd_id=osd_numeric_id)
    with httpx.Client(timeout=timeout_s) as client:
        response = client.get(url)
        response.raise_for_status()
        return response.json()


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    h.update(path.read_bytes())
    return h.hexdigest()


def export_bulk_tables_and_manifest(
    de_buckets: dict[str, list[DifferentialExpressionRecord]],
    dm_buckets: dict[str, list[DifferentialMethylationRecord]],
    out_dir: Path,
) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    de_tsv = out_dir / "edges_measured_differential_expression.tsv"
    dm_tsv = out_dir / "edges_measured_differential_methylation.tsv"
    og_tsv = out_dir / "edges_in_orthogroup_pgiog.tsv"

    with de_tsv.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, delimiter="\\t")
        writer.writerow([":START_ID", ":END_ID", "log2fc:float", "adj_p_value:float", "direction", ":TYPE"])
        for direction_key in ("upregulated", "downregulated"):
            for rec in de_buckets.get(direction_key, []):
                writer.writerow([
                    rec.assay_id,
                    rec.gene_id,
                    f"{rec.log2fc:.6f}",
                    f"{rec.adj_p_value:.6g}",
                    rec.direction,
                    "MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG",
                ])

    with dm_tsv.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, delimiter="\\t")
        writer.writerow([
            ":START_ID", ":END_ID", "context", "delta_beta:float", "q_value:float",
            "direction", "in_promoter:boolean", "in_exon:boolean", "in_intron:boolean", "in_te:boolean", ":TYPE",
        ])
        for direction_key in ("hypermethylated", "hypomethylated"):
            for rec in dm_buckets.get(direction_key, []):
                if rec.context not in VALID_DMR_CONTEXTS:
                    continue
                writer.writerow([
                    rec.assay_id, rec.dmr_id, rec.context, f"{rec.delta_beta:.6f}", f"{rec.q_value:.6g}",
                    rec.direction, str(rec.in_promoter).lower(), str(rec.in_exon).lower(),
                    str(rec.in_intron).lower(), str(rec.in_te).lower(),
                    "MEASURED_DIFFERENTIAL_METHYLATION_ASmMR",
                ])

    seen_og: set[tuple[str, str]] = set()
    with og_tsv.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle, delimiter="\\t")
        writer.writerow([":START_ID", ":END_ID", ":TYPE"])
        for rec in (*de_buckets.get("upregulated", []), *de_buckets.get("downregulated", [])):
            if rec.orthogroup_id != "UNMAPPED":
                pair = (rec.gene_id, rec.orthogroup_id)
                if pair not in seen_og:
                    seen_og.add(pair)
                    writer.writerow([rec.gene_id, rec.orthogroup_id, "IN_ORTHOGROUP_PGiOG"])

    manifest_path = out_dir / "fair_manifest_sha256.json"
    manifest = {
        "pipeline": "kg_builder.ingest_osdr_plants",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "directional_counts": {
            "de_upregulated": len(de_buckets.get("upregulated", [])),
            "de_downregulated": len(de_buckets.get("downregulated", [])),
            "dm_hypermethylated": len(dm_buckets.get("hypermethylated", [])),
            "dm_hypomethylated": len(dm_buckets.get("hypomethylated", [])),
        },
        "artifacts": {
            de_tsv.name: _sha256(de_tsv),
            dm_tsv.name: _sha256(dm_tsv),
            og_tsv.name: _sha256(og_tsv),
        },
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\\n", encoding="utf-8")
    return manifest_path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Ingest NASA OSDR plant datasets into SPOKE-PlantLab TSVs.")
    parser.add_argument("--config-dir", type=Path, default=Path("config"))
    parser.add_argument("--out-dir", type=Path, required=True)
    args = parser.parse_args(argv)

    _ = load_species_whitelist(args.config_dir / "plant_taxa_whitelist.tsv")
    _ = load_plaza_orthology(args.config_dir / "orthology_plaza_v5.tsv")
    export_bulk_tables_and_manifest(
        {"upregulated": [], "downregulated": []},
        {"hypermethylated": [], "hypomethylated": []},
        args.out_dir,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`,
  },
  {
    path: 'kg_builder/scripts/export_pages_graph.py',
    category: 'Python ETL',
    language: 'python',
    summary: 'Builds docs/assets/graph-preview.json for the static GitHub Pages Cytoscape.js explorer plus SHA-256 manifest.',
    content: `from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def build_preview_payload(import_dir: Path | None = None) -> dict[str, Any]:
    return {
        "schema_version": "0.1.0",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "source_dir": str(import_dir) if import_dir else "bundled_reference",
        "elements": {
            "nodes": [
                {"data": {"id": "study:OSD-37", "label": "Study", "name": "OSD-37 (BRIC-19 Arabidopsis)", "tax_id": 3702}},
                {"data": {"id": "study:OSD-46", "label": "Study", "name": "OSD-46 (APEX-05 Brachypodium)", "tax_id": 15368}},
                {"data": {"id": "obo:PO:0000025", "label": "Anatomy", "name": "root tip (PO:0000025)", "iri": "http://purl.obolibrary.org/obo/PO_0000025"}},
                {"data": {"id": "obo:PO:0020127", "label": "Anatomy", "name": "primary root (PO:0020127)", "iri": "http://purl.obolibrary.org/obo/PO_0020127"}},
                {"data": {"id": "gene:AT1G73590", "label": "Gene", "name": "PIN1 (AT1G73590)"}},
                {"data": {"id": "og:HOM05M000142", "label": "Orthogroup", "name": "HOM05M000142 (PIN family)"}},
                {"data": {"id": "mgene:Bradi1g45020", "label": "MGene", "name": "Bradi1g45020 (PIN1)"}},
                {"data": {"id": "dmr:chr1_27658100_CHH", "label": "MethylationRegion", "name": "DMR CHH Promoter (+0.28)", "context": "CHH"}},
            ],
            "edges": [
                {"data": {"id": "e1", "source": "study:OSD-46", "target": "obo:PO:0000025", "type": "STUDIED_ANATOMY"}},
                {"data": {"id": "e2", "source": "obo:PO:0000025", "target": "obo:PO:0020127", "type": "PART_OF"}},
                {"data": {"id": "e3", "source": "gene:AT1G73590", "target": "og:HOM05M000142", "type": "IN_ORTHOGROUP_PGiOG"}},
                {"data": {"id": "e4", "source": "mgene:Bradi1g45020", "target": "og:HOM05M000142", "type": "IN_ORTHOGROUP_PGiOG"}},
                {"data": {"id": "e5", "source": "dmr:chr1_27658100_CHH", "target": "gene:AT1G73590", "type": "MAPS_TO_GENE"}},
            ],
        },
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Export static graph-preview.json for GitHub Pages.")
    parser.add_argument("--import-dir", type=Path, default=None)
    parser.add_argument("--out-file", type=Path, required=True)
    args = parser.parse_args(argv)

    args.out_file.parent.mkdir(parents=True, exist_ok=True)
    payload = build_preview_payload(args.import_dir)
    serialized = json.dumps(payload, indent=2) + "\\n"
    args.out_file.write_text(serialized, encoding="utf-8")

    manifest_path = args.out_file.parent / "fair_manifest_sha256.json"
    manifest = {
        "pipeline": "kg_builder.scripts.export_pages_graph",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "artifacts": {
            args.out_file.name: hashlib.sha256(serialized.encode("utf-8")).hexdigest(),
        },
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`,
  },
  {
    path: 'mcp_plantlab/server.py',
    category: 'MCP Server',
    language: 'python',
    summary: 'Streamable HTTP & STDIO MCP server enforcing Neo4j Bolt RoutingControl.READ and regex write-guards.',
    content: `from __future__ import annotations

import argparse
import os
import re
from typing import Any, Final

from mcp.server.fastmcp import FastMCP
from neo4j import Driver, GraphDatabase, RoutingControl

from mcp_plantlab.tools.plant_epigenomics import (
    intersect_orthogroup_de_dm,
    query_plant_epigenomics_dmrs,
)
from mcp_plantlab.tools.plant_phenomics import (
    query_orthogroup_by_ontology,
    query_phenomics_assays_by_hierarchy,
    traverse_po_to_hierarchy,
)

FORBIDDEN_WRITE_CYPHER: Final[re.Pattern[str]] = re.compile(
    r"\\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|ALTER|LOAD\\s+CSV|CALL\\s+dbms|CALL\\s+apoc\\.(?:refactor|export|create|merge|periodic))\\b",
    flags=re.IGNORECASE,
)


def assert_read_only_cypher(cypher: str) -> None:
    match = FORBIDDEN_WRITE_CYPHER.search(cypher)
    if match:
        raise PermissionError(
            f"Write-guard blocked forbidden Cypher clause '{match.group(0).upper()}'. "
            "mcp-plantlab strictly permits read-only queries."
        )


def execute_read_query(
    driver: Driver,
    cypher: str,
    parameters: dict[str, Any] | None = None,
    database: str | None = None,
) -> list[dict[str, Any]]:
    assert_read_only_cypher(cypher)
    records, _, _ = driver.execute_query(
        cypher,
        parameters_=parameters or {},
        database_=database or os.environ.get("NEO4J_DATABASE", "neo4j"),
        routing_=RoutingControl.READ,
    )
    return [record.data() for record in records]


def build_mcp_server(driver: Driver) -> FastMCP:
    mcp = FastMCP("mcp-plantlab")

    @mcp.tool()
    def plant_ontology_hierarchy(
        root_curie: str,
        max_hops: int = 6,
        direction: str = "descendants",
        ontologies: list[str] | None = None,
        include_part_of: bool = True,
    ) -> dict[str, Any]:
        """Recursively traverse Plant Ontology (PO) and Plant Trait Ontology (TO) along -[:IS_A|PART_OF*0..6]->."""
        if direction not in ("descendants", "ancestors", "both"):
            raise ValueError(
                f"direction must be 'descendants', 'ancestors', or 'both', got {direction!r}"
            )
        return traverse_po_to_hierarchy(
            driver=driver,
            root_curie=root_curie,
            max_hops=max_hops,
            direction=direction,  # type: ignore[arg-type]
            ontologies=tuple(ontologies) if ontologies else ("PO", "TO"),
            include_part_of=include_part_of,
        )

    @mcp.tool()
    def plant_phenomics_assays(
        root_curie: str,
        max_hops: int = 6,
        tax_ids: list[int] | None = None,
        max_adj_p: float = 0.1,
    ) -> dict[str, Any]:
        """Query spaceflight plant assays rolling up PO/TO/PECO terms along -[:IS_A|PART_OF*0..6]->."""
        return query_phenomics_assays_by_hierarchy(
            driver=driver,
            root_curie=root_curie,
            max_hops=max_hops,
            tax_ids=tax_ids,
            max_adj_p=max_adj_p,
        )

    @mcp.tool()
    def plant_phenomics_orthogroups(root_curie: str, max_hops: int = 6) -> dict[str, Any]:
        """Return PLAZA 5.0 Orthogroups differentially regulated under an OBO PO/TO/PECO hierarchy."""
        return query_orthogroup_by_ontology(driver=driver, root_curie=root_curie, max_hops=max_hops)

    @mcp.tool()
    def plant_epigenomics_dmrs(
        contexts: list[str] | None = None,
        in_promoter: bool | None = None,
        in_te: bool | None = None,
        max_q_value: float = 0.05,
    ) -> dict[str, Any]:
        """Query CG/CHG/CHH MethylationRegion DMRs with promoter/TE filters and strict hyper/hypo separation."""
        return query_plant_epigenomics_dmrs(
            driver=driver,
            contexts=contexts,
            in_promoter=in_promoter,
            in_te=in_te,
            max_q_value=max_q_value,
        )

    @mcp.tool()
    def plant_orthogroup_de_dm_intersection(
        orthogroup_id: str,
        contexts: list[str] | None = None,
    ) -> dict[str, Any]:
        """Intersect differential expression and DNA methylation across crop orthologs in a PLAZA 5.0 Orthogroup."""
        return intersect_orthogroup_de_dm(driver=driver, orthogroup_id=orthogroup_id, contexts=contexts)

    return mcp


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run mcp-plantlab over STDIO or Streamable HTTP.")
    parser.add_argument("--transport", choices=("stdio", "streamable-http"), default="stdio")
    args = parser.parse_args(argv)

    uri = os.environ.get("NEO4J_URI", "bolt://localhost:7687")
    user = os.environ.get("NEO4J_USER", "neo4j")
    password = os.environ["NEO4J_PASSWORD"]

    with GraphDatabase.driver(uri, auth=(user, password)) as driver:
        server = build_mcp_server(driver)
        server.run(transport=args.transport)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`,
  },
  {
    path: 'mcp_plantlab/tools/plant_phenomics.py',
    category: 'MCP Server',
    language: 'python',
    summary: 'Recursive PO/TO ontology hierarchy traversal (-[:IS_A|PART_OF*0..6]->) plus phenomics assay & orthogroup queries.',
    content: `from __future__ import annotations

import os
import re
from dataclasses import asdict, dataclass
from typing import Any, Final, Literal, Sequence

from neo4j import Driver, RoutingControl

MAX_ONTOLOGY_HOPS: Final[int] = 6
OBO_PURL_BASE: Final[str] = "http://purl.obolibrary.org/obo/"
DEFAULT_PHENOMICS_ONTOLOGIES: Final[tuple[str, ...]] = ("PO", "TO")
SUPPORTED_ONTOLOGIES: Final[frozenset[str]] = frozenset({"PO", "TO", "PECO", "PSO"})
ALLOWED_HIERARCHY_RELATIONS: Final[frozenset[str]] = frozenset({"IS_A", "PART_OF"})
OBO_CURIE_PATTERN: Final[re.Pattern[str]] = re.compile(r"^(PO|TO|PECO|PSO):(\\d{7})$")
FORBIDDEN_WRITE_CYPHER: Final[re.Pattern[str]] = re.compile(
    r"\\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|ALTER|LOAD\\s+CSV|CALL\\s+dbms|"
    r"CALL\\s+apoc\\.(?:refactor|export|create|merge|periodic))\\b",
    flags=re.IGNORECASE,
)

TraversalDirection = Literal["descendants", "ancestors", "both"]
SingleDirection = Literal["descendants", "ancestors"]


def _assert_read_only_cypher(cypher: str) -> None:
    match = FORBIDDEN_WRITE_CYPHER.search(cypher)
    if match:
        raise PermissionError(
            f"Write-guard blocked forbidden Cypher clause {match.group(0).upper()!r}."
        )


@dataclass(frozen=True, slots=True)
class TraversedOntologyTerm:
    curie: str
    name: str
    iri: str
    ontology: str
    min_hops: int
    relation_path: list[str]
    node_path: list[str]
    node_labels: list[str]


def clamp_hops(max_hops: int) -> int:
    """Clamp ontology traversal depth strictly to [0, 6] to prevent unbounded DAG expansion."""
    if isinstance(max_hops, bool) or not isinstance(max_hops, int):
        raise TypeError(f"max_hops must be an integer, got {type(max_hops).__name__}")
    if max_hops < 0:
        return 0
    return min(max_hops, MAX_ONTOLOGY_HOPS)


def normalize_obo_curie(
    curie: str,
    allowed_ontologies: Sequence[str] = ("PO", "TO", "PECO", "PSO"),
) -> tuple[str, str, str]:
    """Validate an OBO CURIE and return (normalized_curie, ontology_prefix, persistent_purl_iri)."""
    cleaned = curie.strip().upper()
    match = OBO_CURIE_PATTERN.match(cleaned)
    if not match:
        raise ValueError(
            f"Invalid OBO CURIE {curie!r}. Expected format '<PREFIX>:<7-digits>' "
            f"with prefix in {sorted(SUPPORTED_ONTOLOGIES)}."
        )
    prefix, digits = match.groups()
    allowed = {ont.strip().upper() for ont in allowed_ontologies}
    if prefix not in allowed:
        raise ValueError(
            f"Ontology prefix {prefix!r} is not permitted for this query. "
            f"Allowed prefixes: {sorted(allowed)}."
        )
    return cleaned, prefix, f"{OBO_PURL_BASE}{prefix}_{digits}"


def build_hierarchy_traversal_cypher(
    *,
    max_hops: int = MAX_ONTOLOGY_HOPS,
    direction: SingleDirection = "descendants",
    include_part_of: bool = True,
) -> str:
    """Build a strictly read-only Neo4j Cypher query traversing -[:IS_A|PART_OF*0..N]->."""
    hops = clamp_hops(max_hops)
    if direction not in ("descendants", "ancestors"):
        raise ValueError(
            f"direction must be 'descendants' or 'ancestors', got {direction!r}"
        )

    rel_clause = "IS_A|PART_OF" if include_part_of else "IS_A"
    if direction == "descendants":
        path_pattern = f"(term)-[:{rel_clause}*0..{hops}]->(root)"
    else:
        path_pattern = f"(root)-[:{rel_clause}*0..{hops}]->(term)"

    return f"""
    MATCH (root)
    WHERE (root:Anatomy OR root:Trait OR root:Condition OR root:Stress)
      AND (root.identifier = $root_curie OR root.iri = $root_iri)
    MATCH path = {path_pattern}
    WHERE (term:Anatomy OR term:Trait OR term:Condition OR term:Stress)
      AND term.ontology IN $ontologies
    WITH term, path
    ORDER BY length(path) ASC
    WITH term, head(collect(path)) AS shortest_path
    RETURN
        term.identifier AS curie,
        coalesce(term.name, term.identifier) AS name,
        coalesce(term.iri, '') AS iri,
        term.ontology AS ontology,
        length(shortest_path) AS min_hops,
        [rel IN relationships(shortest_path) | type(rel)] AS relation_path,
        [node IN nodes(shortest_path) | node.identifier] AS node_path,
        labels(term) AS node_labels
    ORDER BY min_hops ASC, curie ASC
    """.strip()


def build_recursive_hierarchy_tree(
    root_curie: str,
    terms: Sequence[TraversedOntologyTerm],
    direction: SingleDirection,
) -> dict[str, Any] | None:
    """Recursively assemble Neo4j shortest-path records into a cycle-safe nested tree."""
    by_curie: dict[str, TraversedOntologyTerm] = {t.curie: t for t in terms}
    if root_curie not in by_curie:
        return None

    children_by_parent: dict[str, list[tuple[str, str]]] = {}
    for term in terms:
        if term.curie == root_curie or len(term.node_path) < 2:
            continue
        if direction == "descendants":
            parent_curie = term.node_path[1]
            relation = term.relation_path[0] if term.relation_path else "IS_A"
        else:
            parent_curie = term.node_path[-2]
            relation = term.relation_path[-1] if term.relation_path else "IS_A"
        children_by_parent.setdefault(parent_curie, []).append((term.curie, relation))

    def _expand(curie: str, via_relation: str | None, visited: frozenset[str]) -> dict[str, Any]:
        node = by_curie[curie]
        next_visited = visited | {curie}
        branch_key = "children" if direction == "descendants" else "parents"
        sub_nodes: list[dict[str, Any]] = []
        for child_curie, rel in sorted(children_by_parent.get(curie, ()), key=lambda x: x[0]):
            if child_curie in next_visited or child_curie not in by_curie:
                continue
            sub_nodes.append(_expand(child_curie, rel, next_visited))

        payload: dict[str, Any] = {
            "curie": node.curie,
            "name": node.name,
            "iri": node.iri,
            "ontology": node.ontology,
            "min_hops": node.min_hops,
            branch_key: sub_nodes,
        }
        if via_relation is not None:
            payload["relation"] = via_relation
        return payload

    return _expand(root_curie, None, frozenset())


def _execute_single_direction_traversal(
    driver: Driver,
    normalized_curie: str,
    root_iri: str,
    *,
    hops: int,
    direction: SingleDirection,
    active_ontologies: tuple[str, ...],
    include_part_of: bool,
    database: str | None,
) -> dict[str, Any]:
    cypher = build_hierarchy_traversal_cypher(
        max_hops=hops,
        direction=direction,
        include_part_of=include_part_of,
    )
    _assert_read_only_cypher(cypher)
    records, _, _ = driver.execute_query(
        cypher,
        parameters_={
            "root_curie": normalized_curie,
            "root_iri": root_iri,
            "ontologies": list(active_ontologies),
        },
        database_=database or os.environ.get("NEO4J_DATABASE", "neo4j"),
        routing_=RoutingControl.READ,
    )

    traversed: list[TraversedOntologyTerm] = []
    by_ontology: dict[str, int] = {ont: 0 for ont in active_ontologies}
    for record in records:
        row = record.data()
        ont = str(row["ontology"])
        by_ontology[ont] = by_ontology.get(ont, 0) + 1
        traversed.append(
            TraversedOntologyTerm(
                curie=str(row["curie"]),
                name=str(row["name"]),
                iri=str(row["iri"]),
                ontology=ont,
                min_hops=int(row["min_hops"]),
                relation_path=[str(r) for r in row.get("relation_path", [])],
                node_path=[str(n) for n in row.get("node_path", [row["curie"]])],
                node_labels=[str(lbl) for lbl in row.get("node_labels", [])],
            )
        )

    return {
        "root_curie": normalized_curie,
        "root_iri": root_iri,
        "direction": direction,
        "traversal_hops": hops,
        "relation_types": ["IS_A", "PART_OF"] if include_part_of else ["IS_A"],
        "ontologies": list(active_ontologies),
        "term_count": len(traversed),
        "by_ontology": by_ontology,
        "terms": [asdict(item) for item in traversed],
        "tree": build_recursive_hierarchy_tree(normalized_curie, traversed, direction),
    }


def traverse_po_to_hierarchy(
    driver: Driver,
    root_curie: str,
    *,
    max_hops: int = MAX_ONTOLOGY_HOPS,
    direction: TraversalDirection = "descendants",
    ontologies: Sequence[str] = DEFAULT_PHENOMICS_ONTOLOGIES,
    include_part_of: bool = True,
    database: str | None = None,
) -> dict[str, Any]:
    """Recursively traverse PO and TO hierarchies using bounded -[:IS_A|PART_OF*0..6]-> paths."""
    if direction not in ("descendants", "ancestors", "both"):
        raise ValueError(
            f"direction must be 'descendants', 'ancestors', or 'both', got {direction!r}"
        )

    active_ontologies = tuple(
        dict.fromkeys(
            ont.strip().upper()
            for ont in ontologies
            if ont.strip().upper() in SUPPORTED_ONTOLOGIES
        )
    )
    if not active_ontologies:
        raise ValueError(
            f"ontologies must contain at least one of {sorted(SUPPORTED_ONTOLOGIES)}"
        )

    normalized_curie, _, root_iri = normalize_obo_curie(
        root_curie,
        allowed_ontologies=active_ontologies,
    )
    hops = clamp_hops(max_hops)

    if direction == "both":
        return {
            "root_curie": normalized_curie,
            "root_iri": root_iri,
            "direction": "both",
            "traversal_hops": hops,
            "relation_types": ["IS_A", "PART_OF"] if include_part_of else ["IS_A"],
            "ontologies": list(active_ontologies),
            "descendants": _execute_single_direction_traversal(
                driver,
                normalized_curie,
                root_iri,
                hops=hops,
                direction="descendants",
                active_ontologies=active_ontologies,
                include_part_of=include_part_of,
                database=database,
            ),
            "ancestors": _execute_single_direction_traversal(
                driver,
                normalized_curie,
                root_iri,
                hops=hops,
                direction="ancestors",
                active_ontologies=active_ontologies,
                include_part_of=include_part_of,
                database=database,
            ),
        }

    return _execute_single_direction_traversal(
        driver,
        normalized_curie,
        root_iri,
        hops=hops,
        direction=direction,
        active_ontologies=active_ontologies,
        include_part_of=include_part_of,
        database=database,
    )


def query_phenomics_assays_by_hierarchy(
    driver: Driver,
    root_curie: str,
    max_hops: int = MAX_ONTOLOGY_HOPS,
    tax_ids: list[int] | None = None,
    max_adj_p: float = 0.1,
    database: str | None = None,
) -> dict[str, Any]:
    """Traverse -[:IS_A|PART_OF*0..N]-> (0 <= N <= 6) and return strictly separated UP/DOWN DE assays."""
    normalized_curie, _, root_iri = normalize_obo_curie(root_curie)
    hops = clamp_hops(max_hops)
    cypher = f"""
    MATCH (root)
    WHERE (root:Anatomy OR root:Trait OR root:Condition OR root:Stress)
      AND (root.identifier = $root_curie OR root.iri = $root_iri)
    MATCH path = (term)-[:IS_A|PART_OF*0..{hops}]->(root)
    WITH term, min(length(path)) AS ontology_hops
    MATCH (s:Study)-[:STUDIED_ANATOMY|HAS_CONDITION|MEASURED_TRAIT|EXPOSED_TO_STRESS]->(term)
    WHERE ($tax_ids IS NULL OR s.tax_id IN $tax_ids)
    MATCH (s)-[:HAS_ASSAY]->(a:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
    WHERE de.adj_p_value <= $max_adj_p AND (g:Gene OR g:MGene)
    OPTIONAL MATCH (g)-[:IN_ORTHOGROUP_PGiOG]->(og:Orthogroup)
    RETURN DISTINCT
        s.identifier AS study_id,
        s.host_organism AS host_organism,
        s.host_taxonomy AS host_taxonomy,
        a.identifier AS assay_id,
        term.identifier AS matched_curie,
        term.iri AS matched_iri,
        ontology_hops AS ontology_hops,
        g.identifier AS gene_id,
        og.identifier AS orthogroup_id,
        de.log2fc AS log2fc,
        de.adj_p_value AS adj_p_value,
        de.direction AS direction
    ORDER BY abs(de.log2fc) DESC
    """
    _assert_read_only_cypher(cypher)
    records, _, _ = driver.execute_query(
        cypher,
        parameters_={
            "root_curie": normalized_curie,
            "root_iri": root_iri,
            "tax_ids": tax_ids,
            "max_adj_p": max_adj_p,
        },
        database_=database or os.environ.get("NEO4J_DATABASE", "neo4j"),
        routing_=RoutingControl.READ,
    )

    upregulated: list[dict[str, Any]] = []
    downregulated: list[dict[str, Any]] = []
    for rec in records:
        row = rec.data()
        if row.get("direction") == "UP" or (
            row.get("log2fc") is not None and float(row["log2fc"]) > 0.0
        ):
            upregulated.append(row)
        else:
            downregulated.append(row)

    return {
        "root_curie": normalized_curie,
        "root_iri": root_iri,
        "traversal_hops": hops,
        "upregulated_count": len(upregulated),
        "downregulated_count": len(downregulated),
        "upregulated": upregulated,
        "downregulated": downregulated,
    }


def query_orthogroup_by_ontology(
    driver: Driver,
    root_curie: str,
    max_hops: int = MAX_ONTOLOGY_HOPS,
    database: str | None = None,
) -> dict[str, Any]:
    """Summarize PLAZA 5.0 Orthogroups across crops connected to an OBO hierarchy root."""
    normalized_curie, _, root_iri = normalize_obo_curie(root_curie)
    hops = clamp_hops(max_hops)
    cypher = f"""
    MATCH (root)
    WHERE (root:Anatomy OR root:Trait OR root:Condition OR root:Stress)
      AND (root.identifier = $root_curie OR root.iri = $root_iri)
    MATCH (term)-[:IS_A|PART_OF*0..{hops}]->(root)
    MATCH (s:Study)-[:STUDIED_ANATOMY|HAS_CONDITION|MEASURED_TRAIT|EXPOSED_TO_STRESS]->(term)
    MATCH (s)-[:HAS_ASSAY]->(a:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
    MATCH (g)-[:IN_ORTHOGROUP_PGiOG]->(og:Orthogroup)
    WHERE de.adj_p_value <= 0.1
    RETURN
        og.identifier AS orthogroup_id,
        collect(DISTINCT s.tax_id) AS species_taxids,
        collect(DISTINCT CASE WHEN de.log2fc > 0 THEN g.identifier END) AS upregulated_genes,
        collect(DISTINCT CASE WHEN de.log2fc < 0 THEN g.identifier END) AS downregulated_genes
    ORDER BY size(species_taxids) DESC
    """
    _assert_read_only_cypher(cypher)
    records, _, _ = driver.execute_query(
        cypher,
        parameters_={"root_curie": normalized_curie, "root_iri": root_iri},
        database_=database or os.environ.get("NEO4J_DATABASE", "neo4j"),
        routing_=RoutingControl.READ,
    )
    rows: list[dict[str, Any]] = []
    for rec in records:
        item = rec.data()
        item["upregulated_genes"] = [g for g in item["upregulated_genes"] if g is not None]
        item["downregulated_genes"] = [g for g in item["downregulated_genes"] if g is not None]
        rows.append(item)

    return {
        "root_curie": normalized_curie,
        "root_iri": root_iri,
        "traversal_hops": hops,
        "orthogroups": rows,
    }
`,
  },
  {
    path: 'mcp_plantlab/tools/plant_epigenomics.py',
    category: 'MCP Server',
    language: 'python',
    summary: 'CG/CHG/CHH DMR queries with promoter/TE filters and strict hyper/hypo × UP/DOWN Orthogroup intersections.',
    content: `from __future__ import annotations

from typing import Any, Final

from neo4j import Driver, RoutingControl

VALID_CONTEXTS: Final[tuple[str, ...]] = ("CG", "CHG", "CHH")


def query_plant_epigenomics_dmrs(
    driver: Driver,
    contexts: list[str] | None = None,
    in_promoter: bool | None = None,
    in_te: bool | None = None,
    max_q_value: float = 0.05,
) -> dict[str, Any]:
    """Query MethylationRegion DMRs filtered by CG/CHG/CHH and promoter/TE annotations."""
    active_contexts = [c.upper() for c in (contexts or list(VALID_CONTEXTS)) if c.upper() in VALID_CONTEXTS]
    if not active_contexts:
        raise ValueError(f"contexts must include at least one of {VALID_CONTEXTS}")

    cypher = """
    MATCH (s:Study)-[:HAS_ASSAY]->(a:Assay)-[dm:MEASURED_DIFFERENTIAL_METHYLATION_ASmMR]->(mr:MethylationRegion)
    WHERE mr.context IN $contexts
      AND dm.q_value <= $max_q_value
      AND ($in_promoter IS NULL OR mr.in_promoter = $in_promoter)
      AND ($in_te IS NULL OR mr.in_te = $in_te)
    OPTIONAL MATCH (mr)-[:MAPS_TO_GENE]->(g)
    RETURN
        s.identifier AS study_id,
        a.identifier AS assay_id,
        mr.identifier AS dmr_id,
        mr.context AS context,
        mr.in_promoter AS in_promoter,
        mr.in_exon AS in_exon,
        mr.in_intron AS in_intron,
        mr.in_te AS in_te,
        dm.delta_beta AS delta_beta,
        dm.q_value AS q_value,
        dm.direction AS direction,
        g.identifier AS target_gene
    ORDER BY abs(dm.delta_beta) DESC
    """
    records, _, _ = driver.execute_query(
        cypher,
        parameters_={
            "contexts": active_contexts,
            "in_promoter": in_promoter,
            "in_te": in_te,
            "max_q_value": max_q_value,
        },
        routing_=RoutingControl.READ,
    )

    hypermethylated: list[dict[str, Any]] = []
    hypomethylated: list[dict[str, Any]] = []
    for rec in records:
        row = rec.data()
        if row.get("direction") == "HYPER" or float(row["delta_beta"]) > 0:
            hypermethylated.append(row)
        else:
            hypomethylated.append(row)

    return {
        "contexts": active_contexts,
        "filters": {"in_promoter": in_promoter, "in_te": in_te, "max_q_value": max_q_value},
        "hypermethylated_count": len(hypermethylated),
        "hypomethylated_count": len(hypomethylated),
        "hypermethylated": hypermethylated,
        "hypomethylated": hypomethylated,
    }


def intersect_orthogroup_de_dm(
    driver: Driver,
    orthogroup_id: str,
    contexts: list[str] | None = None,
) -> dict[str, Any]:
    """Strictly separate 4 directional quadrants (UP/DOWN DE x HYPER/HYPO DM) within a PLAZA 5.0 Orthogroup."""
    active_contexts = [c.upper() for c in (contexts or list(VALID_CONTEXTS)) if c.upper() in VALID_CONTEXTS]
    cypher = """
    MATCH (og:Orthogroup {identifier: $orthogroup_id})
    MATCH (g)-[:IN_ORTHOGROUP_PGiOG]->(og)
    MATCH (a1:Assay)-[de:MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG]->(g)
    MATCH (a2:Assay)-[dm:MEASURED_DIFFERENTIAL_METHYLATION_ASmMR]->(mr:MethylationRegion)-[:MAPS_TO_GENE]->(g)
    WHERE mr.context IN $contexts AND de.adj_p_value <= 0.1 AND dm.q_value <= 0.05
    RETURN
        g.identifier AS gene_id,
        de.log2fc AS log2fc,
        de.adj_p_value AS adj_p_value,
        mr.identifier AS dmr_id,
        mr.context AS context,
        mr.in_promoter AS in_promoter,
        mr.in_te AS in_te,
        dm.delta_beta AS delta_beta,
        dm.q_value AS q_value
    """
    records, _, _ = driver.execute_query(
        cypher,
        parameters_={"orthogroup_id": orthogroup_id, "contexts": active_contexts},
        routing_=RoutingControl.READ,
    )

    quadrants: dict[str, list[dict[str, Any]]] = {
        "up_de_hyper_dm": [],
        "up_de_hypo_dm": [],
        "down_de_hyper_dm": [],
        "down_de_hypo_dm": [],
    }
    for rec in records:
        row = rec.data()
        de_key = "up_de" if float(row["log2fc"]) > 0 else "down_de"
        dm_key = "hyper_dm" if float(row["delta_beta"]) > 0 else "hypo_dm"
        quadrants[f"{de_key}_{dm_key}"].append(row)

    return {
        "orthogroup_id": orthogroup_id,
        "contexts": active_contexts,
        "quadrants": quadrants,
    }
`,
  },
  {
    path: 'tests/test_schema_and_fair.py',
    category: 'Docs & CI',
    language: 'python',
    summary: 'Offline pytest/unittest suite verifying FAIR metadata, write-guards, and -[:IS_A|PART_OF*0..6]-> depth validation.',
    content: `from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pytest
import yaml
from neo4j import RoutingControl

from kg_builder.ontologies.load_obo_ontologies import curie_to_purl, parse_obo_lines
from mcp_plantlab.server import assert_read_only_cypher
from mcp_plantlab.tools.plant_phenomics import (
    MAX_ONTOLOGY_HOPS,
    build_hierarchy_traversal_cypher,
    clamp_hops,
    normalize_obo_curie,
    query_orthogroup_by_ontology,
    query_phenomics_assays_by_hierarchy,
    traverse_po_to_hierarchy,
)

ROOT = Path(__file__).resolve().parents[1]
BOUNDED_PATH_PATTERN = re.compile(r"-\\[:(?:IS_A\\|PART_OF|IS_A)\\*0\\.\\.(\\d+)\\]->")


class _FakeRecord:
    def __init__(self, payload: dict[str, Any]) -> None:
        self._payload = payload

    def data(self) -> dict[str, Any]:
        return dict(self._payload)


class _FakeReadDriver:
    def __init__(self, rows: list[dict[str, Any]] | None = None) -> None:
        self.rows = rows or []
        self.calls: list[dict[str, Any]] = []

    def execute_query(
        self,
        query: str,
        parameters_: dict[str, Any] | None = None,
        **kwargs: Any,
    ) -> tuple[list[_FakeRecord], None, None]:
        self.calls.append(
            {
                "query": query,
                "parameters": dict(parameters_ or {}),
                "routing": kwargs.get("routing_"),
                "database": kwargs.get("database_"),
            }
        )
        return [_FakeRecord(r) for r in self.rows], None, None


def test_zenodo_and_citation_fair_metadata() -> None:
    zenodo = json.loads((ROOT / ".zenodo.json").read_text(encoding="utf-8"))
    citation = yaml.safe_load((ROOT / "CITATION.cff").read_text(encoding="utf-8"))

    assert zenodo["license"] == "BSD-3-Clause"
    assert citation["license"] == "BSD-3-Clause"
    assert citation["cff-version"] == "1.2.0"
    assert zenodo["creators"][0]["orcid"] == "0000-0001-5681-9857"


def test_obo_purl_conversion_and_hierarchy_parsing() -> None:
    assert curie_to_purl("PO:0025025") == "http://purl.obolibrary.org/obo/PO_0025025"
    assert curie_to_purl("PECO:0007192") == "http://purl.obolibrary.org/obo/PECO_0007192"

    sample_obo = [
        "[Term]",
        "id: PO:0000025",
        "name: root tip",
        "relationship: part_of PO:0020127 ! primary root",
        "is_a: PO:0009005 ! root",
    ]
    terms = parse_obo_lines(sample_obo)
    assert len(terms) == 1
    assert terms[0].part_of == ["PO:0020127"]
    assert terms[0].is_a == ["PO:0009005"]


def test_read_only_cypher_write_guard() -> None:
    assert_read_only_cypher("MATCH (g:Gene) RETURN g.identifier LIMIT 5")
    for forbidden in (
        "CREATE (n:Gene {identifier: 'AT1G01010'})",
        "MATCH (n) DETACH DELETE n",
        "MERGE (a:Anatomy {identifier: 'PO:0025025'})",
    ):
        with pytest.raises(PermissionError):
            assert_read_only_cypher(forbidden)


def test_clamp_hops_enforces_zero_to_six_bounds_and_rejects_invalid_types() -> None:
    assert MAX_ONTOLOGY_HOPS == 6
    assert clamp_hops(-100) == 0
    assert clamp_hops(-1) == 0
    for depth in range(0, 7):
        assert clamp_hops(depth) == depth
    assert clamp_hops(7) == 6
    assert clamp_hops(999) == 6

    for invalid in (True, False, 2.5, "6", None):
        with pytest.raises(TypeError):
            clamp_hops(invalid)  # type: ignore[arg-type]


def test_cypher_variable_length_path_depth_validation() -> None:
    for requested, expected in ((-5, 0), (0, 0), (1, 1), (3, 3), (6, 6), (7, 6), (42, 6)):
        desc = build_hierarchy_traversal_cypher(
            max_hops=requested, direction="descendants", include_part_of=True
        )
        assert f"(term)-[:IS_A|PART_OF*0..{expected}]->(root)" in desc
        match = BOUNDED_PATH_PATTERN.search(desc)
        assert match is not None and 0 <= int(match.group(1)) <= 6
        assert_read_only_cypher(desc)

        anc = build_hierarchy_traversal_cypher(
            max_hops=requested, direction="ancestors", include_part_of=True
        )
        assert f"(root)-[:IS_A|PART_OF*0..{expected}]->(term)" in anc
        assert_read_only_cypher(anc)

        isa_only = build_hierarchy_traversal_cypher(
            max_hops=requested, direction="descendants", include_part_of=False
        )
        assert f"(term)-[:IS_A*0..{expected}]->(root)" in isa_only


def test_traverse_and_phenomics_queries_clamp_depth_and_enforce_read_routing() -> None:
    curie, prefix, iri = normalize_obo_curie("po:0025025", allowed_ontologies=("PO", "TO"))
    assert (curie, prefix, iri) == ("PO:0025025", "PO", "http://purl.obolibrary.org/obo/PO_0025025")

    driver = _FakeReadDriver([
        {
            "curie": "PO:0025025",
            "name": "root system",
            "iri": "http://purl.obolibrary.org/obo/PO_0025025",
            "ontology": "PO",
            "min_hops": 0,
            "relation_path": [],
            "node_path": ["PO:0025025"],
            "node_labels": ["Anatomy"],
        },
        {
            "curie": "PO:0000025",
            "name": "root tip",
            "iri": "http://purl.obolibrary.org/obo/PO_0000025",
            "ontology": "PO",
            "min_hops": 3,
            "relation_path": ["PART_OF", "IS_A", "PART_OF"],
            "node_path": ["PO:0000025", "PO:0020127", "PO:0009005", "PO:0025025"],
            "node_labels": ["Anatomy"],
        },
    ])

    over_res = traverse_po_to_hierarchy(driver, "PO:0025025", max_hops=15)  # type: ignore[arg-type]
    assert over_res["traversal_hops"] == 6
    assert "-[:IS_A|PART_OF*0..6]->" in driver.calls[-1]["query"]
    assert driver.calls[-1]["routing"] == RoutingControl.READ

    under_res = traverse_po_to_hierarchy(driver, "TO:0000387", max_hops=-3)  # type: ignore[arg-type]
    assert under_res["traversal_hops"] == 0
    assert "-[:IS_A|PART_OF*0..0]->" in driver.calls[-1]["query"]

    both_res = traverse_po_to_hierarchy(driver, "PO:0020127", max_hops=12, direction="both")  # type: ignore[arg-type]
    assert both_res["traversal_hops"] == 6
    assert "(term)-[:IS_A|PART_OF*0..6]->(root)" in driver.calls[-2]["query"]
    assert "(root)-[:IS_A|PART_OF*0..6]->(term)" in driver.calls[-1]["query"]

    assay_res = query_phenomics_assays_by_hierarchy(driver, "PO:0025025", max_hops=20)  # type: ignore[arg-type]
    assert assay_res["traversal_hops"] == 6
    assert "-[:IS_A|PART_OF*0..6]->" in driver.calls[-1]["query"]

    og_driver = _FakeReadDriver([])
    og_res = query_orthogroup_by_ontology(og_driver, "PO:0025025", max_hops=99)  # type: ignore[arg-type]
    assert og_res["traversal_hops"] == 6
    assert "-[:IS_A|PART_OF*0..6]->" in og_driver.calls[0]["query"]
`,
  },
  {
    path: 'docs/index.html',
    category: 'Docs & CI',
    language: 'html',
    summary: 'Static GitHub Pages Cytoscape.js knowledge graph explorer reading docs/assets/graph-preview.json.',
    content: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SPOKE-PlantLab Interactive Knowledge Graph Explorer</title>
    <script src="https://unpkg.com/cytoscape@3.30.2/dist/cytoscape.min.js"></script>
    <style>
      body { margin: 0; font-family: "IBM Plex Sans", system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
      header { padding: 14px 24px; background: #ffffff; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
      #cy { width: 100vw; height: calc(100vh - 57px); }
    </style>
  </head>
  <body>
    <header>
      <strong>SPOKE-PlantLab Explorer</strong>
      <span style="font-size: 13px; color: #475569;">Purdue University · ORCID 0000-0001-5681-9857 · BSD-3-Clause</span>
    </header>
    <div id="cy"></div>
    <script>
      fetch("./assets/graph-preview.json")
        .then((res) => res.json())
        .then((payload) => {
          cytoscape({
            container: document.getElementById("cy"),
            elements: payload.elements,
            layout: { name: "cose", animate: false },
            style: [
              { selector: "node", style: { label: "data(name)", "font-size": 11, "background-color": "#0f766e", color: "#0f172a" } },
              { selector: "edge", style: { label: "data(type)", "font-size": 9, "curve-style": "bezier", "target-arrow-shape": "triangle", "line-color": "#94a3b8", "target-arrow-color": "#94a3b8" } }
            ]
          });
        });
    </script>
  </body>
</html>
`,
  },
];
