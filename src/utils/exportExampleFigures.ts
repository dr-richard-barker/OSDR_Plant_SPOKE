import JSZip from 'jszip';
import {
  PUBLICATION_EXAMPLES,
  PublicationExample,
  buildExampleGraphJson,
  buildPublicationSvgString,
} from '../data/exampleKnowledgeGraphs';

const SVG_HEADER_HEIGHT = 68;
const SVG_FOOTER_HEIGHT = 54;

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function getPublicationExportDimensions(example: PublicationExample): {
  width: number;
  height: number;
} {
  return {
    width: example.width,
    height: example.height + SVG_HEADER_HEIGHT + SVG_FOOTER_HEIGHT,
  };
}

/**
 * Rasterizes a self-contained SVG string onto a high-DPI offscreen canvas (default 3x = ~300 DPI
 * for full double-column journal plates) on a crisp white print background.
 */
export async function svgStringToPngBlob(
  svgString: string,
  width: number,
  height: number,
  scale = 3
): Promise<Blob> {
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to decode SVG for PNG rasterization.'));
      img.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas rendering context is unavailable.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(image, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0)
    );
    if (!pngBlob) {
      throw new Error('Failed to encode high-resolution PNG.');
    }
    return pngBlob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export function downloadExampleSvg(example: PublicationExample): void {
  const svg = buildPublicationSvgString(example);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `${example.id}.svg`);
}

export async function downloadExamplePng(example: PublicationExample): Promise<void> {
  const svg = buildPublicationSvgString(example);
  const { width, height } = getPublicationExportDimensions(example);
  const pngBlob = await svgStringToPngBlob(svg, width, height, 3);
  triggerBlobDownload(pngBlob, `${example.id}_300dpi.png`);
}

export function downloadExampleJson(example: PublicationExample): void {
  const json = buildExampleGraphJson(example);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, `${example.id}.json`);
}

function buildManuscriptCompanionMarkdown(): string {
  const sections = PUBLICATION_EXAMPLES.map((ex) => {
    const takeaways = ex.takeaways.map((t, idx) => `${idx + 1}. ${t}`).join('\n');
    return `## Figure ${ex.figureNumber}: ${ex.shortTitle}

**Research Question:** ${ex.question}

**Subtitle:** ${ex.subtitle}

**Summary:** ${ex.summary}

**Figure Caption:**
> ${ex.figureCaption}

**Key Scientific Takeaways:**
${takeaways}

**MCP Tool Call (\`mcp-plantlab\`):**
\`\`\`
${ex.mcpTool}
\`\`\`

**Reproducible Read-Only Cypher Query:**
\`\`\`cypher
${ex.cypher}
\`\`\`

**Included Files:**
- Vector SVG: \`svg/${ex.id}.svg\`
- 300 DPI PNG: \`png_300dpi/${ex.id}_300dpi.png\`
- Structured Graph JSON: \`json/${ex.id}.json\`
`;
  });

  return `# SPOKE-PlantLab Publication Knowledge Graph Figures (Figures 1–5)

Curated, publication-ready knowledge graphs illustrating the 5 primary spaceflight plant biology research questions addressed by **SPOKE-PlantLab** and **mcp-plantlab**.

- **Author:** Richard J. Barker (ORCID: 0000-0001-5681-9857), Purdue University
- **License:** BSD-3-Clause
- **Formats:** Vector SVG (editable in Illustrator / Inkscape / LaTeX), 300 DPI PNG (2880×1746 px on white print paper), and structured Graph JSON

---

${sections.join('\n---\n\n')}
`;
}

export async function downloadAllExamplesZip(): Promise<void> {
  const zip = new JSZip();
  const svgFolder = zip.folder('svg');
  const pngFolder = zip.folder('png_300dpi');
  const jsonFolder = zip.folder('json');

  for (const example of PUBLICATION_EXAMPLES) {
    const svg = buildPublicationSvgString(example);
    const json = buildExampleGraphJson(example);
    const { width, height } = getPublicationExportDimensions(example);
    const pngBlob = await svgStringToPngBlob(svg, width, height, 3);

    svgFolder?.file(`${example.id}.svg`, svg);
    pngFolder?.file(`${example.id}_300dpi.png`, pngBlob);
    jsonFolder?.file(`${example.id}.json`, json);
  }

  zip.file('MANUSCRIPT_CAPTIONS_AND_CYPHER.md', buildManuscriptCompanionMarkdown());

  const archiveBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(archiveBlob, 'spoke-plantlab-publication-examples.zip');
}
