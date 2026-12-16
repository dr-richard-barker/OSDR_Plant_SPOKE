from __future__ import annotations

import json
import re
import sys
import types
import unittest
from pathlib import Path
from typing import Any

# Offline-safe neo4j driver stub when pytest/unittest runs without neo4j installed.
if "neo4j" not in sys.modules:
    neo4j_stub = types.ModuleType("neo4j")

    class _RoutingControl:
        READ = "READ"
        WRITE = "WRITE"

    class _Driver:
        pass

    neo4j_stub.RoutingControl = _RoutingControl  # type: ignore[attr-defined]
    neo4j_stub.Driver = _Driver  # type: ignore[attr-defined]
    sys.modules["neo4j"] = neo4j_stub

from neo4j import RoutingControl  # noqa: E402

from mcp_plantlab.tools.plant_phenomics import (  # noqa: E402
    MAX_ONTOLOGY_HOPS,
    build_hierarchy_traversal_cypher,
    clamp_hops,
    normalize_obo_curie,
    query_orthogroup_by_ontology,
    query_phenomics_assays_by_hierarchy,
    traverse_po_to_hierarchy,
)

ROOT = Path(__file__).resolve().parents[1]
BOUNDED_PATH_PATTERN = re.compile(r"-\[:(?:IS_A\|PART_OF|IS_A)\*0\.\.(\d+)\]->")
FORBIDDEN_WRITE_PATTERN = re.compile(
    r"\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|ALTER|LOAD\s+CSV)\b",
    flags=re.IGNORECASE,
)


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


class TestSchemaFairAndHierarchyDepth(unittest.TestCase):
    def test_zenodo_and_citation_fair_metadata(self) -> None:
        zenodo = json.loads((ROOT / ".zenodo.json").read_text(encoding="utf-8"))
        citation_text = (ROOT / "CITATION.cff").read_text(encoding="utf-8")

        self.assertEqual(zenodo["license"], "BSD-3-Clause")
        self.assertEqual(zenodo["creators"][0]["orcid"], "0000-0001-5681-9857")
        self.assertIn("cff-version: 1.2.0", citation_text)
        self.assertIn("license: BSD-3-Clause", citation_text)
        self.assertIn("0000-0001-5681-9857", citation_text)

    def test_clamp_hops_enforces_zero_to_six_bounds(self) -> None:
        self.assertEqual(MAX_ONTOLOGY_HOPS, 6)
        self.assertEqual(clamp_hops(-100), 0)
        self.assertEqual(clamp_hops(-1), 0)
        for depth in range(0, 7):
            self.assertEqual(clamp_hops(depth), depth)
        self.assertEqual(clamp_hops(7), 6)
        self.assertEqual(clamp_hops(25), 6)
        self.assertEqual(clamp_hops(999), 6)

    def test_clamp_hops_rejects_booleans_and_non_integers(self) -> None:
        for invalid in (True, False, 2.5, "6", None, [3]):
            with self.assertRaises(TypeError):
                clamp_hops(invalid)  # type: ignore[arg-type]

    def test_cypher_variable_length_path_depth_validation(self) -> None:
        for requested, expected in (
            (-5, 0),
            (0, 0),
            (1, 1),
            (3, 3),
            (6, 6),
            (7, 6),
            (42, 6),
        ):
            desc = build_hierarchy_traversal_cypher(
                max_hops=requested, direction="descendants", include_part_of=True
            )
            self.assertIn(f"(term)-[:IS_A|PART_OF*0..{expected}]->(root)", desc)
            match = BOUNDED_PATH_PATTERN.search(desc)
            self.assertIsNotNone(match)
            assert match is not None
            self.assertLessEqual(int(match.group(1)), 6)
            self.assertGreaterEqual(int(match.group(1)), 0)
            self.assertIsNone(FORBIDDEN_WRITE_PATTERN.search(desc))

            anc = build_hierarchy_traversal_cypher(
                max_hops=requested, direction="ancestors", include_part_of=True
            )
            self.assertIn(f"(root)-[:IS_A|PART_OF*0..{expected}]->(term)", anc)
            self.assertIsNone(FORBIDDEN_WRITE_PATTERN.search(anc))

            isa_only = build_hierarchy_traversal_cypher(
                max_hops=requested, direction="descendants", include_part_of=False
            )
            self.assertIn(f"(term)-[:IS_A*0..{expected}]->(root)", isa_only)

    def test_traverse_po_to_hierarchy_clamps_depth_and_enforces_read_routing(self) -> None:
        driver = _FakeReadDriver(
            [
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
            ]
        )

        # Excessive hop depth clamps to *0..6
        over_res = traverse_po_to_hierarchy(driver, "PO:0025025", max_hops=15)  # type: ignore[arg-type]
        self.assertEqual(over_res["traversal_hops"], 6)
        self.assertIn("-[:IS_A|PART_OF*0..6]->", driver.calls[-1]["query"])
        self.assertEqual(driver.calls[-1]["routing"], RoutingControl.READ)

        # Negative hop depth clamps to *0..0
        under_res = traverse_po_to_hierarchy(driver, "TO:0000387", max_hops=-3)  # type: ignore[arg-type]
        self.assertEqual(under_res["traversal_hops"], 0)
        self.assertIn("-[:IS_A|PART_OF*0..0]->", driver.calls[-1]["query"])
        self.assertEqual(driver.calls[-1]["routing"], RoutingControl.READ)

        # Bidirectional traversal clamps both queries to *0..6
        both_res = traverse_po_to_hierarchy(
            driver, "PO:0020127", max_hops=12, direction="both"  # type: ignore[arg-type]
        )
        self.assertEqual(both_res["traversal_hops"], 6)
        self.assertIn("(term)-[:IS_A|PART_OF*0..6]->(root)", driver.calls[-2]["query"])
        self.assertIn("(root)-[:IS_A|PART_OF*0..6]->(term)", driver.calls[-1]["query"])
        self.assertEqual(driver.calls[-2]["routing"], RoutingControl.READ)
        self.assertEqual(driver.calls[-1]["routing"], RoutingControl.READ)

    def test_assay_and_orthogroup_queries_clamp_depth(self) -> None:
        assay_driver = _FakeReadDriver(
            [
                {
                    "study_id": "OSD-120",
                    "host_organism": "Arabidopsis thaliana",
                    "host_taxonomy": 3702,
                    "assay_id": "OSD-120:A_RNASeq",
                    "matched_curie": "PO:0020123",
                    "matched_iri": "http://purl.obolibrary.org/obo/PO_0020123",
                    "ontology_hops": 4,
                    "gene_id": "TAIR:AT1G01010",
                    "orthogroup_id": "PLAZA5:HOM05M002310",
                    "log2fc": 1.95,
                    "adj_p_value": 0.0089,
                    "direction": "UP",
                },
                {
                    "study_id": "OSD-120",
                    "host_organism": "Arabidopsis thaliana",
                    "host_taxonomy": 3702,
                    "assay_id": "OSD-120:A_RNASeq",
                    "matched_curie": "PO:0020123",
                    "matched_iri": "http://purl.obolibrary.org/obo/PO_0020123",
                    "ontology_hops": 4,
                    "gene_id": "TAIR:AT1G73590",
                    "orthogroup_id": "PLAZA5:HOM05M000142",
                    "log2fc": -1.42,
                    "adj_p_value": 0.014,
                    "direction": "DOWN",
                },
            ]
        )
        assay_res = query_phenomics_assays_by_hierarchy(
            assay_driver, "PO:0025025", max_hops=20  # type: ignore[arg-type]
        )
        self.assertEqual(assay_res["traversal_hops"], 6)
        self.assertIn("-[:IS_A|PART_OF*0..6]->", assay_driver.calls[0]["query"])
        self.assertEqual(assay_driver.calls[0]["routing"], RoutingControl.READ)
        self.assertEqual(assay_res["upregulated_count"], 1)
        self.assertEqual(assay_res["downregulated_count"], 1)

        og_driver = _FakeReadDriver(
            [
                {
                    "orthogroup_id": "PLAZA5:HOM05M000142",
                    "species_taxids": [3702, 15368],
                    "upregulated_genes": [None],
                    "downregulated_genes": ["TAIR:AT1G73590", "BDI:Bradi1g45020"],
                }
            ]
        )
        og_res = query_orthogroup_by_ontology(
            og_driver, "PO:0025025", max_hops=99  # type: ignore[arg-type]
        )
        self.assertEqual(og_res["traversal_hops"], 6)
        self.assertIn("-[:IS_A|PART_OF*0..6]->", og_driver.calls[0]["query"])
        self.assertEqual(og_driver.calls[0]["routing"], RoutingControl.READ)
        self.assertEqual(og_res["orthogroups"][0]["upregulated_genes"], [])
        self.assertEqual(
            og_res["orthogroups"][0]["downregulated_genes"],
            ["TAIR:AT1G73590", "BDI:Bradi1g45020"],
        )

    def test_obo_curie_rejects_non_plant_prefixes(self) -> None:
        curie, prefix, iri = normalize_obo_curie("TO:0000227", allowed_ontologies=("PO", "TO"))
        self.assertEqual((curie, prefix, iri), ("TO:0000227", "TO", "http://purl.obolibrary.org/obo/TO_0000227"))
        with self.assertRaises(ValueError):
            normalize_obo_curie("UBERON:0002107", allowed_ontologies=("PO", "TO"))
        with self.assertRaises(ValueError):
            normalize_obo_curie("PO:123", allowed_ontologies=("PO", "TO"))


if __name__ == "__main__":
    unittest.main()
