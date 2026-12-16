from __future__ import annotations

import sys
import types
import unittest
from typing import Any


# Provide a lightweight neo4j stub when running offline without the neo4j driver installed.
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
    build_hierarchy_traversal_cypher,
    clamp_hops,
    normalize_obo_curie,
    query_phenomics_assays_by_hierarchy,
    traverse_po_to_hierarchy,
)


class _FakeRecord:
    def __init__(self, payload: dict[str, Any]) -> None:
        self._payload = payload

    def data(self) -> dict[str, Any]:
        return dict(self._payload)


class _FakeReadDriver:
    def __init__(self, rows: list[dict[str, Any]]) -> None:
        self.rows = rows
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


class PlantPhenomicsHierarchyTests(unittest.TestCase):
    def test_hop_clamping_bounds(self) -> None:
        self.assertEqual(clamp_hops(-3), 0)
        self.assertEqual(clamp_hops(0), 0)
        self.assertEqual(clamp_hops(4), 4)
        self.assertEqual(clamp_hops(99), 6)
        with self.assertRaises(TypeError):
            clamp_hops(True)

    def test_obo_curie_validation(self) -> None:
        curie, prefix, iri = normalize_obo_curie("po:0025025", allowed_ontologies=("PO", "TO"))
        self.assertEqual(curie, "PO:0025025")
        self.assertEqual(prefix, "PO")
        self.assertEqual(iri, "http://purl.obolibrary.org/obo/PO_0025025")

        with self.assertRaises(ValueError):
            normalize_obo_curie("UBERON:0002107", allowed_ontologies=("PO", "TO"))

    def test_variable_length_cypher_generation(self) -> None:
        desc_cypher = build_hierarchy_traversal_cypher(max_hops=6, direction="descendants")
        self.assertIn("(term)-[:IS_A|PART_OF*0..6]->(root)", desc_cypher)

        anc_cypher = build_hierarchy_traversal_cypher(
            max_hops=3, direction="ancestors", include_part_of=False
        )
        self.assertIn("(root)-[:IS_A*0..3]->(term)", anc_cypher)

    def test_recursive_po_hierarchy_tree_and_read_routing(self) -> None:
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
                    "curie": "PO:0009005",
                    "name": "root",
                    "iri": "http://purl.obolibrary.org/obo/PO_0009005",
                    "ontology": "PO",
                    "min_hops": 1,
                    "relation_path": ["PART_OF"],
                    "node_path": ["PO:0009005", "PO:0025025"],
                    "node_labels": ["Anatomy"],
                },
                {
                    "curie": "PO:0020127",
                    "name": "primary root",
                    "iri": "http://purl.obolibrary.org/obo/PO_0020127",
                    "ontology": "PO",
                    "min_hops": 2,
                    "relation_path": ["IS_A", "PART_OF"],
                    "node_path": ["PO:0020127", "PO:0009005", "PO:0025025"],
                    "node_labels": ["Anatomy"],
                },
            ]
        )
        res = traverse_po_to_hierarchy(driver, "PO:0025025", max_hops=6, direction="descendants")  # type: ignore[arg-type]
        self.assertEqual(driver.calls[0]["routing"], RoutingControl.READ)
        self.assertIn("-[:IS_A|PART_OF*0..6]->", driver.calls[0]["query"])
        self.assertEqual(res["term_count"], 3)
        self.assertEqual(res["tree"]["curie"], "PO:0025025")
        self.assertEqual(res["tree"]["children"][0]["curie"], "PO:0009005")
        self.assertEqual(res["tree"]["children"][0]["children"][0]["curie"], "PO:0020127")

    def test_assay_rollup_strict_directional_separation(self) -> None:
        driver = _FakeReadDriver(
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
        res = query_phenomics_assays_by_hierarchy(driver, "PO:0025025", max_hops=6)  # type: ignore[arg-type]
        self.assertEqual(res["upregulated_count"], 1)
        self.assertEqual(res["downregulated_count"], 1)
        self.assertEqual(res["upregulated"][0]["gene_id"], "TAIR:AT1G01010")
        self.assertEqual(res["downregulated"][0]["gene_id"], "TAIR:AT1G73590")


if __name__ == "__main__":
    unittest.main()
