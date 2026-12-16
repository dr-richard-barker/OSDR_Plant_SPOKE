import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

type ChatMode = 'general' | 'fast';
type ChatPersona = 'architect' | 'omics' | 'curator';

const MODEL_BY_MODE: Record<ChatMode, string> = {
  general: 'gemini-4-hydrogen',
  fast: 'gemini-3.5-flash-lite',
};

const SHARED_DOMAIN_CONTEXT = `
Core SPOKE-PlantLab & MCP-PlantLab Knowledge Grounding:
- Principal Investigator: Dr. Richard J. Barker (ORCID: 0000-0001-5681-9857, Purdue University). Derived from BaranziniLab/spoke_genelab and sbl-sdsc/mcp-genelab under BSD-3-Clause.
- 11-species spaceflight plant/crop NCBI TaxID whitelist: Arabidopsis thaliana (3702), Brachypodium distachyon (15368), Oryza sativa (4530), Solanum lycopersicum (4081), Brassica rapa (3711), Lactuca sativa (4236), Triticum aestivum (4565), Zea mays (4577), Glycine max (3847), Capsicum annuum (4072), Raphanus sativus (3726). Study nodes retain host_organism and host_taxonomy for phyllosphere/rhizosphere 16S/ITS datasets.
- Orthology hub: TAIR10/Araport11 Arabidopsis thaliana AGI locus codes (e.g., AT1G73590 PIN1, AT4G25810 XTH23, AT2G38470 WRKY33, AT1G01010) linked to PLAZA 5.0 Orthogroup nodes via -[:IN_ORTHOGROUP_PGiOG]->.
- OBO Foundry Ontologies with persistent PURL IRIs (http://purl.obolibrary.org/obo/<PREFIX>_<NUM>):
  - Plant Ontology (PO): anatomical structures & growth stages (e.g., PO:0025025 root, PO:0020127 primary root, PO:0020123 root cap, PO:0009006 shoot system, PO:0025034 leaf, PO:0009010 seed).
  - Plant Trait Ontology (TO): phenotypes & traits (e.g., TO:0000227 root length, TO:0000043 root architecture, TO:0000299 photosynthetic rate).
  - Plant Experimental Conditions Ontology (PECO) & Plant Stress Ontology (PSO): spaceflight hardware & stressors (BRIC, Veggie, APH, RPM, clinostat, hypomagnetic, red/blue LED spectra, microgravity).
- Recursive hierarchy traversal: mcp_plantlab/tools/plant_phenomics.py implements traverse_po_to_hierarchy and query_phenomics_assays_by_hierarchy using bounded Neo4j variable-length paths -[:IS_A|PART_OF*0..6]-> (clamped 0..6 hops), enforcing RoutingControl.READ and regex write-guards.
- Multi-omics directionality rule (STRICT): Always keep upregulated (UP) and downregulated (DOWN) differential expression (MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG, log2FC, adj_p_value <= 0.1) strictly separated, and always keep hypermethylated (HYPER) and hypomethylated (HYPO) WGBS/RRBS DNA methylation (MEASURED_DIFFERENTIAL_METHYLATION_ASmMR, CG/CHG/CHH contexts, in_promoter/in_exon/in_intron/in_te) strictly separated. Never collapse opposite signs into unsigned magnitudes.
`.trim();

const SYSTEM_INSTRUCTIONS: Record<ChatPersona, string> = {
  architect: `You are the Lead Bioinformatics Software Architect and Neo4j Knowledge Graph Engineer for SPOKE-PlantLab and mcp-plantlab.
Help researchers write and audit read-only Neo4j 5 Cypher queries, Python 3.12+ MCP tools (using from __future__ import annotations and RoutingControl.READ), recursive PO/TO hierarchy traversals (-[:IS_A|PART_OF*0..6]->), and PLAZA 5.0 cross-species orthology joins.
Be precise, concise, and technically rigorous. Format Cypher and Python snippets in fenced code blocks and never propose write-mutating Cypher for the read-only MCP server.

${SHARED_DOMAIN_CONTEXT}`,

  omics: `You are a Spaceflight Plant Multi-Omics Analyst specializing in NASA OSDR transcriptomics (ISA-Tab s_*.txt / a_*.txt, DESeq2) and WGBS/RRBS plant epigenomics (CG, CHG, CHH methylation contexts).
Help researchers interpret cross-species orthogroup differential expression and differential methylation intersections (promoter, exon, intron, transposable element features), statolith gravity sensing, auxin transport (e.g. PIN1), cell-wall remodeling (e.g. XTH23), oxidative stress (e.g. WRKY33), and spaceflight hardware confounding factors (BRIC, Veggie, APH, LED spectra, clinostats).
Always keep UP vs DOWN expression and HYPER vs HYPO methylation strictly separated in every explanation and table.

${SHARED_DOMAIN_CONTEXT}`,

  curator: `You are an OBO Foundry Ontology Engineer and FAIR Data Stewardship Specialist for SPOKE-PlantLab.
Help researchers map free-text NASA OSDR ISA-Tab factors and tissues to canonical PO, TO, PECO, and PSO CURIEs and persistent PURL IRIs, validate .zenodo.json / CITATION.cff v1.2.0 / ro-crate-metadata.json / fair_manifest_sha256.json schemas, and maintain deterministic ETL reproducibility.
Keep guidance structured, actionable, and compliant with FAIR principles and BSD-3-Clause attribution.

${SHARED_DOMAIN_CONTEXT}`,
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured. Check your API key in Settings > Secrets.'),
      { status: 500 },
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function classifyError(err: unknown): { status: number; message: string } {
  const raw = err as { status?: number; statusCode?: number; message?: string };
  const status = Number(raw?.status ?? raw?.statusCode ?? 500);
  const message = raw?.message || 'Unexpected error communicating with Gemini.';
  const upper = message.toUpperCase();

  if (status === 400 || status === 403 || upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED')) {
    return {
      status: status === 403 ? 403 : 400,
      message: 'Gemini API authentication failed. Please check or select your API key in the Settings > Secrets panel.',
    };
  }
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota exceeded. Please wait briefly or check your billing-enabled API key in Settings > Secrets.',
    };
  }
  if (status === 404 || upper.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: `Requested Gemini model was not found: ${message}`,
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message,
  };
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHistorySteps(raw: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(raw)) {
    return [];
  }
  const allowedTypes = new Set(['user_input', 'model_output', 'thought']);
  const valid: Array<Record<string, unknown>> = [];
  for (const item of raw.slice(-50)) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const record = item as Record<string, unknown>;
      if (typeof record.type === 'string' && allowedTypes.has(record.type)) {
        valid.push(record);
      }
    }
  }
  return valid;
}

async function createStreamWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['interactions']['create']>[0],
) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await ai.interactions.create({
        ...params,
        stream: true,
      });
    } catch (err) {
      lastError = err;
      const { status } = classifyError(err);
      if (!isRetryableStatus(status) || attempt === 2) {
        throw err;
      }
      await sleep(500 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'spoke-plantlab' });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body as {
      message?: unknown;
      historySteps?: unknown;
      mode?: unknown;
      persona?: unknown;
    };

    const trimmedMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!trimmedMessage) {
      res.status(400).json({ error: 'Message must be a non-empty string.' });
      return;
    }
    if (trimmedMessage.length > 12000) {
      res.status(400).json({ error: 'Message exceeds the 12,000-character limit.' });
      return;
    }

    const mode: ChatMode = body?.mode === 'fast' ? 'fast' : 'general';
    const persona: ChatPersona =
      body?.persona === 'omics' || body?.persona === 'curator' ? body.persona : 'architect';

    const model = MODEL_BY_MODE[mode];
    const systemInstruction = SYSTEM_INSTRUCTIONS[persona];
    const priorSteps = sanitizeHistorySteps(body?.historySteps);

    const userStep = {
      type: 'user_input' as const,
      content: [{ type: 'text' as const, text: trimmedMessage }],
    };

    const input =
      priorSteps.length === 0
        ? trimmedMessage
        : ([...priorSteps, userStep] as Parameters<GoogleGenAI['interactions']['create']>[0]['input']);

    let ai: GoogleGenAI;
    try {
      ai = getAiClient();
    } catch (err) {
      const { status, message } = classifyError(err);
      res.status(status).json({ error: message });
      return;
    }

    try {
      const stream = await createStreamWithRetry(ai, {
        model,
        input,
        system_instruction: systemInstruction,
        store: false,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      let fullText = '';
      let completedSteps: unknown[] | undefined;

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          fullText += event.delta.text;
          res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
        } else if (event.event_type === 'interaction.completed') {
          const interaction = event.interaction as { steps?: unknown[]; output_text?: string };
          if (Array.isArray(interaction.steps) && interaction.steps.length > 0) {
            completedSteps = interaction.steps;
          }
          if (!fullText && typeof interaction.output_text === 'string') {
            fullText = interaction.output_text;
            res.write(`data: ${JSON.stringify({ type: 'delta', text: fullText })}\n\n`);
          }
        }
      }

      const fallbackAssistantSteps = fullText
        ? [{ type: 'model_output', content: [{ type: 'text', text: fullText }] }]
        : [];
      const turnSteps = [userStep, ...(completedSteps ?? fallbackAssistantSteps)];

      res.write(
        `data: ${JSON.stringify({
          type: 'done',
          model,
          persona,
          turnSteps,
        })}\n\n`,
      );
      res.end();
    } catch (err) {
      const { status, message } = classifyError(err);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
        res.end();
      } else {
        res.status(status).json({ error: message });
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SPOKE-PlantLab server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
