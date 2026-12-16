import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { OPENROUTER_MODELS } from './src/data/openRouterModels';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const OPENROUTER_CHAT_COMPLETIONS_URL = 'https://openrouter.ai/api/v1/chat/completions';

type ChatPersona = 'architect' | 'omics' | 'curator';
type ChatRole = 'user' | 'assistant';
type ChatMessage = { role: ChatRole; content: string };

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

class OpenRouterRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'OpenRouterRequestError';
  }
}

function getOpenRouterApiKey(): string {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new OpenRouterRequestError(
      'OPENROUTER_API_KEY is not configured. Add your key to the server environment.',
      500,
    );
  }
  return apiKey;
}

function classifyError(err: unknown): { status: number; message: string } {
  const raw = err as { status?: number; message?: string; name?: string };
  const status = Number(raw?.status ?? 500);
  const message = raw?.message || 'Unexpected error communicating with OpenRouter.';

  if (status === 401 || status === 403) {
    return {
      status,
      message: 'OpenRouter authentication failed. Check the OPENROUTER_API_KEY configured on the server.',
    };
  }
  if (status === 429) {
    return {
      status: 429,
      message: 'OpenRouter rate limit or quota exceeded. Please wait briefly or check your OpenRouter account.',
    };
  }
  if (status === 404) {
    return { status: 404, message: `OpenRouter model was not found: ${message}` };
  }
  if (raw?.name === 'AbortError') {
    return { status: 499, message: 'The request was cancelled.' };
  }
  if (err instanceof OpenRouterRequestError) {
    return { status, message };
  }
  return { status: 502, message: 'Unable to communicate with OpenRouter. Please try again.' };
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHistory(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.slice(-50).flatMap((item): ChatMessage[] => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return [];
    }
    const record = item as Record<string, unknown>;
    if (
      (record.role !== 'user' && record.role !== 'assistant') ||
      typeof record.content !== 'string' ||
      !record.content.trim() ||
      record.content.length > 12000
    ) {
      return [];
    }
    return [{ role: record.role, content: record.content }];
  });
}

async function createStreamWithRetry(
  apiKey: string,
  model: string,
  messages: Array<{ role: 'system' | ChatRole; content: string }>,
  signal: AbortSignal,
): Promise<globalThis.Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    let response: globalThis.Response;
    try {
      response = await fetch(OPENROUTER_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || `http://localhost:${PORT}`,
          'X-Title': 'SPOKE-PlantLab',
        },
        body: JSON.stringify({
          model,
          messages,
          stream: true,
          max_tokens: 4096,
        }),
        signal,
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || attempt === 2) {
        throw err;
      }
      await sleep(500 * Math.pow(2, attempt));
      continue;
    }

    if (response.ok) {
      return response;
    }

    const responseText = await response.text();
    let providerMessage = '';
    try {
      const body = JSON.parse(responseText) as { error?: { message?: unknown } };
      if (typeof body.error?.message === 'string') {
        providerMessage = body.error.message;
      }
    } catch {
      // Use the status-based message when OpenRouter did not return JSON.
    }
    const error = new OpenRouterRequestError(
      providerMessage || `OpenRouter request failed with status ${response.status}.`,
      response.status,
    );
    if (!isRetryableStatus(response.status) || attempt === 2) {
      throw error;
    }
    await sleep(500 * Math.pow(2, attempt));
  }

  throw new Error('OpenRouter request failed after retries.');
}

function readStreamData(data: string): string | null {
  if (!data || data === '[DONE]') {
    return null;
  }

  const payload = JSON.parse(data) as {
    error?: { message?: unknown };
    choices?: Array<{ delta?: { content?: unknown } }>;
  };
  if (payload.error) {
    const message = typeof payload.error.message === 'string'
      ? payload.error.message
      : 'OpenRouter returned a streaming error.';
    throw new OpenRouterRequestError(message, 502);
  }

  const content = payload.choices?.[0]?.delta?.content;
  return typeof content === 'string' ? content : null;
}

async function streamResponse(
  upstream: globalThis.Response,
  onText: (text: string) => void,
): Promise<string> {
  if (!upstream.body) {
    throw new Error('OpenRouter returned an empty response stream.');
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  const processLine = (line: string) => {
    if (!line.startsWith('data:')) {
      return;
    }
    const text = readStreamData(line.slice(5).trim());
    if (text) {
      fullText += text;
      onText(text);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    lines.forEach(processLine);
  }

  buffer += decoder.decode();
  if (buffer) {
    processLine(buffer);
  }
  return fullText;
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
      history?: unknown;
      model?: unknown;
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

    if (
      typeof body?.model !== 'string' ||
      !OPENROUTER_MODELS.some((availableModel) => availableModel.id === body.model)
    ) {
      res.status(400).json({ error: 'Select a supported OpenRouter model.' });
      return;
    }

    const model = body.model;
    const persona: ChatPersona =
      body?.persona === 'omics' || body?.persona === 'curator' ? body.persona : 'architect';
    const messages = [
      { role: 'system' as const, content: SYSTEM_INSTRUCTIONS[persona] },
      ...sanitizeHistory(body?.history),
      { role: 'user' as const, content: trimmedMessage },
    ];

    let apiKey: string;
    try {
      apiKey = getOpenRouterApiKey();
    } catch (err) {
      const { status, message } = classifyError(err);
      res.status(status).json({ error: message });
      return;
    }

    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    try {
      const stream = await createStreamWithRetry(apiKey, model, messages, controller.signal);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const fullText = await streamResponse(stream, (text) => {
        res.write(`data: ${JSON.stringify({ type: 'delta', text })}\n\n`);
      });

      res.write(`data: ${JSON.stringify({ type: 'done', model, text: fullText })}\n\n`);
      res.end();
    } catch (err) {
      if (res.destroyed) {
        return;
      }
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
