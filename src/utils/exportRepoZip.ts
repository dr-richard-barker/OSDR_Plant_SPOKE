import JSZip from 'jszip';
import { METADATA_AND_SCHEMA_FILES, type RepoFileSpec } from '../data/repoMetadataAndSchema';
import { PYTHON_AND_DOCS_FILES } from '../data/repoPythonAndDocs';
import { GRAPH_EDGES, GRAPH_NODES } from '../data/plantGraphData';

export const ALL_REPO_FILES: RepoFileSpec[] = [
  ...METADATA_AND_SCHEMA_FILES,
  ...PYTHON_AND_DOCS_FILES,
];

export async function computeSha256Hex(content: string): Promise<string> {
  const bytes = new TextEncoder().encode(content);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function buildGraphPreviewJsonString(): string {
  const payload = {
    schema_version: '0.1.0',
    generated_utc: new Date().toISOString(),
    source: 'SPOKE-PlantLab Interactive Export',
    elements: {
      nodes: GRAPH_NODES.map((n) => ({ data: { ...n, name: n.displayName } })),
      edges: GRAPH_EDGES.map((e) => ({ data: { ...e } })),
    },
  };
  return JSON.stringify(payload, null, 2) + '\n';
}

export async function downloadFairRepositoryZip(): Promise<{
  fileCount: number;
  manifestHash: string;
}> {
  const zip = new JSZip();
  const root = zip.folder('spoke-plant-genelab');
  if (!root) {
    throw new Error('Unable to initialize ZIP root directory.');
  }

  const artifacts: Record<string, string> = {};

  for (const file of ALL_REPO_FILES) {
    root.file(file.path, file.content);
    artifacts[file.path] = await computeSha256Hex(file.content);
  }

  const previewJson = buildGraphPreviewJsonString();
  root.file('docs/assets/graph-preview.json', previewJson);
  artifacts['docs/assets/graph-preview.json'] = await computeSha256Hex(previewJson);

  const manifestObj = {
    pipeline: 'spoke-plantlab.fair_release_packager',
    schema_version: '0.1.0',
    orcid: '0000-0001-5681-9857',
    license: 'BSD-3-Clause',
    generated_utc: new Date().toISOString(),
    artifact_count: Object.keys(artifacts).length,
    artifacts,
  };
  const manifestText = JSON.stringify(manifestObj, null, 2) + '\n';
  root.file('fair_manifest_sha256.json', manifestText);
  const manifestHash = await computeSha256Hex(manifestText);

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'spoke-plant-genelab-v0.1.0-fair.zip';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);

  return {
    fileCount: Object.keys(artifacts).length + 1,
    manifestHash,
  };
}

export function downloadSingleTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
