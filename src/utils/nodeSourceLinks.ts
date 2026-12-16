import type { GraphNodeData } from '../data/plantGraphData';

export interface SourceDataLink {
  label: string;
  provider: string;
  url: string;
  kind: 'primary' | 'api' | 'ontology' | 'genome' | 'taxonomy';
}

const MONOCOT_TAXIDS = new Set([15368, 4530, 4565, 4577]);

function extractOsdAccession(identifier: string): { accession: string; numericId: string } | null {
  const match = identifier.match(/OSD-(\d+)/i);
  if (!match) return null;
  return {
    accession: `OSD-${match[1]}`,
    numericId: match[1],
  };
}

export function getNodeSourceLinks(node: GraphNodeData): SourceDataLink[] {
  const links: SourceDataLink[] = [];

  if (node.label === 'Study') {
    const osd = extractOsdAccession(node.identifier);
    if (osd) {
      links.push(
        {
          label: `${osd.accession} Study Record`,
          provider: 'NASA OSDR Repository',
          url: `https://osdr.nasa.gov/bio/repo/data/studies/${osd.accession}`,
          kind: 'primary',
        },
        {
          label: `${osd.accession} ISA-Tab Metadata JSON`,
          provider: 'NASA OSDR REST API',
          url: `https://osdr.nasa.gov/osdr/data/osd/meta/${osd.numericId}`,
          kind: 'api',
        },
        {
          label: `${osd.accession} Processed Files Index`,
          provider: 'NASA OSDR Files API',
          url: `https://osdr.nasa.gov/osdr/data/osd/files/${osd.numericId}`,
          kind: 'api',
        }
      );
    }
  } else if (node.label === 'Assay') {
    const osd = extractOsdAccession(node.identifier);
    if (osd) {
      links.push(
        {
          label: `${osd.accession} Study & Assay Files`,
          provider: 'NASA OSDR Repository',
          url: `https://osdr.nasa.gov/bio/repo/data/studies/${osd.accession}`,
          kind: 'primary',
        },
        {
          label: `${osd.accession} Assay File Manifest (JSON)`,
          provider: 'NASA OSDR Files API',
          url: `https://osdr.nasa.gov/osdr/data/osd/files/${osd.numericId}`,
          kind: 'api',
        }
      );
    }
  } else if (node.label === 'Mission') {
    links.push({
      label: `Search "${node.displayName}" Studies`,
      provider: 'NASA OSDR Biological Data',
      url: `https://osdr.nasa.gov/bio/repo/search?q=${encodeURIComponent(node.displayName)}&data_source=cgene`,
      kind: 'primary',
    });
  } else if (node.label === 'Gene') {
    const agi = node.identifier.replace(/^TAIR:/i, '');
    links.push(
      {
        label: `Locus ${agi}`,
        provider: 'TAIR (Arabidopsis.org)',
        url: `https://www.arabidopsis.org/servlets/TairObject?type=locus&name=${encodeURIComponent(agi)}`,
        kind: 'primary',
      },
      {
        label: `Araport11 / ThaleMine ${agi}`,
        provider: 'ThaleMine (BAR)',
        url: `https://bar.utoronto.ca/thalemine/portal.do?externalids=${encodeURIComponent(agi)}`,
        kind: 'genome',
      },
      {
        label: `Ensembl Plants ${agi}`,
        provider: 'Ensembl Plants',
        url: `https://plants.ensembl.org/Arabidopsis_thaliana/Gene/Summary?g=${encodeURIComponent(agi)}`,
        kind: 'genome',
      }
    );
  } else if (node.label === 'MGene') {
    const cleanId = node.identifier.replace(/^[A-Z]+:/, '');
    const plazaVersion =
      node.taxId && MONOCOT_TAXIDS.has(node.taxId) ? 'plaza_v5_monocots' : 'plaza_v5_dicots';
    links.push(
      {
        label: `Gene ${cleanId}`,
        provider: 'Ensembl Plants Search',
        url: `https://plants.ensembl.org/Multi/Search/Results?q=${encodeURIComponent(cleanId)}`,
        kind: 'primary',
      },
      {
        label: `PLAZA 5.0 Gene View (${cleanId})`,
        provider: plazaVersion === 'plaza_v5_monocots' ? 'PLAZA 5.0 Monocots' : 'PLAZA 5.0 Dicots',
        url: `https://bioinformatics.psb.ugent.be/plaza/versions/${plazaVersion}/genes/view/${encodeURIComponent(cleanId)}`,
        kind: 'genome',
      }
    );
  } else if (node.label === 'Orthogroup') {
    const familyId = node.identifier.replace(/^PLAZA5:/i, '');
    const plazaVersion = familyId.includes('M') ? 'plaza_v5_monocots' : 'plaza_v5_dicots';
    links.push({
      label: `Orthogroup ${familyId}`,
      provider: plazaVersion === 'plaza_v5_monocots' ? 'PLAZA 5.0 Monocots' : 'PLAZA 5.0 Dicots',
      url: `https://bioinformatics.psb.ugent.be/plaza/versions/${plazaVersion}/gene_families/view/${encodeURIComponent(familyId)}`,
      kind: 'primary',
    });
  } else if (node.label === 'MethylationRegion') {
    if (node.taxId === 3702 && node.chromosome && node.start !== undefined && node.end !== undefined) {
      links.push({
        label: `TAIR JBrowse ${node.chromosome}:${node.start.toLocaleString()}..${node.end.toLocaleString()}`,
        provider: 'TAIR Genome Browser',
        url: `https://jbrowse.arabidopsis.org/?loc=${encodeURIComponent(`${node.chromosome}:${node.start}..${node.end}`)}`,
        kind: 'genome',
      });
    } else if (
      node.taxId === 4530 &&
      node.chromosome &&
      node.start !== undefined &&
      node.end !== undefined
    ) {
      const chrNum = node.chromosome.replace(/^Chr/i, '');
      links.push({
        label: `Oryza sativa ${node.chromosome}:${node.start.toLocaleString()}-${node.end.toLocaleString()}`,
        provider: 'Ensembl Plants Genome View',
        url: `https://plants.ensembl.org/Oryza_sativa/Location/View?r=${encodeURIComponent(`${chrNum}:${node.start}-${node.end}`)}`,
        kind: 'genome',
      });
    }
    links.push({
      label: `WGBS ${node.context ?? 'DNA'} Methylation Datasets`,
      provider: 'NASA OSDR Epigenomics Search',
      url: `https://osdr.nasa.gov/bio/repo/search?q=methylation&data_source=cgene`,
      kind: 'primary',
    });
  }

  if (node.iri && node.ontology) {
    links.push(
      {
        label: `${node.identifier} Persistent PURL`,
        provider: 'OBO Foundry PURL',
        url: node.iri,
        kind: 'ontology',
      },
      {
        label: `${node.identifier} in Planteome AmiGO`,
        provider: 'Planteome Ontology Browser',
        url: `https://browser.planteome.org/amigo/term/${encodeURIComponent(node.identifier)}`,
        kind: 'ontology',
      },
      {
        label: `${node.identifier} in EBI OLS4`,
        provider: 'EBI Ontology Lookup Service',
        url: `https://www.ebi.ac.uk/ols4/ontologies/${node.ontology.toLowerCase()}/classes/${encodeURIComponent(encodeURIComponent(node.iri))}`,
        kind: 'ontology',
      }
    );
  }

  if (node.taxId) {
    links.push({
      label: `${node.speciesName ?? `TaxID ${node.taxId}`} (TaxID ${node.taxId})`,
      provider: 'NCBI Taxonomy',
      url: `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?id=${node.taxId}`,
      kind: 'taxonomy',
    });
  }

  if (node.hostTaxonomy && node.hostTaxonomy !== node.taxId) {
    links.push({
      label: `Host ${node.hostOrganism ?? `TaxID ${node.hostTaxonomy}`} (TaxID ${node.hostTaxonomy})`,
      provider: 'NCBI Taxonomy (Host)',
      url: `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?id=${node.hostTaxonomy}`,
      kind: 'taxonomy',
    });
  }

  return links;
}
