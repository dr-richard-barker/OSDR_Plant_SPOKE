import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import {
  Check,
  Copy,
  RotateCcw,
  Send,
  Square,
  AlertCircle,
  BookOpen,
  Dna,
  Network,
} from 'lucide-react';

type ChatMode = 'general' | 'fast';
type ChatPersona = 'architect' | 'omics' | 'curator';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: string;
  persona?: ChatPersona;
  isStreaming?: boolean;
}

interface PersonaConfig {
  id: ChatPersona;
  title: string;
  shortTitle: string;
  subtitle: string;
  prompts: string[];
}

const PERSONAS: PersonaConfig[] = [
  {
    id: 'architect',
    title: 'Plant KG & Cypher Architect',
    shortTitle: 'KG Architect',
    subtitle: 'Neo4j 5 schema, read-only MCP tools, -[:IS_A|PART_OF*0..6]-> hierarchy traversals, PLAZA 5.0 orthology.',
    prompts: [
      'Write a read-only Cypher query using -[:IS_A|PART_OF*0..6]-> to roll up root cap (PO:0020123) assays into root (PO:0025025) across Arabidopsis and Oryza sativa.',
      'How does mcp_plantlab/tools/plant_phenomics.py enforce hop clamping and prevent write-injection on Neo4j Bolt?',
      'Design a cross-species Orthogroup query linking TAIR10 AT1G73590 (PIN1) to Zea mays and Brachypodium distachyon homologs via IN_ORTHOGROUP_PGiOG.',
      'Explain why SPOKE-PlantLab re-anchors the Gene hub to TAIR10/Araport11 instead of Homo sapiens.',
    ],
  },
  {
    id: 'omics',
    title: 'Spaceflight Multi-Omics Analyst',
    shortTitle: 'Multi-Omics',
    subtitle: 'NASA OSDR DESeq2 (UP/DOWN), WGBS CG/CHG/CHH DMRs (HYPER/HYPO), BRIC/Veggie/APH hardware factors.',
    prompts: [
      'How should I interpret a promoter CHH hypermethylation DMR paired with downregulated DESeq2 expression in Arabidopsis PIN1 under microgravity?',
      'Compare how CG, CHG, and CHH methylation contexts behave in plant transposable elements vs gene promoters during spaceflight stress.',
      'Why must UP/DOWN differential expression and HYPER/HYPO differential methylation remain strictly separated in orthogroup intersections?',
      'Which PECO experimental factors differentiate BRIC, Veggie, and APH growth hardware in NASA OSDR plant datasets?',
    ],
  },
  {
    id: 'curator',
    title: 'OBO Ontology & FAIR Curator',
    shortTitle: 'FAIR Curator',
    subtitle: 'PO/TO/PECO/PSO persistent PURL IRIs, .zenodo.json, CITATION.cff v1.2.0, SHA-256 ETL manifests.',
    prompts: [
      'Map NASA OSDR ISA-Tab tissue strings ("7-day etiolated primary root tip", "rosette leaf blade") to canonical PO CURIEs and PURL IRIs.',
      'What fields are required to keep CITATION.cff v1.2.0 and .zenodo.json synchronized for automated Zenodo DOI minting?',
      'How should host_organism and host_taxonomy be structured on Study nodes for phyllosphere and rhizosphere 16S/ITS amplicon studies?',
      'Review the FAIR provenance checklist for generating fair_manifest_sha256.json alongside Neo4j bulk-import TSV tables.',
    ],
  },
];

const MODEL_LABELS: Record<ChatMode, { id: string; label: string; detail: string }> = {
  general: {
    id: 'gemini-4-hydrogen',
    label: 'Balanced',
    detail: 'gemini-4-hydrogen · General reasoning',
  },
  fast: {
    id: 'gemini-3.5-flash-lite',
    label: 'Fast',
    detail: 'gemini-3.5-flash-lite · Low-latency lookup',
  },
};

function formatTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderInlineFormatting(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 mx-0.5 text-[12px] font-mono bg-slate-100 text-slate-800 border border-slate-200 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="my-2.5 border border-slate-200 rounded-md overflow-hidden bg-slate-900 text-slate-100">
      <div className="h-7 px-3 bg-slate-800 border-b border-slate-700 flex items-center justify-between text-[11px] font-mono text-slate-300">
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-teal-400" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FormattedMessageBody({ content }: { content: string }) {
  const segments: Array<{ type: 'text' | 'code'; content: string; language?: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: content.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      language: match[1] || 'text',
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', content: content.slice(lastIndex) });
  }

  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed text-slate-800">
      {segments.map((segment, segIdx) => {
        if (segment.type === 'code') {
          return (
            <CodeBlock
              key={segIdx}
              language={segment.language ?? 'text'}
              code={segment.content}
            />
          );
        }

        const blocks = segment.content.split(/\n{2,}/).filter((b) => b.trim().length > 0);
        return (
          <div key={segIdx} className="space-y-2">
            {blocks.map((block, bIdx) => {
              const lines = block.split('\n');
              const isHeading = lines.length === 1 && /^#{1,3}\s+/.test(lines[0]);
              if (isHeading) {
                const headingText = lines[0].replace(/^#{1,3}\s+/, '');
                return (
                  <h4 key={bIdx} className="text-sm font-semibold text-slate-900 pt-1">
                    {renderInlineFormatting(headingText)}
                  </h4>
                );
              }

              const isUnorderedList = lines.every((l) => /^\s*[-*]\s+/.test(l));
              if (isUnorderedList) {
                return (
                  <ul key={bIdx} className="list-disc pl-5 space-y-1">
                    {lines.map((line, lIdx) => (
                      <li key={lIdx}>{renderInlineFormatting(line.replace(/^\s*[-*]\s+/, ''))}</li>
                    ))}
                  </ul>
                );
              }

              const isOrderedList = lines.every((l) => /^\s*\d+\.\s+/.test(l));
              if (isOrderedList) {
                return (
                  <ol key={bIdx} className="list-decimal pl-5 space-y-1">
                    {lines.map((line, lIdx) => (
                      <li key={lIdx}>{renderInlineFormatting(line.replace(/^\s*\d+\.\s+/, ''))}</li>
                    ))}
                  </ol>
                );
              }

              return (
                <p key={bIdx} className="whitespace-pre-wrap">
                  {renderInlineFormatting(block)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function BioinformaticsChat() {
  const [persona, setPersona] = useState<ChatPersona>('architect');
  const [mode, setMode] = useState<ChatMode>('general');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historySteps, setHistorySteps] = useState<Array<Record<string, unknown>>>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activePersona = PERSONAS.find((p) => p.id === persona) ?? PERSONAS[0];
  const activeModel = MODEL_LABELS[mode];

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
    );
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setMessages([]);
    setHistorySteps([]);
    setError(null);
    setLastFailedPrompt(null);
  };

  const sendMessage = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text || isLoading) {
      return;
    }

    setError(null);
    setLastFailedPrompt(null);
    if (!promptOverride) {
      setInput('');
    }

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;
    const timestamp = formatTime();

    const userMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: text,
      timestamp,
      persona,
    };

    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp,
      model: activeModel.id,
      persona,
      isStreaming: true,
    };

    const currentHistorySnapshot = historySteps;
    setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          historySteps: currentHistorySnapshot,
          mode,
          persona,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errMessage = `Request failed with status ${response.status}`;
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson.error) {
            errMessage = errJson.error;
          }
        } catch {
          // Non-JSON error body
        }
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error('Empty response stream from server.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const line = rawEvent.trim();
          if (!line.startsWith('data:')) {
            continue;
          }
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) {
            continue;
          }
          const payload = JSON.parse(payloadStr) as {
            type: 'delta' | 'done' | 'error';
            text?: string;
            error?: string;
            model?: string;
            turnSteps?: Array<Record<string, unknown>>;
          };

          if (payload.type === 'delta' && payload.text) {
            accumulatedText += payload.text;
            const snapshot = accumulatedText;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: snapshot } : m,
              ),
            );
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'Error during response generation.');
          } else if (payload.type === 'done') {
            if (Array.isArray(payload.turnSteps) && payload.turnSteps.length > 0) {
              setHistorySteps((prev) => [...prev, ...payload.turnSteps!]);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, isStreaming: false, model: payload.model ?? m.model }
                  : m,
              ),
            );
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? { ...m, isStreaming: false } : m)),
      );
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to reach Gemini assistant.';
      setError(message);
      setLastFailedPrompt(text);
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId && m.id !== userMsgId));
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const turnCount = Math.floor(messages.filter((m) => m.role === 'user').length);

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-slate-50">
      {/* Left Configuration Rail */}
      <aside className="w-80 shrink-0 bg-white border-r border-slate-200 flex flex-col min-h-0">
        <div className="p-4 border-b border-slate-200">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Bioinformatics Role
          </h2>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Sets the specialist system instruction grounded on SPOKE-PlantLab schema and ontologies.
          </p>

          <div className="mt-3 space-y-2">
            {PERSONAS.map((item) => {
              const selected = item.id === persona;
              const Icon =
                item.id === 'architect' ? Network : item.id === 'omics' ? Dna : BookOpen;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPersona(item.id)}
                  className={`w-full text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                    selected
                      ? 'border-teal-700 bg-teal-50/40 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        selected ? 'text-teal-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-xs font-semibold">{item.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-500">{item.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Model Speed Mode */}
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Inference Profile
            </span>
            <span className="text-[11px] font-mono text-slate-500">{activeModel.id}</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-md border border-slate-200">
            {(['general', 'fast'] as ChatMode[]).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {MODEL_LABELS[m].label}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">{activeModel.detail}</p>
        </div>

        {/* Curated Quick Prompts */}
        <div className="flex-1 overflow-y-auto p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Domain Prompts
          </h3>
          <div className="mt-2.5 space-y-2">
            {activePersona.prompts.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isLoading}
                onClick={() => void sendMessage(prompt)}
                className="w-full text-left p-2.5 text-xs leading-snug text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 border border-slate-200 rounded-md transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Reset Conversation */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={handleReset}
            disabled={messages.length === 0 && !error}
            className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-200 rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Conversation
          </button>
        </div>
      </aside>

      {/* Main Conversation Stage */}
      <section className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Sub-header telemetry bar */}
        <div className="h-11 shrink-0 bg-white border-b border-slate-200 px-6 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-900 truncate">{activePersona.title}</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500 truncate">
              Multi-turn session with stateless step history
            </span>
          </div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
            {activeModel.id} · {turnCount} {turnCount === 1 ? 'turn' : 'turns'}
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-md p-6">
                <h1 className="text-base font-semibold text-slate-900">
                  SPOKE-PlantLab Research Assistant
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Ask questions about Neo4j 5 read-only Cypher queries, recursive{' '}
                  <code className="px-1 py-0.5 text-xs font-mono bg-slate-100 border border-slate-200 rounded">
                    -[:IS_A|PART_OF*0..6]-&gt;
                  </code>{' '}
                  Plant Ontology traversals, NASA OSDR differential expression and{' '}
                  <code className="px-1 py-0.5 text-xs font-mono bg-slate-100 border border-slate-200 rounded">
                    CG/CHG/CHH
                  </code>{' '}
                  methylation intersections, or FAIR Zenodo metadata curation.
                </p>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activePersona.prompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-left p-3 text-xs leading-relaxed text-slate-700 bg-slate-50 hover:bg-teal-50/40 hover:border-teal-700/40 border border-slate-200 rounded-md transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const personaMeta = PERSONAS.find((p) => p.id === msg.persona);
                return (
                  <article
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`w-full rounded-md border ${
                        isUser
                          ? 'max-w-2xl bg-teal-50/40 border-teal-700/25 px-4 py-3'
                          : 'bg-white border-slate-200 px-5 py-4'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-2 text-[11px] font-mono text-slate-500">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-slate-700">
                            {isUser ? 'Researcher' : personaMeta?.shortTitle ?? 'Assistant'}
                          </span>
                          {!isUser && msg.model && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span>{msg.model}</span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0 tabular-nums">
                          <span>{msg.timestamp}</span>
                          {!isUser && !msg.isStreaming && msg.content && (
                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                              title="Copy response"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-3 h-3 text-teal-700" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {copiedId === msg.id ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </div>
                      </div>

                      {isUser ? (
                        <p className="text-[13.5px] leading-relaxed text-slate-900 whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      ) : msg.content ? (
                        <FormattedMessageBody content={msg.content} />
                      ) : (
                        <p className="text-xs font-mono text-slate-500">
                          Synthesizing response…
                        </p>
                      )}

                      {msg.isStreaming && msg.content && (
                        <div className="mt-2 text-[11px] font-mono text-teal-700">
                          Streaming…
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3.5 flex items-start justify-between gap-3 text-xs text-red-800">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <p className="leading-relaxed">{error}</p>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(lastFailedPrompt)}
                    className="px-2.5 py-1 text-xs font-medium bg-white border border-red-300 text-red-800 hover:bg-red-100 rounded shrink-0 cursor-pointer"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            <div ref={threadEndRef} />
          </div>
        </div>

        {/* Sticky Bottom Composer */}
        <div className="shrink-0 bg-white border-t border-slate-200 px-6 py-3.5">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2.5">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                placeholder={`Ask ${activePersona.shortTitle} about PO/TO traversals, Cypher queries, OSDR multi-omics, or FAIR metadata…`}
                disabled={isLoading}
                className="flex-1 resize-none rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 disabled:bg-slate-50"
              />
              {isLoading ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="h-10 px-4 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={!input.trim()}
                  className="h-10 px-4 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>Enter to send · Shift+Enter for new line</span>
              <span className="font-mono tabular-nums">{input.length} / 12000</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
