export type GarmentCategory =
  | 'vestido'
  | 'saia'
  | 'calcas'
  | 'calcas_ganga'
  | 'calcoes'
  | 'casaco'
  | 'sobretudo'
  | 'blazer'
  | 'camisa'
  | 'blusa'
  | 'top'
  | 'tshirt'
  | 'colete'
  | 'macacao'
  | 'malha'
  | 'conjunto_duas_pecas'
  | 'outro';

export type ReconstructionMode = 'mode_a_assembled' | 'mode_b_disassembled';

export type MeasurementProvenance =
  | 'confirmed_physical'
  | 'measured_panel'
  | 'provisional_visual'
  | 'inferred_from_category';

export type StandardSize =
  | 'XXS'
  | 'XS'
  | 'S'
  | 'M'
  | 'L'
  | 'XL'
  | 'XXL'
  | '3XL'
  | '4XL'
  | 'CUSTOM';

export type FitPreference =
  | 'negative'
  | 'close'
  | 'regular'
  | 'relaxed'
  | 'oversized';

export type FabricConstruction = 'tecido_plano' | 'malha' | 'sarja' | 'cetim' | 'ganga' | 'la_batida';

export type TexturePatternType =
  | 'liso'
  | 'riscas'
  | 'xadrez'
  | 'floral'
  | 'texturado'
  | 'espinha';

export type PhotoViewSlot =
  | 'frente'
  | 'costas'
  | 'lado_esquerdo'
  | 'lado_direito'
  | 'interior'
  | 'detalhes'
  | 'tecido_closeup'
  | 'paineis_desmontados';

export interface Point2D {
  x: number; // mm
  y: number; // mm
}

export interface RectMm {
  id: string;
  label: string;
  x: number; // mm relative to panel origin
  y: number; // mm
  width: number; // mm
  height: number; // mm
  severity: 'mancha' | 'rasgao' | 'desgaste' | 'furo' | 'costura_densa';
}

export interface GarmentPhoto {
  id: string;
  sourceGarmentId: string;
  slot: PhotoViewSlot;
  label: string;
  dataUrl: string;
  hasCalibrationRuler: boolean;
  hasColorCard: boolean;
  uploadedAt: string;
  analysis?: {
    dominantColors: { hex: string; namePt: string; ratio: number }[];
    detectedTexture: TexturePatternType;
    stripeContrastRatio: number;
    brightnessScore: number;
    confidence: number;
    provenance: MeasurementProvenance;
  };
}

export interface TextileMaterial {
  id: string;
  sourceGarmentId: string;
  sourceGarmentLabel: string;
  originalComponent: string;
  name: string;
  colorHex: string;
  secondaryColorHex?: string;
  colorNamePt: string;
  textureType: TexturePatternType;
  construction: FabricConstruction;
  composition: string;
  compositionConfirmed: boolean;
  weightGsm: number;
  thicknessMm: number;
  stretchPercent: number;
  stretchDirection: 'nenhuma' | 'horizontal' | 'vertical' | 'bidirecional';
  drape: 'estruturado' | 'medio' | 'fluido';
  grainDirection: 'vertical' | 'horizontal';
  hasNap: boolean;
  isDirectionalPrint: boolean;
  printRepeatMm: number;
  isLining: boolean;
  allowVisibleReuse: boolean;
  swatchDataUrl?: string;
  confidence: number;
}

export interface HardwareAccessory {
  id: string;
  name: string;
  type: 'botao' | 'fecho_eclair' | 'colchete' | 'mola' | 'fivela' | 'elastico' | 'ilhos' | 'outro';
  origin: 'recovered' | 'additional_required';
  sourceGarmentId?: string;
  quantity: number;
  sizeMm?: number;
  colorName: string;
  reusable: boolean;
  notes?: string;
}

export interface SewingConsumable {
  id: string;
  name: string;
  category: 'linha' | 'entretela' | 'agulha' | 'fita_vies_nao_textil' | 'outro';
  specification: string;
  estimatedQuantity: string;
}

export interface RecoveredPanel {
  id: string;
  sourceGarmentId: string;
  materialId: string;
  name: string;
  componentType:
    | 'frente'
    | 'costas'
    | 'lateral'
    | 'manga'
    | 'perna_frente'
    | 'perna_costas'
    | 'gola'
    | 'punho'
    | 'bolso'
    | 'cos'
    | 'forro'
    | 'vista'
    | 'emenda';
  grossWidthMm: number;
  grossHeightMm: number;
  disassemblyLossMm: number; // per edge lost during unpicking/trimming
  usableWidthMm: number;
  usableHeightMm: number;
  polygonMm: Point2D[]; // usable boundary polygon in local panel mm coordinates
  defects: RectMm[];
  grainAngleDeg: number; // 0 = vertical (Y axis)
  provenance: MeasurementProvenance;
  manuallyAdjusted: boolean;
  isPieced?: boolean;
  sourcePanelIds?: string[];
  piecingSeamAllowanceMm?: number;
  piecingApproved?: boolean;
}

export interface SourceGarmentMeasurementsMm {
  totalLength?: number;
  chestWidth?: number;
  waistWidth?: number;
  hipWidth?: number;
  shoulderWidth?: number;
  sleeveLength?: number;
  sleeveCircumference?: number;
  armhole?: number;
  hemWidth?: number;
  frontRise?: number;
  backRise?: number;
  inseam?: number;
  outseam?: number;
  thighWidth?: number;
  kneeWidth?: number;
  collarCircumference?: number;
  cuffWidth?: number;
}

export interface SourceGarment {
  id: string;
  label: string;
  category: GarmentCategory;
  condition: 'excelente' | 'bom' | 'desgaste_moderado' | 'danificado';
  measurementsMm: SourceGarmentMeasurementsMm;
  measurementsConfirmed: boolean;
  notes: string;
}

export interface BodyMeasurementsMm {
  height: number;
  bust: number;
  underbust: number;
  waist: number;
  highHip: number;
  fullHip: number;
  shoulderWidth: number;
  backWidth: number;
  frontWidth: number;
  neckCircumference: number;
  armLength: number;
  upperArm: number;
  wrist: number;
  armholeDepth: number;
  torsoLength: number;
  frontWaistLength: number;
  backWaistLength: number;
  rise: number;
  inseam: number;
  outseam: number;
  thigh: number;
  knee: number;
  ankle: number;
}

export type GarmentSilhouette = 'reta' | 'evase' | 'ajustada' | 'ampla' | 'estruturada' | 'envelope';
export type GarmentLength = 'curto' | 'acima_joelho' | 'joelho' | 'midi' | 'comprido';
export type NecklineType = 'redondo' | 'em_v' | 'quadrado' | 'barco' | 'gola_camisa' | 'sem_gola';
export type SleeveType = 'sem_mangas' | 'alcas' | 'manga_curta' | 'manga_tres_quartos' | 'manga_comprida';
export type ClosureType = 'fecho_invisivel' | 'botoes_frente' | 'elastico' | 'aberto' | 'colchetes';

export interface DesignSpecification {
  id: string;
  title: string;
  naturalLanguagePromptPt: string;
  targetCategory: GarmentCategory;
  silhouette: GarmentSilhouette;
  length: GarmentLength;
  fit: FitPreference;
  neckline: NecklineType;
  sleeveType: SleeveType;
  waistline: 'natural' | 'subida' | 'descida' | 'sem_corte';
  hemline: 'direito' | 'ligeiramente_evase' | 'assimetrico';
  hasPockets: boolean;
  hasDarts: boolean;
  hasPleats: boolean;
  closure: ClosureType;
  allowLiningAsVisibleAccent: boolean;
  allowPiecing: boolean;
  materialAllocation: {
    primaryMaterialId: string;
    secondaryMaterialId?: string;
    liningMaterialId?: string;
  };
  designRationalePt: string;
  modificationSuggestionsPt: string[];
}

export interface PatternNotch {
  id: string;
  position: Point2D;
  label: string;
  edgeRef: string;
}

export interface PatternDart {
  id: string;
  apex: Point2D;
  legA: Point2D;
  legB: Point2D;
  intakeMm: number;
}

export interface SeamEdge {
  id: string;
  name: string;
  lengthMm: number;
  matesWithPieceId: string;
  matesWithEdgeId: string;
  maxToleranceMm: number;
}

export interface PatternPiece {
  id: string;
  code: string;
  name: string;
  subGarment?: 'parte_superior' | 'parte_inferior' | 'unico';
  assignedMaterialId: string;
  quantity: number;
  mirrorPair: boolean;
  cutOnFold: boolean;
  foldEdge?: [Point2D, Point2D];
  seamAllowanceMm: number;
  sewingPolygonMm: Point2D[];
  cuttingPolygonMm: Point2D[];
  widthMm: number;
  heightMm: number;
  areaMm2: number;
  grainline: [Point2D, Point2D];
  notches: PatternNotch[];
  darts: PatternDart[];
  seamEdges: SeamEdge[];
  joiningNotesPt: string;
  allowRotation180: boolean;
}

export interface PlacedPatternInstance {
  instanceId: string;
  pieceId: string;
  pieceCode: string;
  pieceName: string;
  copyIndex: number;
  mirrored: boolean;
  panelId: string;
  panelName: string;
  materialId: string;
  x: number; // mm inside panel
  y: number; // mm inside panel
  rotationDeg: number; // 0 or 180 when grain-locked
  placedPolygonMm: Point2D[];
  sewingPolygonMm: Point2D[];
  grainlineMm: [Point2D, Point2D];
  areaMm2: number;
}

export interface UnplacedPatternInstance {
  instanceId: string;
  pieceId: string;
  pieceCode: string;
  pieceName: string;
  materialId: string;
  widthMm: number;
  heightMm: number;
  areaMm2: number;
  reasonPt: string;
}

export interface FabricAccounting {
  grossAreaMm2: number;
  recoverableAreaMm2: number;
  unusableAreaMm2: number;
  assignedPatternAreaMm2: number;
  piecingSeamAreaMm2: number;
  cuttingWasteMm2: number;
  unusedRecoverableAreaMm2: number;
  utilizationPercent: number;
}

export type FeasibilityStatus =
  | 'fully_feasible'
  | 'feasible_with_modification'
  | 'feasible_with_additional_garment'
  | 'not_feasible'
  | 'insufficient_information';

export interface SeamValidationCheck {
  id: string;
  label: string;
  pieceAName: string;
  pieceBName: string;
  lengthAMm: number;
  lengthBMm: number;
  differenceMm: number;
  toleranceMm: number;
  passed: boolean;
  notePt: string;
}

export interface NestingAndFeasibilityReport {
  status: FeasibilityStatus;
  statusLabelPt: string;
  summaryPt: string;
  placedInstances: PlacedPatternInstance[];
  unplacedInstances: UnplacedPatternInstance[];
  accounting: FabricAccounting;
  seamChecks: SeamValidationCheck[];
  allSeamsCompatible: boolean;
  materialConservationValid: boolean;
  conservationViolationsPt: string[];
  uncertaintyWarningsPt: string[];
  blockingComponentsPt: string[];
  recommendedActionsPt: string[];
  computedAt: string;
}

export interface SewingInstructionStep {
  stepNumber: number;
  phase: 'preparacao' | 'emendas' | 'montagem' | 'acabamentos' | 'verificacao';
  titlePt: string;
  detailsPt: string;
  seamAllowanceMm: number;
  componentsInvolved: string[];
}

export type ImplementationStatus =
  | 'implementado_e_testado'
  | 'implementado_sem_validacao_fisica'
  | 'parcialmente_implementado'
  | 'aguarda_treino_modelo'
  | 'aguarda_infraestrutura_gpu'
  | 'nao_implementado';

export type OutcomeMaturityLevel =
  | 'ai_generated_design'
  | 'mathematically_validated'
  | 'user_approved'
  | 'physically_manufactured'
  | 'confirmed_successful_transformation'
  | 'failed_transformation';

export interface TransformationOutcomeRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  maturityLevel: OutcomeMaturityLevel;
  cuttingVerified: boolean;
  sewingVerified: boolean;
  fitScore: number;
  notes: string;
  consentForTraining: boolean;
  eligibleForTrustedDataset: boolean;
  recordedAt: string;
}

export interface TransformationProjectState {
  id: string;
  title: string;
  status: 'draft' | 'validated' | 'approved' | 'manufactured';
  currentStep: number;
  createdAt: string;
  updatedAt: string;
  reconstructionMode: ReconstructionMode;
  sourceGarments: SourceGarment[];
  photos: GarmentPhoto[];
  materials: TextileMaterial[];
  accessories: HardwareAccessory[];
  consumables: SewingConsumable[];
  panels: RecoveredPanel[];
  targetCategory: GarmentCategory;
  sizeMode: 'standard' | 'made_to_measure';
  standardSize: StandardSize;
  fitPreference: FitPreference;
  bodyMeasurementsMm: BodyMeasurementsMm;
  designPromptPt: string;
  designOptions: DesignSpecification[];
  selectedDesignId: string;
  patternVersion: number;
  seamAllowanceOverrides?: Record<string, number>;
  patterns: PatternPiece[];
  report: NestingAndFeasibilityReport | null;
  sewingInstructions: SewingInstructionStep[];
  approvedAt?: string;
}

export const GARMENT_CATEGORY_LABELS: Record<GarmentCategory, string> = {
  vestido: 'Vestido',
  saia: 'Saia',
  calcas: 'Calças',
  calcas_ganga: 'Calças de Ganga',
  calcoes: 'Calções',
  casaco: 'Casaco',
  sobretudo: 'Sobretudo',
  blazer: 'Blazer',
  camisa: 'Camisa',
  blusa: 'Blusa',
  top: 'Top',
  tshirt: 'T-shirt',
  colete: 'Colete',
  macacao: 'Macacão',
  malha: 'Peça de Malha',
  conjunto_duas_pecas: 'Conjunto (Top e Saia)',
  outro: 'Outra Peça',
};

export const PHOTO_SLOT_LABELS: Record<PhotoViewSlot, { title: string; guide: string; requiredInModeA: boolean }> = {
  frente: {
    title: 'Vista Frontal (Plana)',
    guide: 'Estenda a peça totalmente plana sobre uma superfície neutra com uma régua de centímetros ao lado.',
    requiredInModeA: true,
  },
  costas: {
    title: 'Vista Traseira (Plana)',
    guide: 'Vire a peça com as costas planas, mangas estendidas e iluminação uniforme.',
    requiredInModeA: true,
  },
  lado_esquerdo: {
    title: 'Perfil Lateral Esquerdo',
    guide: 'Mostre a costura lateral, cavas e eventual abertura ou prega lateral.',
    requiredInModeA: false,
  },
  lado_direito: {
    title: 'Perfil Lateral Direito',
    guide: 'Confirme simetria lateral, bolsos ou fechos laterais.',
    requiredInModeA: false,
  },
  interior: {
    title: 'Interior e Forro',
    guide: 'Abra a peça ou vire do avesso para revelar forro, vistas, margens de costura e bolsos internos.',
    requiredInModeA: true,
  },
  detalhes: {
    title: 'Gola, Punhos, Bolsos e Aviamentos',
    guide: 'Fotografe botões, fechos, colchetes, lapelas e eventuais zonas danificadas.',
    requiredInModeA: false,
  },
  tecido_closeup: {
    title: 'Macro do Tecido e Cor',
    guide: 'Aproxime a câmara a 20 cm com iluminação natural e, se possível, cartão de referência cromática.',
    requiredInModeA: true,
  },
  paineis_desmontados: {
    title: 'Painéis Desmontados (Modo B)',
    guide: 'Após descoser, fotografe os painéis individuais planos com régua de calibração visível.',
    requiredInModeA: false,
  },
};
