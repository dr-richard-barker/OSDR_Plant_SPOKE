# SPOKE-PlantLab

SPOKE-PlantLab is an interactive showcase for a FAIR plant and crop multi-omics knowledge-graph and MCP-server toolkit. It focuses on spaceflight plant biology and connects example studies, ontology terms, genes, orthogroups, and multi-omics measurements in a browser-based exploration workspace.

**Live showcase:** <https://dr-richard-barker.github.io/OSDR_Plant_SPOKE/>

## Explore

- **Graph Explorer** — explore an example plant-omics graph, filter species and ontology hierarchies, and inspect expression and methylation relationships.
- **Ontology & Orthology** — normalize example study terms to OBO Foundry identifiers and browse plant taxa and orthology mappings.
- **MCP Tools** — try read-only phenomics and epigenomics query examples and the Cypher write guard.
- **FAIR Repository** — browse example metadata, schemas, Python tools, and documentation; export the scaffold as a ZIP with a SHA-256 manifest.
- **Research Chat** — ask domain-focused questions using selectable open-weight models through OpenRouter.

The graph, mapping, MCP simulator, and repository views use data and scaffold content bundled with this showcase. They do not connect to a live Neo4j database or constitute a production data service.

## Run locally

Requirements: [Bun](https://bun.sh/) and Node.js.

```sh
bun install --frozen-lockfile
bun run dev
```

Open <http://localhost:3000>. The research chat requires an `OPENROUTER_API_KEY`; copy `.env.example` to `.env` and provide your key to enable it. The chat offers a curated set of open-weight models, which can have different latency, availability, and pricing. Keep API keys in the server environment and never expose them in browser code or a Pages build.

To create and preview a production build:

```sh
bun run build
bun run preview
```

## GitHub Pages deployment

The workflow in `.github/workflows/deploy-pages.yml` builds the Vite app with the repository subpath and deploys it whenever changes are pushed to `main` (or when manually triggered from the Actions tab). In **Settings → Pages**, set the build and deployment source to **GitHub Actions** if it is not already selected.

GitHub Pages serves static files only. The Research Chat requires the Express server and OpenRouter API key, so chat is unavailable on the Pages deployment; run the app with its server or deploy that server separately to enable it. Do not put an OpenRouter key in GitHub Pages or a `VITE_*` variable.

## Citation and related projects

Citation metadata is in [`CITATION.cff`](CITATION.cff). This project is derived from [BaranziniLab/spoke_genelab](https://github.com/BaranziniLab/spoke_genelab) and [sbl-sdsc/mcp-genelab](https://github.com/sbl-sdsc/mcp-genelab).
