export type NodeLabel =
  | 'Study'
  | 'Mission'
  | 'Assay'
  | 'MGene'
  | 'Gene'
  | 'Orthogroup'
  | 'Anatomy'
  | 'Condition'
  | 'Trait'
  | 'Stress'
  | 'MethylationRegion';

export type EdgeType =
  | 'PART_OF_MISSION'
  | 'HAS_ASSAY'
  | 'STUDIED_ANATOMY'
  | 'HAS_CONDITION'
  | 'MEASURED_TRAIT'
  | 'EXPOSED_TO_STRESS'
  | 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG'
  | 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR'
  | 'ORTHOLOG_OF_MGtG'
  | 'IN_ORTHOGROUP_PGiOG'
  | 'MAPS_TO_GENE'
  | 'IS_A'
  | 'PART_OF';

export interface SpeciesEntry {
  taxId: number;
  scientificName: string;
  commonName: string;
  genomeAssembly: string;
  plazaCode: string;
  genePrefix: string;
  role: 'Model Plant' | 'Monocot Crop' | 'Dicot Crop' | 'Leafy/Root Crop';
  osdrStudies: string[];
  microbiomeHostSupported: boolean;
}

export interface OntologyTerm {
  curie: string;
  ontology: 'PO' | 'TO' | 'PECO' | 'PSO';
  name: string;
  iri: string;
  definition: string;
  osdrSynonyms: string[];
  parents: Array<{ target: string; relation: 'IS_A' | 'PART_OF' }>;
}

export interface OrthologyMapping {
  orthogroupId: string;
  tairId: string;
  symbol: string;
  pathway: string;
  cropGeneId: string;
  speciesTaxId: number;
  speciesName: string;
  plazaMethod: string;
  confidence: number;
}

export interface GraphNodeData {
  id: string;
  label: NodeLabel;
  displayName: string;
  identifier: string;
  iri?: string;
  ontology?: 'PO' | 'TO' | 'PECO' | 'PSO';
  taxId?: number;
  speciesName?: string;
  hostOrganism?: string;
  hostTaxonomy?: number;
  hardware?: string;
  assayType?: string;
  pathway?: string;
  // Epigenomics MethylationRegion properties
  context?: 'CG' | 'CHG' | 'CHH';
  in_promoter?: boolean;
  in_exon?: boolean;
  in_intron?: boolean;
  in_te?: boolean;
  chromosome?: string;
  start?: number;
  end?: number;
  description?: string;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  type: EdgeType;
  // Differential Expression properties
  log2fc?: number;
  adj_p_value?: number;
  de_direction?: 'UP' | 'DOWN';
  // Differential Methylation properties
  delta_beta?: number;
  q_value?: number;
  dm_direction?: 'HYPER' | 'HYPO';
  context?: 'CG' | 'CHG' | 'CHH';
}

export const SPECIES_WHITELIST: SpeciesEntry[] = [
  {
    taxId: 3702,
    scientificName: 'Arabidopsis thaliana',
    commonName: 'Thale cress',
    genomeAssembly: 'TAIR10 / Araport11',
    plazaCode: 'ath',
    genePrefix: 'AT',
    role: 'Model Plant',
    osdrStudies: ['OSD-37', 'OSD-120', 'OSD-218'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 15368,
    scientificName: 'Brachypodium distachyon',
    commonName: 'Purple false brome',
    genomeAssembly: 'Bdistachyon_314_v3.1',
    plazaCode: 'bdi',
    genePrefix: 'Bradi',
    role: 'Monocot Crop',
    osdrStudies: ['OSD-46', 'OSD-324'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 4530,
    scientificName: 'Oryza sativa',
    commonName: 'Rice',
    genomeAssembly: 'IRGSP-1.0',
    plazaCode: 'osa',
    genePrefix: 'Os',
    role: 'Monocot Crop',
    osdrStudies: ['OSD-218', 'OSD-512'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 4081,
    scientificName: 'Solanum lycopersicum',
    commonName: 'Tomato',
    genomeAssembly: 'SL4.0 / ITAG4.0',
    plazaCode: 'sly',
    genePrefix: 'Solyc',
    role: 'Dicot Crop',
    osdrStudies: ['OSD-588'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 3711,
    scientificName: 'Brassica rapa',
    commonName: 'Field mustard',
    genomeAssembly: 'Brapa_3.0',
    plazaCode: 'bra',
    genePrefix: 'BraA',
    role: 'Dicot Crop',
    osdrStudies: ['OSD-202', 'OSD-313'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 4236,
    scientificName: 'Lactuca sativa',
    commonName: 'Lettuce',
    genomeAssembly: 'Lsat_Salinas_v8',
    plazaCode: 'lsa',
    genePrefix: 'Lsat',
    role: 'Leafy/Root Crop',
    osdrStudies: ['OSD-313'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 4565,
    scientificName: 'Triticum aestivum',
    commonName: 'Bread wheat',
    genomeAssembly: 'IWGSC RefSeq v2.1',
    plazaCode: 'tae',
    genePrefix: 'TraesCS',
    role: 'Monocot Crop',
    osdrStudies: ['OSD-415'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 4577,
    scientificName: 'Zea mays',
    commonName: 'Maize',
    genomeAssembly: 'Zm-B73-REFERENCE-NAM-5.0',
    plazaCode: 'zma',
    genePrefix: 'Zm00001eb',
    role: 'Monocot Crop',
    osdrStudies: ['OSD-479'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 3847,
    scientificName: 'Glycine max',
    commonName: 'Soybean',
    genomeAssembly: 'Wm82.a4.v1',
    plazaCode: 'gma',
    genePrefix: 'Glyma',
    role: 'Dicot Crop',
    osdrStudies: ['OSD-490'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 4072,
    scientificName: 'Capsicum annuum',
    commonName: 'Chile pepper',
    genomeAssembly: 'UCD10Xv1.1',
    plazaCode: 'can',
    genePrefix: 'CA',
    role: 'Dicot Crop',
    osdrStudies: ['OSD-601'],
    microbiomeHostSupported: true,
  },
  {
    taxId: 3726,
    scientificName: 'Raphanus sativus',
    commonName: 'Radish',
    genomeAssembly: 'Rs1.0',
    plazaCode: 'rsa',
    genePrefix: 'Rsa',
    role: 'Leafy/Root Crop',
    osdrStudies: ['OSD-541'],
    microbiomeHostSupported: true,
  },
];

export const OBO_ONTOLOGY_TERMS: OntologyTerm[] = [
  // Plant Ontology (PO) hierarchy (depth up to 5 hops)
  {
    curie: 'PO:0000003',
    ontology: 'PO',
    name: 'whole plant',
    iri: 'http://purl.obolibrary.org/obo/PO_0000003',
    definition: 'A plant structure that is a whole organism.',
    osdrSynonyms: ['whole seedling', 'intact plant', 'seedling'],
    parents: [],
  },
  {
    curie: 'PO:0025025',
    ontology: 'PO',
    name: 'root system',
    iri: 'http://purl.obolibrary.org/obo/PO_0025025',
    definition: 'A collective plant organ structure that produces roots.',
    osdrSynonyms: ['roots', 'root tissue', 'rhizosphere host root'],
    parents: [{ target: 'PO:0000003', relation: 'PART_OF' }],
  },
  {
    curie: 'PO:0009005',
    ontology: 'PO',
    name: 'root',
    iri: 'http://purl.obolibrary.org/obo/PO_0009005',
    definition: 'A plant axis that lacks shoot-borne leaves and nodes.',
    osdrSynonyms: ['root organ', 'subterranean axis'],
    parents: [{ target: 'PO:0025025', relation: 'PART_OF' }],
  },
  {
    curie: 'PO:0020127',
    ontology: 'PO',
    name: 'primary root',
    iri: 'http://purl.obolibrary.org/obo/PO_0020127',
    definition: 'A root that develops directly from the radicle.',
    osdrSynonyms: ['main root', 'taproot', 'radicle-derived root'],
    parents: [{ target: 'PO:0009005', relation: 'IS_A' }],
  },
  {
    curie: 'PO:0000025',
    ontology: 'PO',
    name: 'root tip',
    iri: 'http://purl.obolibrary.org/obo/PO_0000025',
    definition: 'The apical region of a root including cap, meristem, and elongation zone.',
    osdrSynonyms: ['root apex', 'apical root tip', 'columella zone'],
    parents: [{ target: 'PO:0020127', relation: 'PART_OF' }],
  },
  {
    curie: 'PO:0020123',
    ontology: 'PO',
    name: 'root cap',
    iri: 'http://purl.obolibrary.org/obo/PO_0020123',
    definition: 'A portion of plant tissue covering the root apical meristem containing gravity-sensing statocytes.',
    osdrSynonyms: ['columella', 'statolith root cap'],
    parents: [{ target: 'PO:0000025', relation: 'PART_OF' }],
  },
  {
    curie: 'PO:0009006',
    ontology: 'PO',
    name: 'shoot system',
    iri: 'http://purl.obolibrary.org/obo/PO_0009006',
    definition: 'A collective plant organ structure that produces shoot-borne portions.',
    osdrSynonyms: ['shoot', 'aerial tissue', 'phyllosphere host shoot'],
    parents: [{ target: 'PO:0000003', relation: 'PART_OF' }],
  },
  {
    curie: 'PO:0025034',
    ontology: 'PO',
    name: 'leaf',
    iri: 'http://purl.obolibrary.org/obo/PO_0025034',
    definition: 'A phyllome that is not associated with a reproductive structure.',
    osdrSynonyms: ['rosette leaf', 'true leaf', 'foliar blade', 'lettuce leaf'],
    parents: [{ target: 'PO:0009006', relation: 'PART_OF' }],
  },
  {
    curie: 'PO:0020100',
    ontology: 'PO',
    name: 'hypocotyl',
    iri: 'http://purl.obolibrary.org/obo/PO_0020100',
    definition: 'The axial region between the root-shoot junction and cotyledons.',
    osdrSynonyms: ['etiolated hypocotyl', 'seedling stem'],
    parents: [{ target: 'PO:0009006', relation: 'PART_OF' }],
  },
  {
    curie: 'PO:0009010',
    ontology: 'PO',
    name: 'seed',
    iri: 'http://purl.obolibrary.org/obo/PO_0009010',
    definition: 'A multi-tissue plant structure containing an embryo and nutritive tissues.',
    osdrSynonyms: ['dry seed', 'caryopsis', 'grain'],
    parents: [{ target: 'PO:0000003', relation: 'PART_OF' }],
  },
  // Plant Experimental Conditions Ontology (PECO)
  {
    curie: 'PECO:0007359',
    ontology: 'PECO',
    name: 'plant experimental condition',
    iri: 'http://purl.obolibrary.org/obo/PECO_0007359',
    definition: 'Root class for abiotic and biotic growth regimes applied to plants.',
    osdrSynonyms: ['experimental factor', 'growth condition'],
    parents: [],
  },
  {
    curie: 'PECO:0007191',
    ontology: 'PECO',
    name: 'gravity environment exposure',
    iri: 'http://purl.obolibrary.org/obo/PECO_0007191',
    definition: 'Exposure to altered gravitational vectors including microgravity and hypergravity.',
    osdrSynonyms: ['microgravity', 'spaceflight', 'ISS orbital flight', '0g'],
    parents: [{ target: 'PECO:0007359', relation: 'IS_A' }],
  },
  {
    curie: 'PECO:0007192',
    ontology: 'PECO',
    name: 'spaceflight microgravity (BRIC / Veggie / APH)',
    iri: 'http://purl.obolibrary.org/obo/PECO_0007192',
    definition: 'Orbital microgravity exposure inside ISS plant habitats (BRIC, Veggie, Advanced Plant Habitat).',
    osdrSynonyms: ['BRIC', 'BRIC-19', 'BRIC-LED', 'Veggie', 'APH', 'Advanced Plant Habitat', 'ISS'],
    parents: [{ target: 'PECO:0007191', relation: 'IS_A' }],
  },
  {
    curie: 'PECO:0007195',
    ontology: 'PECO',
    name: 'simulated microgravity (RPM / clinostat)',
    iri: 'http://purl.obolibrary.org/obo/PECO_0007195',
    definition: 'Ground-based gravity vector averaging via Random Positioning Machine or 2D/3D clinostat.',
    osdrSynonyms: ['RPM', 'clinostat', '2D clinostat', 'random positioning machine'],
    parents: [{ target: 'PECO:0007191', relation: 'IS_A' }],
  },
  {
    curie: 'PECO:0007224',
    ontology: 'PECO',
    name: 'red/blue LED light regime',
    iri: 'http://purl.obolibrary.org/obo/PECO_0007224',
    definition: 'Narrow-band spectral LED illumination used in spaceflight growth chambers.',
    osdrSynonyms: ['red/blue LED', 'Veggie LED', '630nm/455nm LED', 'spectral light'],
    parents: [{ target: 'PECO:0007359', relation: 'IS_A' }],
  },
  {
    curie: 'PECO:0007268',
    ontology: 'PECO',
    name: 'hypomagnetic field exposure',
    iri: 'http://purl.obolibrary.org/obo/PECO_0007268',
    definition: 'Exposure to near-zero geomagnetic field strength simulating deep-space transit.',
    osdrSynonyms: ['hypomagnetic', 'HMF', 'low magnetic field'],
    parents: [{ target: 'PECO:0007359', relation: 'IS_A' }],
  },
  // Plant Trait Ontology (TO)
  {
    curie: 'TO:0000387',
    ontology: 'TO',
    name: 'plant morphology trait',
    iri: 'http://purl.obolibrary.org/obo/TO_0000387',
    definition: 'A plant trait that is a morphological quality of a plant structure.',
    osdrSynonyms: ['morphology', 'growth phenotype'],
    parents: [],
  },
  {
    curie: 'TO:0000227',
    ontology: 'TO',
    name: 'root length',
    iri: 'http://purl.obolibrary.org/obo/TO_0000227',
    definition: 'The axial length of a root or primary root system.',
    osdrSynonyms: ['primary root length', 'root elongation', 'root skewing'],
    parents: [{ target: 'TO:0000387', relation: 'IS_A' }],
  },
  {
    curie: 'TO:0000299',
    ontology: 'TO',
    name: 'photosynthetic efficiency',
    iri: 'http://purl.obolibrary.org/obo/TO_0000299',
    definition: 'Quantum efficiency of photosystem II and carbon assimilation.',
    osdrSynonyms: ['Fv/Fm', 'chlorophyll fluorescence', 'photosynthesis rate'],
    parents: [{ target: 'TO:0000387', relation: 'IS_A' }],
  },
  // Plant Stress Ontology (PSO)
  {
    curie: 'PSO:0000012',
    ontology: 'PSO',
    name: 'abiotic plant stress',
    iri: 'http://purl.obolibrary.org/obo/PSO_0000012',
    definition: 'Physiological stress induced by non-living environmental factors.',
    osdrSynonyms: ['abiotic stress', 'environmental stress'],
    parents: [],
  },
  {
    curie: 'PSO:0000021',
    ontology: 'PSO',
    name: 'oxidative & cell-wall remodeling stress',
    iri: 'http://purl.obolibrary.org/obo/PSO_0000021',
    definition: 'ROS accumulation and cell-wall mechanical adaptation triggered in orbital microgravity.',
    osdrSynonyms: ['ROS stress', 'oxidative burst', 'cell wall remodeling', 'hypoxia'],
    parents: [{ target: 'PSO:0000012', relation: 'IS_A' }],
  },
];

export const ORTHOLOGY_MAPPINGS: OrthologyMapping[] = [
  {
    orthogroupId: 'HOM05M000142',
    tairId: 'AT1G73590',
    symbol: 'PIN1',
    pathway: 'Auxin efflux & gravitropic polarity',
    cropGeneId: 'Bradi1g45020',
    speciesTaxId: 15368,
    speciesName: 'Brachypodium distachyon',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.98,
  },
  {
    orthogroupId: 'HOM05M000142',
    tairId: 'AT1G73590',
    symbol: 'PIN1',
    pathway: 'Auxin efflux & gravitropic polarity',
    cropGeneId: 'Os02g0743400',
    speciesTaxId: 4530,
    speciesName: 'Oryza sativa',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.97,
  },
  {
    orthogroupId: 'HOM05M000142',
    tairId: 'AT1G73590',
    symbol: 'PIN1',
    pathway: 'Auxin efflux & gravitropic polarity',
    cropGeneId: 'Solyc03g118740.3',
    speciesTaxId: 4081,
    speciesName: 'Solanum lycopersicum',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.96,
  },
  {
    orthogroupId: 'HOM05M000891',
    tairId: 'AT4G25810',
    symbol: 'XTH23',
    pathway: 'Cell wall xyloglucan biosynthesis & remodeling',
    cropGeneId: 'BraA09g015210.3C',
    speciesTaxId: 3711,
    speciesName: 'Brassica rapa',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+TROG)',
    confidence: 0.99,
  },
  {
    orthogroupId: 'HOM05M000891',
    tairId: 'AT4G25810',
    symbol: 'XTH23',
    pathway: 'Cell wall xyloglucan biosynthesis & remodeling',
    cropGeneId: 'Lsat_1_v5_gn_4_109120',
    speciesTaxId: 4236,
    speciesName: 'Lactuca sativa',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.93,
  },
  {
    orthogroupId: 'HOM05M000891',
    tairId: 'AT4G25810',
    symbol: 'XTH23',
    pathway: 'Cell wall xyloglucan biosynthesis & remodeling',
    cropGeneId: 'TraesCS2A02G141200',
    speciesTaxId: 4565,
    speciesName: 'Triticum aestivum',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.91,
  },
  {
    orthogroupId: 'HOM05M001204',
    tairId: 'AT1G29930',
    symbol: 'CAB1',
    pathway: 'Photosynthesis & plastid light harvesting',
    cropGeneId: 'Zm00001eb071890',
    speciesTaxId: 4577,
    speciesName: 'Zea mays',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.95,
  },
  {
    orthogroupId: 'HOM05M001204',
    tairId: 'AT1G29930',
    symbol: 'CAB1',
    pathway: 'Photosynthesis & plastid light harvesting',
    cropGeneId: 'Os01g0600900',
    speciesTaxId: 4530,
    speciesName: 'Oryza sativa',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.97,
  },
  {
    orthogroupId: 'HOM05M000419',
    tairId: 'AT3G12580',
    symbol: 'HSP70',
    pathway: 'Spaceflight proteostasis & heat-shock chaperone',
    cropGeneId: 'Glyma.09G073600',
    speciesTaxId: 3847,
    speciesName: 'Glycine max',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.98,
  },
  {
    orthogroupId: 'HOM05M000419',
    tairId: 'AT3G12580',
    symbol: 'HSP70',
    pathway: 'Spaceflight proteostasis & heat-shock chaperone',
    cropGeneId: 'Bradi2g04120',
    speciesTaxId: 15368,
    speciesName: 'Brachypodium distachyon',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.96,
  },
  {
    orthogroupId: 'HOM05M002310',
    tairId: 'AT1G01010',
    symbol: 'NAC001',
    pathway: 'Root meristem development & abiotic stress TF',
    cropGeneId: 'CA01g04120',
    speciesTaxId: 4072,
    speciesName: 'Capsicum annuum',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+BHIF)',
    confidence: 0.92,
  },
  {
    orthogroupId: 'HOM05M002310',
    tairId: 'AT1G01010',
    symbol: 'NAC001',
    pathway: 'Root meristem development & abiotic stress TF',
    cropGeneId: 'Rsa1.0_00421.1_g00008',
    speciesTaxId: 3726,
    speciesName: 'Raphanus sativus',
    plazaMethod: 'PLAZA 5.0 Integrative (ORTHO+TROG)',
    confidence: 0.95,
  },
];

export const GRAPH_NODES: GraphNodeData[] = [
  // Missions
  {
    id: 'mission:iss-exp42',
    label: 'Mission',
    displayName: 'ISS Expedition 42 / SpX-5',
    identifier: 'NASA:ISS-EXP42',
    description: 'Orbital plant biology flight hosting BRIC-19 and APEX-03 hardware.',
  },
  {
    id: 'mission:iss-exp54',
    label: 'Mission',
    displayName: 'ISS Expedition 54 / VEG-03',
    identifier: 'NASA:ISS-EXP54',
    description: 'Veggie crop production & phyllosphere microbiome flight campaign.',
  },
  {
    id: 'mission:iss-exp64',
    label: 'Mission',
    displayName: 'ISS Expedition 64 / APH-02',
    identifier: 'NASA:ISS-EXP64',
    description: 'Advanced Plant Habitat crop epigenomics & monocot gravitropism flight.',
  },
  // Studies
  {
    id: 'study:OSD-37',
    label: 'Study',
    displayName: 'OSD-37 (BRIC-19 Arabidopsis)',
    identifier: 'OSD-37',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    hostOrganism: 'Arabidopsis thaliana',
    hostTaxonomy: 3702,
    hardware: 'BRIC',
    description: 'RNA-seq & WGBS of etiolated Arabidopsis seedlings flown in BRIC-19 canisters.',
  },
  {
    id: 'study:OSD-120',
    label: 'Study',
    displayName: 'OSD-120 (APEX-03 Root/Shoot)',
    identifier: 'OSD-120',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    hostOrganism: 'Arabidopsis thaliana',
    hostTaxonomy: 3702,
    hardware: 'Veggie',
    description: 'Spatially resolved root tip and shoot transcriptomics + CG/CHG/CHH methylome.',
  },
  {
    id: 'study:OSD-313',
    label: 'Study',
    displayName: 'OSD-313 (VEG-03 Lettuce + Phyllosphere)',
    identifier: 'OSD-313',
    taxId: 4236,
    speciesName: 'Lactuca sativa',
    hostOrganism: 'Lactuca sativa',
    hostTaxonomy: 4236,
    hardware: 'Veggie',
    description: 'Crop leaf multi-omics paired with 16S/ITS phyllosphere microbiome profiling.',
  },
  {
    id: 'study:OSD-46',
    label: 'Study',
    displayName: 'OSD-46 (APEX-05 Brachypodium)',
    identifier: 'OSD-46',
    taxId: 15368,
    speciesName: 'Brachypodium distachyon',
    hostOrganism: 'Brachypodium distachyon',
    hostTaxonomy: 15368,
    hardware: 'APH',
    description: 'Monocot model root gravistimulation and auxin transport under microgravity.',
  },
  {
    id: 'study:OSD-218',
    label: 'Study',
    displayName: 'OSD-218 (Rice & Brassica Orbit)',
    identifier: 'OSD-218',
    taxId: 4530,
    speciesName: 'Oryza sativa',
    hostOrganism: 'Oryza sativa',
    hostTaxonomy: 4530,
    hardware: 'APH',
    description: 'Cross-crop transcriptomics and DNA methylation in Oryza sativa and Brassica rapa.',
  },
  {
    id: 'study:OSD-412',
    label: 'Study',
    displayName: 'OSD-412 (APH-02 Radish Rhizosphere 16S/ITS)',
    identifier: 'OSD-412',
    taxId: 3726,
    speciesName: 'Raphanus sativus',
    hostOrganism: 'Raphanus sativus',
    hostTaxonomy: 3726,
    hardware: 'APH',
    description: 'Root-zone rhizosphere 16S rRNA V4 and ITS2 amplicon microbiome profiling in APH.',
  },
  // Assays
  {
    id: 'assay:OSD-37-RNASeq',
    label: 'Assay',
    displayName: 'OSD-37 RNA-Seq (FLT vs GC)',
    identifier: 'OSD-37:A_RNASeq',
    assayType: 'RNA-Seq (DESeq2)',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
  },
  {
    id: 'assay:OSD-37-WGBS',
    label: 'Assay',
    displayName: 'OSD-37 WGBS (CG/CHG/CHH)',
    identifier: 'OSD-37:A_WGBS',
    assayType: 'Whole-Genome Bisulfite Seq',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
  },
  {
    id: 'assay:OSD-120-RNASeq',
    label: 'Assay',
    displayName: 'OSD-120 Root Tip RNA-Seq',
    identifier: 'OSD-120:A_RNASeq',
    assayType: 'RNA-Seq (DESeq2)',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
  },
  {
    id: 'assay:OSD-313-RNASeq',
    label: 'Assay',
    displayName: 'OSD-313 Lettuce Leaf RNA-Seq',
    identifier: 'OSD-313:A_RNASeq',
    assayType: 'RNA-Seq + 16S/ITS Amplicon',
    taxId: 4236,
    speciesName: 'Lactuca sativa',
  },
  {
    id: 'assay:OSD-46-RNASeq',
    label: 'Assay',
    displayName: 'OSD-46 Brachypodium RNA-Seq',
    identifier: 'OSD-46:A_RNASeq',
    assayType: 'RNA-Seq (DESeq2)',
    taxId: 15368,
    speciesName: 'Brachypodium distachyon',
  },
  {
    id: 'assay:OSD-218-WGBS',
    label: 'Assay',
    displayName: 'OSD-218 Rice WGBS & RNA-Seq',
    identifier: 'OSD-218:A_MultiOmics',
    assayType: 'WGBS + RNA-Seq',
    taxId: 4530,
    speciesName: 'Oryza sativa',
  },
  {
    id: 'assay:OSD-412-16S',
    label: 'Assay',
    displayName: 'OSD-412 Rhizosphere 16S/ITS Amplicon',
    identifier: 'OSD-412:A_16S_ITS',
    assayType: '16S V4 + ITS2 Amplicon (QIIME 2 / DADA2)',
    taxId: 3726,
    speciesName: 'Raphanus sativus',
  },
  // TAIR10/Araport11 Canonical Gene Hubs
  {
    id: 'gene:AT1G73590',
    label: 'Gene',
    displayName: 'PIN1 (AT1G73590)',
    identifier: 'TAIR:AT1G73590',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    pathway: 'Auxin efflux & gravitropic polarity',
  },
  {
    id: 'gene:AT4G25810',
    label: 'Gene',
    displayName: 'XTH23 (AT4G25810)',
    identifier: 'TAIR:AT4G25810',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    pathway: 'Cell wall xyloglucan remodeling',
  },
  {
    id: 'gene:AT1G29930',
    label: 'Gene',
    displayName: 'CAB1 (AT1G29930)',
    identifier: 'TAIR:AT1G29930',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    pathway: 'Photosynthesis & plastid signaling',
  },
  {
    id: 'gene:AT3G12580',
    label: 'Gene',
    displayName: 'HSP70 (AT3G12580)',
    identifier: 'TAIR:AT3G12580',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    pathway: 'Spaceflight oxidative & heat-shock stress',
  },
  {
    id: 'gene:AT1G01010',
    label: 'Gene',
    displayName: 'NAC001 (AT1G01010)',
    identifier: 'TAIR:AT1G01010',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    pathway: 'Root meristem & abiotic stress transcription factor',
  },
  // PLAZA 5.0 Orthogroups
  {
    id: 'og:HOM05M000142',
    label: 'Orthogroup',
    displayName: 'HOM05M000142 (PIN family)',
    identifier: 'PLAZA5:HOM05M000142',
    pathway: 'Auxin efflux & gravitropic polarity',
  },
  {
    id: 'og:HOM05M000891',
    label: 'Orthogroup',
    displayName: 'HOM05M000891 (XTH family)',
    identifier: 'PLAZA5:HOM05M000891',
    pathway: 'Cell wall remodeling',
  },
  {
    id: 'og:HOM05M001204',
    label: 'Orthogroup',
    displayName: 'HOM05M001204 (LHCB/CAB)',
    identifier: 'PLAZA5:HOM05M001204',
    pathway: 'Photosynthesis & plastid signaling',
  },
  {
    id: 'og:HOM05M000419',
    label: 'Orthogroup',
    displayName: 'HOM05M000419 (HSP70)',
    identifier: 'PLAZA5:HOM05M000419',
    pathway: 'Chaperone stress response',
  },
  // Crop MGenes
  {
    id: 'mgene:Bradi1g45020',
    label: 'MGene',
    displayName: 'Bradi1g45020 (PIN1)',
    identifier: 'BDI:Bradi1g45020',
    taxId: 15368,
    speciesName: 'Brachypodium distachyon',
  },
  {
    id: 'mgene:Os02g0743400',
    label: 'MGene',
    displayName: 'Os02g0743400 (OsPIN1a)',
    identifier: 'OSA:Os02g0743400',
    taxId: 4530,
    speciesName: 'Oryza sativa',
  },
  {
    id: 'mgene:Lsat_1_v5_gn_4_109120',
    label: 'MGene',
    displayName: 'Lsat_4_109120 (XTH23)',
    identifier: 'LSA:Lsat_1_v5_gn_4_109120',
    taxId: 4236,
    speciesName: 'Lactuca sativa',
  },
  {
    id: 'mgene:BraA09g015210.3C',
    label: 'MGene',
    displayName: 'BraA09g015210 (XTH23)',
    identifier: 'BRA:BraA09g015210.3C',
    taxId: 3711,
    speciesName: 'Brassica rapa',
  },
  {
    id: 'mgene:Bradi2g04120',
    label: 'MGene',
    displayName: 'Bradi2g04120 (HSP70)',
    identifier: 'BDI:Bradi2g04120',
    taxId: 15368,
    speciesName: 'Brachypodium distachyon',
  },
  {
    id: 'mgene:Os01g0600900',
    label: 'MGene',
    displayName: 'Os01g0600900 (OsCAB1)',
    identifier: 'OSA:Os01g0600900',
    taxId: 4530,
    speciesName: 'Oryza sativa',
  },
  // Methylation Regions (CG / CHG / CHH)
  {
    id: 'dmr:chr1_27658100_CHH',
    label: 'MethylationRegion',
    displayName: 'DMR Chr1:27.65Mb (CHH Promoter)',
    identifier: 'DMR:Ath_Chr1_27658100_27658650_CHH',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    context: 'CHH',
    in_promoter: true,
    in_exon: false,
    in_intron: false,
    in_te: true,
    chromosome: 'Chr1',
    start: 27658100,
    end: 27658650,
  },
  {
    id: 'dmr:chr4_13128400_CG',
    label: 'MethylationRegion',
    displayName: 'DMR Chr4:13.12Mb (CG Promoter)',
    identifier: 'DMR:Ath_Chr4_13128400_13129100_CG',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    context: 'CG',
    in_promoter: true,
    in_exon: false,
    in_intron: false,
    in_te: false,
    chromosome: 'Chr4',
    start: 13128400,
    end: 13129100,
  },
  {
    id: 'dmr:chr3_4019200_CHG',
    label: 'MethylationRegion',
    displayName: 'DMR Chr3:4.01Mb (CHG Exon/TE)',
    identifier: 'DMR:Ath_Chr3_4019200_4019750_CHG',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    context: 'CHG',
    in_promoter: false,
    in_exon: true,
    in_intron: false,
    in_te: true,
    chromosome: 'Chr3',
    start: 4019200,
    end: 4019750,
  },
  {
    id: 'dmr:osa_chr2_31204100_CHH',
    label: 'MethylationRegion',
    displayName: 'DMR OsChr2:31.20Mb (CHH Promoter)',
    identifier: 'DMR:Osa_Chr2_31204100_31204700_CHH',
    taxId: 4530,
    speciesName: 'Oryza sativa',
    context: 'CHH',
    in_promoter: true,
    in_exon: false,
    in_intron: false,
    in_te: true,
    chromosome: 'Chr2',
    start: 31204100,
    end: 31204700,
  },
  {
    id: 'dmr:chr1_10491000_CG',
    label: 'MethylationRegion',
    displayName: 'DMR Chr1:10.49Mb (CG Intron)',
    identifier: 'DMR:Ath_Chr1_10491000_10491550_CG',
    taxId: 3702,
    speciesName: 'Arabidopsis thaliana',
    context: 'CG',
    in_promoter: false,
    in_exon: false,
    in_intron: true,
    in_te: false,
    chromosome: 'Chr1',
    start: 10491000,
    end: 10491550,
  },
  // Ontology Nodes (PO, PECO, TO, PSO)
  ...OBO_ONTOLOGY_TERMS.map((term): GraphNodeData => ({
    id: `obo:${term.curie}`,
    label:
      term.ontology === 'PO'
        ? 'Anatomy'
        : term.ontology === 'PECO'
          ? 'Condition'
          : term.ontology === 'TO'
            ? 'Trait'
            : 'Stress',
    displayName: `${term.name} (${term.curie})`,
    identifier: term.curie,
    iri: term.iri,
    ontology: term.ontology,
    description: term.definition,
  })),
];

export const GRAPH_EDGES: GraphEdgeData[] = [
  // Mission -> Study
  { id: 'e1', source: 'study:OSD-37', target: 'mission:iss-exp42', type: 'PART_OF_MISSION' },
  { id: 'e2', source: 'study:OSD-120', target: 'mission:iss-exp42', type: 'PART_OF_MISSION' },
  { id: 'e3', source: 'study:OSD-313', target: 'mission:iss-exp54', type: 'PART_OF_MISSION' },
  { id: 'e4', source: 'study:OSD-46', target: 'mission:iss-exp64', type: 'PART_OF_MISSION' },
  { id: 'e5', source: 'study:OSD-218', target: 'mission:iss-exp64', type: 'PART_OF_MISSION' },
  { id: 'e5b', source: 'study:OSD-412', target: 'mission:iss-exp64', type: 'PART_OF_MISSION' },
  // Study -> Assay
  { id: 'e6', source: 'study:OSD-37', target: 'assay:OSD-37-RNASeq', type: 'HAS_ASSAY' },
  { id: 'e7', source: 'study:OSD-37', target: 'assay:OSD-37-WGBS', type: 'HAS_ASSAY' },
  { id: 'e8', source: 'study:OSD-120', target: 'assay:OSD-120-RNASeq', type: 'HAS_ASSAY' },
  { id: 'e9', source: 'study:OSD-313', target: 'assay:OSD-313-RNASeq', type: 'HAS_ASSAY' },
  { id: 'e10', source: 'study:OSD-46', target: 'assay:OSD-46-RNASeq', type: 'HAS_ASSAY' },
  { id: 'e11', source: 'study:OSD-218', target: 'assay:OSD-218-WGBS', type: 'HAS_ASSAY' },
  { id: 'e11b', source: 'study:OSD-412', target: 'assay:OSD-412-16S', type: 'HAS_ASSAY' },
  // Study -> PO Anatomy / PECO Condition / TO Trait / PSO Stress
  { id: 'e12', source: 'study:OSD-37', target: 'obo:PO:0020100', type: 'STUDIED_ANATOMY' },
  { id: 'e13', source: 'study:OSD-37', target: 'obo:PECO:0007192', type: 'HAS_CONDITION' },
  { id: 'e14', source: 'study:OSD-37', target: 'obo:PSO:0000021', type: 'EXPOSED_TO_STRESS' },
  { id: 'e15', source: 'study:OSD-120', target: 'obo:PO:0020123', type: 'STUDIED_ANATOMY' },
  { id: 'e16', source: 'study:OSD-120', target: 'obo:PECO:0007224', type: 'HAS_CONDITION' },
  { id: 'e17', source: 'study:OSD-120', target: 'obo:TO:0000227', type: 'MEASURED_TRAIT' },
  { id: 'e18', source: 'study:OSD-313', target: 'obo:PO:0025034', type: 'STUDIED_ANATOMY' },
  { id: 'e19', source: 'study:OSD-313', target: 'obo:PECO:0007224', type: 'HAS_CONDITION' },
  { id: 'e20', source: 'study:OSD-313', target: 'obo:TO:0000299', type: 'MEASURED_TRAIT' },
  { id: 'e21', source: 'study:OSD-46', target: 'obo:PO:0000025', type: 'STUDIED_ANATOMY' },
  { id: 'e22', source: 'study:OSD-46', target: 'obo:PECO:0007192', type: 'HAS_CONDITION' },
  { id: 'e23', source: 'study:OSD-46', target: 'obo:TO:0000227', type: 'MEASURED_TRAIT' },
  { id: 'e24', source: 'study:OSD-218', target: 'obo:PO:0020127', type: 'STUDIED_ANATOMY' },
  { id: 'e25', source: 'study:OSD-218', target: 'obo:PECO:0007195', type: 'HAS_CONDITION' },
  { id: 'e26', source: 'study:OSD-218', target: 'obo:PSO:0000021', type: 'EXPOSED_TO_STRESS' },
  { id: 'e26b', source: 'study:OSD-412', target: 'obo:PO:0025025', type: 'STUDIED_ANATOMY' },
  { id: 'e26c', source: 'study:OSD-412', target: 'obo:PECO:0007224', type: 'HAS_CONDITION' },
  { id: 'e26d', source: 'study:OSD-412', target: 'obo:TO:0000227', type: 'MEASURED_TRAIT' },
  // Differential Expression edges (strictly directional UP / DOWN, adj_p_value <= 0.1)
  {
    id: 'de1',
    source: 'assay:OSD-37-RNASeq',
    target: 'gene:AT4G25810',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: 2.34,
    adj_p_value: 0.0012,
    de_direction: 'UP',
  },
  {
    id: 'de2',
    source: 'assay:OSD-37-RNASeq',
    target: 'gene:AT3G12580',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: 3.18,
    adj_p_value: 0.00018,
    de_direction: 'UP',
  },
  {
    id: 'de3',
    source: 'assay:OSD-37-RNASeq',
    target: 'gene:AT1G29930',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: -1.87,
    adj_p_value: 0.0045,
    de_direction: 'DOWN',
  },
  {
    id: 'de4',
    source: 'assay:OSD-120-RNASeq',
    target: 'gene:AT1G73590',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: -1.42,
    adj_p_value: 0.014,
    de_direction: 'DOWN',
  },
  {
    id: 'de5',
    source: 'assay:OSD-120-RNASeq',
    target: 'gene:AT1G01010',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: 1.95,
    adj_p_value: 0.0089,
    de_direction: 'UP',
  },
  {
    id: 'de6',
    source: 'assay:OSD-46-RNASeq',
    target: 'mgene:Bradi1g45020',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: -1.61,
    adj_p_value: 0.021,
    de_direction: 'DOWN',
  },
  {
    id: 'de7',
    source: 'assay:OSD-46-RNASeq',
    target: 'mgene:Bradi2g04120',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: 2.74,
    adj_p_value: 0.0009,
    de_direction: 'UP',
  },
  {
    id: 'de8',
    source: 'assay:OSD-313-RNASeq',
    target: 'mgene:Lsat_1_v5_gn_4_109120',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: 1.82,
    adj_p_value: 0.032,
    de_direction: 'UP',
  },
  {
    id: 'de9',
    source: 'assay:OSD-218-WGBS',
    target: 'mgene:Os02g0743400',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: -1.35,
    adj_p_value: 0.048,
    de_direction: 'DOWN',
  },
  {
    id: 'de10',
    source: 'assay:OSD-218-WGBS',
    target: 'mgene:Os01g0600900',
    type: 'MEASURED_DIFFERENTIAL_EXPRESSION_ASmMG',
    log2fc: -2.09,
    adj_p_value: 0.0071,
    de_direction: 'DOWN',
  },
  // Differential Methylation edges (strictly directional HYPER / HYPO + CG/CHG/CHH)
  {
    id: 'dm1',
    source: 'assay:OSD-37-WGBS',
    target: 'dmr:chr1_27658100_CHH',
    type: 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR',
    delta_beta: 0.28,
    q_value: 0.0031,
    dm_direction: 'HYPER',
    context: 'CHH',
  },
  {
    id: 'dm2',
    source: 'assay:OSD-37-WGBS',
    target: 'dmr:chr4_13128400_CG',
    type: 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR',
    delta_beta: -0.22,
    q_value: 0.0084,
    dm_direction: 'HYPO',
    context: 'CG',
  },
  {
    id: 'dm3',
    source: 'assay:OSD-37-WGBS',
    target: 'dmr:chr3_4019200_CHG',
    type: 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR',
    delta_beta: -0.19,
    q_value: 0.017,
    dm_direction: 'HYPO',
    context: 'CHG',
  },
  {
    id: 'dm4',
    source: 'assay:OSD-218-WGBS',
    target: 'dmr:osa_chr2_31204100_CHH',
    type: 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR',
    delta_beta: 0.31,
    q_value: 0.0022,
    dm_direction: 'HYPER',
    context: 'CHH',
  },
  {
    id: 'dm5',
    source: 'assay:OSD-37-WGBS',
    target: 'dmr:chr1_10491000_CG',
    type: 'MEASURED_DIFFERENTIAL_METHYLATION_ASmMR',
    delta_beta: 0.16,
    q_value: 0.041,
    dm_direction: 'HYPER',
    context: 'CG',
  },
  // DMR -> Gene / MGene mappings
  { id: 'dg1', source: 'dmr:chr1_27658100_CHH', target: 'gene:AT1G73590', type: 'MAPS_TO_GENE' },
  { id: 'dg2', source: 'dmr:chr4_13128400_CG', target: 'gene:AT4G25810', type: 'MAPS_TO_GENE' },
  { id: 'dg3', source: 'dmr:chr3_4019200_CHG', target: 'gene:AT3G12580', type: 'MAPS_TO_GENE' },
  { id: 'dg4', source: 'dmr:osa_chr2_31204100_CHH', target: 'mgene:Os02g0743400', type: 'MAPS_TO_GENE' },
  { id: 'dg5', source: 'dmr:chr1_10491000_CG', target: 'gene:AT1G29930', type: 'MAPS_TO_GENE' },
  // Orthology Hub Pivot (MGene -> TAIR Gene + PLAZA 5.0 Orthogroup IN_ORTHOGROUP_PGiOG)
  { id: 'og1', source: 'gene:AT1G73590', target: 'og:HOM05M000142', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og2', source: 'mgene:Bradi1g45020', target: 'og:HOM05M000142', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og3', source: 'mgene:Os02g0743400', target: 'og:HOM05M000142', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og4', source: 'mgene:Bradi1g45020', target: 'gene:AT1G73590', type: 'ORTHOLOG_OF_MGtG' },
  { id: 'og5', source: 'mgene:Os02g0743400', target: 'gene:AT1G73590', type: 'ORTHOLOG_OF_MGtG' },

  { id: 'og6', source: 'gene:AT4G25810', target: 'og:HOM05M000891', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og7', source: 'mgene:Lsat_1_v5_gn_4_109120', target: 'og:HOM05M000891', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og8', source: 'mgene:BraA09g015210.3C', target: 'og:HOM05M000891', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og9', source: 'mgene:Lsat_1_v5_gn_4_109120', target: 'gene:AT4G25810', type: 'ORTHOLOG_OF_MGtG' },
  { id: 'og10', source: 'mgene:BraA09g015210.3C', target: 'gene:AT4G25810', type: 'ORTHOLOG_OF_MGtG' },

  { id: 'og11', source: 'gene:AT1G29930', target: 'og:HOM05M001204', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og12', source: 'mgene:Os01g0600900', target: 'og:HOM05M001204', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og13', source: 'mgene:Os01g0600900', target: 'gene:AT1G29930', type: 'ORTHOLOG_OF_MGtG' },

  { id: 'og14', source: 'gene:AT3G12580', target: 'og:HOM05M000419', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og15', source: 'mgene:Bradi2g04120', target: 'og:HOM05M000419', type: 'IN_ORTHOGROUP_PGiOG' },
  { id: 'og16', source: 'mgene:Bradi2g04120', target: 'gene:AT3G12580', type: 'ORTHOLOG_OF_MGtG' },

  // OBO Hierarchy Edges (IS_A and PART_OF)
  ...OBO_ONTOLOGY_TERMS.flatMap((term, idx) =>
    term.parents.map((p, pIdx): GraphEdgeData => ({
      id: `obo-edge-${idx}-${pIdx}`,
      source: `obo:${term.curie}`,
      target: `obo:${p.target}`,
      type: p.relation,
    }))
  ),
];

/**
 * Traverses OBO IS_A | PART_OF hierarchy up to `maxHops` (0..6).
 * Direction 'descendants' finds narrower terms rolling up to `rootCurie`
 * matching Cypher: (child)-[:IS_A|PART_OF*0..N]->(root).
 */
export function traverseOboDescendants(
  rootCurie: string,
  maxHops: number
): Array<{ curie: string; name: string; iri: string; hop: number; path: string[] }> {
  const clamped = Math.max(0, Math.min(6, maxHops));
  const termMap = new Map(OBO_ONTOLOGY_TERMS.map((t) => [t.curie, t]));
  const root = termMap.get(rootCurie);
  if (!root) return [];

  // Build reverse adjacency: parent -> children
  const childrenMap = new Map<string, Array<{ child: string; relation: 'IS_A' | 'PART_OF' }>>();
  for (const t of OBO_ONTOLOGY_TERMS) {
    for (const p of t.parents) {
      const list = childrenMap.get(p.target) ?? [];
      list.push({ child: t.curie, relation: p.relation });
      childrenMap.set(p.target, list);
    }
  }

  const visited = new Set<string>([rootCurie]);
  const results: Array<{ curie: string; name: string; iri: string; hop: number; path: string[] }> = [
    { curie: root.curie, name: root.name, iri: root.iri, hop: 0, path: [root.curie] },
  ];

  const queue: Array<{ curie: string; hop: number; path: string[] }> = [
    { curie: rootCurie, hop: 0, path: [rootCurie] },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.hop >= clamped) continue;
    const kids = childrenMap.get(current.curie) ?? [];
    for (const k of kids) {
      if (visited.has(k.child)) continue;
      visited.add(k.child);
      const childTerm = termMap.get(k.child);
      if (!childTerm) continue;
      const nextPath = [childTerm.curie, `--${k.relation}-->`, ...current.path];
      results.push({
        curie: childTerm.curie,
        name: childTerm.name,
        iri: childTerm.iri,
        hop: current.hop + 1,
        path: nextPath,
      });
      queue.push({ curie: k.child, hop: current.hop + 1, path: nextPath });
    }
  }

  return results;
}

export function traversePoToHierarchy(
  rootCurie: string,
  options: {
    maxHops?: number;
    direction?: 'descendants' | 'ancestors';
    ontologies?: Array<'PO' | 'TO' | 'PECO' | 'PSO'>;
    includePartOf?: boolean;
  } = {}
): {
  root_curie: string;
  root_iri: string;
  direction: 'descendants' | 'ancestors';
  traversal_hops: number;
  relation_types: string[];
  ontologies: string[];
  term_count: number;
  by_ontology: Record<string, number>;
  terms: Array<{
    curie: string;
    name: string;
    iri: string;
    ontology: string;
    min_hops: number;
    relation_path: string[];
    node_path: string[];
  }>;
} {
  const hops = Math.max(0, Math.min(6, options.maxHops ?? 6));
  const direction = options.direction ?? 'descendants';
  const includePartOf = options.includePartOf ?? true;
  const activeOntologies = options.ontologies?.length ? options.ontologies : (['PO', 'TO'] as const);
  const allowedSet = new Set<string>(activeOntologies);
  const termMap = new Map(OBO_ONTOLOGY_TERMS.map((t) => [t.curie, t]));
  const root = termMap.get(rootCurie);

  if (!root || !allowedSet.has(root.ontology)) {
    return {
      root_curie: rootCurie,
      root_iri: root?.iri ?? '',
      direction,
      traversal_hops: hops,
      relation_types: includePartOf ? ['IS_A', 'PART_OF'] : ['IS_A'],
      ontologies: [...activeOntologies],
      term_count: 0,
      by_ontology: Object.fromEntries(activeOntologies.map((o) => [o, 0])),
      terms: [],
    };
  }

  const adj = new Map<string, Array<{ next: string; relation: 'IS_A' | 'PART_OF' }>>();
  for (const t of OBO_ONTOLOGY_TERMS) {
    for (const p of t.parents) {
      if (!includePartOf && p.relation === 'PART_OF') continue;
      if (direction === 'descendants') {
        const list = adj.get(p.target) ?? [];
        list.push({ next: t.curie, relation: p.relation });
        adj.set(p.target, list);
      } else {
        const list = adj.get(t.curie) ?? [];
        list.push({ next: p.target, relation: p.relation });
        adj.set(t.curie, list);
      }
    }
  }

  const visited = new Set<string>([root.curie]);
  const terms: Array<{
    curie: string;
    name: string;
    iri: string;
    ontology: string;
    min_hops: number;
    relation_path: string[];
    node_path: string[];
  }> = [
    {
      curie: root.curie,
      name: root.name,
      iri: root.iri,
      ontology: root.ontology,
      min_hops: 0,
      relation_path: [],
      node_path: [root.curie],
    },
  ];
  const queue: Array<{ curie: string; hop: number; rels: string[]; nodes: string[] }> = [
    { curie: root.curie, hop: 0, rels: [], nodes: [root.curie] },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.hop >= hops) continue;
    for (const edge of adj.get(cur.curie) ?? []) {
      if (visited.has(edge.next)) continue;
      const nextTerm = termMap.get(edge.next);
      if (!nextTerm || !allowedSet.has(nextTerm.ontology)) continue;
      visited.add(edge.next);
      const nextRels =
        direction === 'descendants' ? [edge.relation, ...cur.rels] : [...cur.rels, edge.relation];
      const nextNodes =
        direction === 'descendants' ? [nextTerm.curie, ...cur.nodes] : [...cur.nodes, nextTerm.curie];
      terms.push({
        curie: nextTerm.curie,
        name: nextTerm.name,
        iri: nextTerm.iri,
        ontology: nextTerm.ontology,
        min_hops: cur.hop + 1,
        relation_path: nextRels,
        node_path: nextNodes,
      });
      queue.push({ curie: nextTerm.curie, hop: cur.hop + 1, rels: nextRels, nodes: nextNodes });
    }
  }

  const byOntology: Record<string, number> = Object.fromEntries(activeOntologies.map((o) => [o, 0]));
  for (const t of terms) {
    byOntology[t.ontology] = (byOntology[t.ontology] ?? 0) + 1;
  }

  return {
    root_curie: root.curie,
    root_iri: root.iri,
    direction,
    traversal_hops: hops,
    relation_types: includePartOf ? ['IS_A', 'PART_OF'] : ['IS_A'],
    ontologies: [...activeOntologies],
    term_count: terms.length,
    by_ontology: byOntology,
    terms,
  };
}

export function normalizeOsdrString(input: string): {
  query: string;
  matches: Array<{ term: OntologyTerm; matchedOn: string; ancestors: string[] }>;
} {
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) return { query: input, matches: [] };
  const termMap = new Map(OBO_ONTOLOGY_TERMS.map((t) => [t.curie, t]));

  const getAncestors = (curie: string): string[] => {
    const chain: string[] = [];
    let current = termMap.get(curie);
    let guard = 0;
    while (current && current.parents.length > 0 && guard < 6) {
      const parent = current.parents[0];
      chain.push(`${parent.relation} → ${parent.target}`);
      current = termMap.get(parent.target);
      guard += 1;
    }
    return chain;
  };

  const matches: Array<{ term: OntologyTerm; matchedOn: string; ancestors: string[] }> = [];
  for (const term of OBO_ONTOLOGY_TERMS) {
    if (
      term.curie.toLowerCase().includes(cleaned) ||
      term.name.toLowerCase().includes(cleaned)
    ) {
      matches.push({ term, matchedOn: term.name, ancestors: getAncestors(term.curie) });
      continue;
    }
    const syn = term.osdrSynonyms.find((s) => s.toLowerCase().includes(cleaned));
    if (syn) {
      matches.push({ term, matchedOn: `synonym: "${syn}"`, ancestors: getAncestors(term.curie) });
    }
  }
  return { query: input, matches };
}

export const READ_ONLY_WRITE_GUARD_REGEX =
  /\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|ALTER|LOAD\s+CSV|CALL\s+dbms|CALL\s+apoc\.(refactor|export|create|merge|periodic))\b/i;

export function validateReadOnlyCypher(cypher: string): {
  allowed: boolean;
  blockedKeyword?: string;
  routingMode: 'RoutingControl.READ';
  reason: string;
} {
  const match = cypher.match(READ_ONLY_WRITE_GUARD_REGEX);
  if (match) {
    return {
      allowed: false,
      blockedKeyword: match[0].toUpperCase(),
      routingMode: 'RoutingControl.READ',
      reason: `Write-guard rejected forbidden clause "${match[0].toUpperCase()}". mcp-plantlab enforces strictly read-only Neo4j Bolt transactions.`,
    };
  }
  return {
    allowed: true,
    routingMode: 'RoutingControl.READ',
    reason: 'Query passed regex write-guard and is cleared for RoutingControl.READ execution.',
  };
}
