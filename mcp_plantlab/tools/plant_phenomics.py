from __future__ import annotations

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
OBO_CURIE_PATTERN: Final[re.Pattern[str]] = re.compile(r"^(PO|TO|PECO|PSO):(\d{7})$")
FORBIDDEN_WRITE_CYPHER: Final[re.Pattern[str]] = re.compile(
    r"\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|ALTER|LOAD\s+CSV|CALL\s+dbms|"
    r"CALL\s+apoc\.(?:refactor|export|create|merge|periodic))\b",
    flags=re.IGNORECASE,
)

TraversalDirection = Literal["descendants", "ancestors", "both"]
SingleDirection = Literal["descendants", "ancestors"]

__all__ = [
    "MAX_ONTOLOGY_HOPS",
    "OBO_PURL_BASE",
    "DEFAULT_PHENOMICS_ONTOLOGIES",
    "SUPPORTED_ONTOLOGIES",
    "ALLOWED_HIERARCHY_RELATIONS",
    "TraversedOntologyTerm",
    "TraversalDirection",
    "SingleDirection",
    "clamp_hops",
    "normalize_obo_curie",
    "build_hierarchy_traversal_cypher",
    "build_recursive_hierarchy_tree",
    "traverse_po_to_hierarchy",
    "query_phenomics_assays_by_hierarchy",
    "query_orthogroup_by_ontology",
]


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
        # Narrower child structures/traits roll up toward the anchor root term:
        # e.g., (PO:0000025 root tip)-[:PART_OF]->(PO:0020127 primary root)-[:IS_A]->(PO:0009005 root)
        path_pattern = f"(term)-[:{rel_clause}*0..{hops}]->(root)"
    else:
        # Broader parent classes/organs reachable upward from the anchor term.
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
    """
    Recursively assemble traversed Neo4j shortest-path records into a cycle-safe nested tree
    rooted at ``root_curie``.
    """
    by_curie: dict[str, TraversedOntologyTerm] = {t.curie: t for t in terms}
    if root_curie not in by_curie:
        return None

    children_by_parent: dict[str, list[tuple[str, str]]] = {}
    for term in terms:
        if term.curie == root_curie or len(term.node_path) < 2:
            continue
        if direction == "descendants":
            # Path runs child -> ... -> root; parent of term is node_path[1] via relation_path[0]
            parent_curie = term.node_path[1]
            relation = term.relation_path[0] if term.relation_path else "IS_A"
        else:
            # Path runs root -> ... -> ancestor; predecessor toward root is node_path[-2]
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
    """
    Recursively traverse Plant Ontology (PO) and Plant Trait Ontology (TO) hierarchies
    in Neo4j using bounded variable-length paths (-[:IS_A|PART_OF*0..6]->).

    Parameters
    ----------
    driver:
        Initialized Neo4j Python Driver. Queries execute strictly under RoutingControl.READ.
    root_curie:
        Anchor OBO CURIE (e.g. 'PO:0025025' for root system, 'TO:0000387' for plant morphology).
    max_hops:
        Maximum traversal depth, clamped strictly to 0..6.
    direction:
        'descendants' matches (term)-[:IS_A|PART_OF*0..N]->(root) for ontology rollups;
        'ancestors' matches (root)-[:IS_A|PART_OF*0..N]->(term) for superclass lineage;
        'both' returns both bounded descendant and ancestor hierarchies around root_curie.
    ontologies:
        OBO ontology prefixes to retain (defaults to ('PO', 'TO')).
    include_part_of:
        When True (default), traverses both IS_A and PART_OF edges; when False, IS_A only.
    database:
        Optional Neo4j database name (defaults to NEO4J_DATABASE env var or 'neo4j').
    """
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
        descendants = _execute_single_direction_traversal(
            driver,
            normalized_curie,
            root_iri,
            hops=hops,
            direction="descendants",
            active_ontologies=active_ontologies,
            include_part_of=include_part_of,
            database=database,
        )
        ancestors = _execute_single_direction_traversal(
            driver,
            normalized_curie,
            root_iri,
            hops=hops,
            direction="ancestors",
            active_ontologies=active_ontologies,
            include_part_of=include_part_of,
            database=database,
        )
        return {
            "root_curie": normalized_curie,
            "root_iri": root_iri,
            "direction": "both",
            "traversal_hops": hops,
            "relation_types": ["IS_A", "PART_OF"] if include_part_of else ["IS_A"],
            "ontologies": list(active_ontologies),
            "descendants": descendants,
            "ancestors": ancestors,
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
