import type {
  BodyMeasurementsMm,
  FabricConstruction,
  FitPreference,
  GarmentCategory,
  SourceGarmentMeasurementsMm,
  StandardSize,
} from '../types/garment';

export interface SizeTableVersion {
  versionId: string;
  referenceStandardNotePt: string;
  sizes: Record<Exclude<StandardSize, 'CUSTOM'>, BodyMeasurementsMm>;
}

/**
 * Versioned anthropometric reference chart inspired by ISO 8559-1/2/3 structural intervals
 * (all internal geometric values stored strictly in millimetres; UI displays centimetres).
 * These are original engineering reference intervals — not reproduced copyrighted ISO tables.
 */
export const EUROPEAN_SIZE_CHART_V1: SizeTableVersion = {
  versionId: 'PT-EU-ANTHRO-2026.1',
  referenceStandardNotePt:
    'Tabela antropométrica versionada de referência europeia estruturada segundo definições ISO 8559-1 e intervalos ISO 8559-2/3 (valores internos em mm).',
  sizes: {
    XXS: {
      height: 1620, bust: 780, underbust: 660, waist: 600, highHip: 800, fullHip: 860,
      shoulderWidth: 365, backWidth: 325, frontWidth: 315, neckCircumference: 335,
      armLength: 565, upperArm: 245, wrist: 145, armholeDepth: 192, torsoLength: 400,
      frontWaistLength: 410, backWaistLength: 395, rise: 245, inseam: 760, outseam: 1005,
      thigh: 490, knee: 335, ankle: 205,
    },
    XS: {
      height: 1640, bust: 820, underbust: 700, waist: 640, highHip: 840, fullHip: 900,
      shoulderWidth: 375, backWidth: 335, frontWidth: 325, neckCircumference: 345,
      armLength: 575, upperArm: 258, wrist: 150, armholeDepth: 198, torsoLength: 408,
      frontWaistLength: 418, backWaistLength: 402, rise: 252, inseam: 770, outseam: 1022,
      thigh: 515, knee: 345, ankle: 210,
    },
    S: {
      height: 1660, bust: 860, underbust: 740, waist: 680, highHip: 880, fullHip: 940,
      shoulderWidth: 388, backWidth: 348, frontWidth: 338, neckCircumference: 355,
      armLength: 585, upperArm: 272, wrist: 155, armholeDepth: 205, torsoLength: 416,
      frontWaistLength: 428, backWaistLength: 410, rise: 260, inseam: 780, outseam: 1040,
      thigh: 540, knee: 358, ankle: 215,
    },
    M: {
      height: 1680, bust: 920, underbust: 790, waist: 740, highHip: 940, fullHip: 1000,
      shoulderWidth: 402, backWidth: 362, frontWidth: 352, neckCircumference: 368,
      armLength: 595, upperArm: 290, wrist: 162, armholeDepth: 215, torsoLength: 425,
      frontWaistLength: 440, backWaistLength: 418, rise: 270, inseam: 790, outseam: 1060,
      thigh: 575, knee: 372, ankle: 222,
    },
    L: {
      height: 1700, bust: 980, underbust: 845, waist: 800, highHip: 1000, fullHip: 1060,
      shoulderWidth: 416, backWidth: 378, frontWidth: 368, neckCircumference: 382,
      armLength: 605, upperArm: 310, wrist: 168, armholeDepth: 225, torsoLength: 435,
      frontWaistLength: 452, backWaistLength: 426, rise: 280, inseam: 795, outseam: 1075,
      thigh: 610, knee: 388, ankle: 230,
    },
    XL: {
      height: 1710, bust: 1060, underbust: 915, waist: 880, highHip: 1075, fullHip: 1140,
      shoulderWidth: 432, backWidth: 396, frontWidth: 386, neckCircumference: 396,
      armLength: 612, upperArm: 335, wrist: 175, armholeDepth: 238, torsoLength: 445,
      frontWaistLength: 465, backWaistLength: 434, rise: 292, inseam: 800, outseam: 1092,
      thigh: 650, knee: 406, ankle: 238,
    },
    XXL: {
      height: 1720, bust: 1140, underbust: 990, waist: 960, highHip: 1150, fullHip: 1220,
      shoulderWidth: 448, backWidth: 414, frontWidth: 404, neckCircumference: 412,
      armLength: 620, upperArm: 362, wrist: 182, armholeDepth: 250, torsoLength: 455,
      frontWaistLength: 478, backWaistLength: 442, rise: 304, inseam: 805, outseam: 1109,
      thigh: 690, knee: 424, ankle: 246,
    },
    '3XL': {
      height: 1720, bust: 1220, underbust: 1065, waist: 1040, highHip: 1230, fullHip: 1300,
      shoulderWidth: 462, backWidth: 432, frontWidth: 422, neckCircumference: 426,
      armLength: 625, upperArm: 388, wrist: 188, armholeDepth: 262, torsoLength: 465,
      frontWaistLength: 492, backWaistLength: 450, rise: 316, inseam: 805, outseam: 1121,
      thigh: 730, knee: 442, ankle: 254,
    },
    '4XL': {
      height: 1720, bust: 1300, underbust: 1140, waist: 1120, highHip: 1310, fullHip: 1380,
      shoulderWidth: 476, backWidth: 450, frontWidth: 440, neckCircumference: 440,
      armLength: 630, upperArm: 415, wrist: 194, armholeDepth: 274, torsoLength: 475,
      frontWaistLength: 505, backWaistLength: 458, rise: 328, inseam: 805, outseam: 1133,
      thigh: 770, knee: 460, ankle: 262,
    },
  },
};

export function getStandardBodyMeasurementsMm(size: Exclude<StandardSize, 'CUSTOM'>): BodyMeasurementsMm {
  return { ...EUROPEAN_SIZE_CHART_V1.sizes[size] };
}

export interface EaseAllowancesMm {
  bustEaseMm: number;
  waistEaseMm: number;
  hipEaseMm: number;
  armholeEaseMm: number;
  sleeveEaseMm: number;
  requiresClosure: boolean;
  rationalePt: string;
}

/**
 * Category-, fabric-, stretch-, and fit-specific ease engine.
 * Never applies a single universal ease value.
 */
export function calculateEaseMm(params: {
  targetCategory: GarmentCategory;
  fit: FitPreference;
  fabricConstruction: FabricConstruction;
  stretchPercent: number;
}): EaseAllowancesMm {
  const { targetCategory, fit, fabricConstruction, stretchPercent } = params;

  const isOuterwear = targetCategory === 'casaco' || targetCategory === 'blazer' || targetCategory === 'sobretudo';
  const isKnit = fabricConstruction === 'malha' || stretchPercent >= 15;

  const baseByFit: Record<FitPreference, { bust: number; waist: number; hip: number; armhole: number; sleeve: number }> = {
    negative: { bust: -40, waist: -30, hip: -35, armhole: 10, sleeve: -15 },
    close: { bust: 35, waist: 20, hip: 35, armhole: 22, sleeve: 25 },
    regular: { bust: 75, waist: 45, hip: 65, armhole: 32, sleeve: 42 },
    relaxed: { bust: 120, waist: 85, hip: 105, armhole: 44, sleeve: 60 },
    oversized: { bust: 180, waist: 140, hip: 150, armhole: 58, sleeve: 85 },
  };

  const base = { ...baseByFit[fit] };

  // Non-stretch woven fabrics cannot take negative ease safely
  if (!isKnit && fit === 'negative') {
    base.bust = 25;
    base.waist = 15;
    base.hip = 25;
    base.sleeve = 20;
  }

  // Outerwear layers require additional wearing ease over base garments
  if (isOuterwear) {
    base.bust += 50;
    base.waist += 45;
    base.hip += 45;
    base.armhole += 18;
    base.sleeve += 28;
  }

  // Stretch adaptation: reduce ease proportionally to horizontal stretch
  if (stretchPercent > 5) {
    const stretchFactor = Math.min(0.65, stretchPercent / 100);
    base.bust = Math.round(base.bust - 65 * stretchFactor);
    base.waist = Math.round(base.waist - 50 * stretchFactor);
    base.hip = Math.round(base.hip - 65 * stretchFactor);
  }

  const requiresClosure =
    !isKnit &&
    (fit === 'close' || fit === 'regular' || fit === 'negative') &&
    ['vestido', 'saia', 'calcas', 'calcas_ganga', 'calcoes', 'blusa', 'top', 'colete', 'macacao', 'conjunto_duas_pecas'].includes(
      targetCategory
    );

  return {
    bustEaseMm: base.bust,
    waistEaseMm: base.waist,
    hipEaseMm: base.hip,
    armholeEaseMm: base.armhole,
    sleeveEaseMm: base.sleeve,
    requiresClosure,
    rationalePt: isOuterwear
      ? 'Folga acrescida de agasalho para sobreposição sobre outras peças.'
      : isKnit
      ? `Folga reduzida automaticamente para malha/elasticidade de ${stretchPercent}%.`
      : 'Folga calculada para tecido plano sem elasticidade, preservando mobilidade e conforto.',
  };
}

/**
 * Differential pattern grading rules (reference size M -> target measurements).
 * Never scales proportionally; grades width and vertical balance independently.
 */
export interface GradingIncrementsMm {
  bustQuarterDelta: number;
  waistQuarterDelta: number;
  hipQuarterDelta: number;
  shoulderDelta: number;
  armholeDepthDelta: number;
  backLengthDelta: number;
  sleeveLengthDelta: number;
  neckDelta: number;
}

export function computeDifferentialGrading(bodyMm: BodyMeasurementsMm): GradingIncrementsMm {
  const baseM = EUROPEAN_SIZE_CHART_V1.sizes.M;
  return {
    bustQuarterDelta: (bodyMm.bust - baseM.bust) / 4,
    waistQuarterDelta: (bodyMm.waist - baseM.waist) / 4,
    hipQuarterDelta: (bodyMm.fullHip - baseM.fullHip) / 4,
    shoulderDelta: (bodyMm.shoulderWidth - baseM.shoulderWidth) / 2,
    armholeDepthDelta: bodyMm.armholeDepth - baseM.armholeDepth,
    backLengthDelta: bodyMm.backWaistLength - baseM.backWaistLength,
    sleeveLengthDelta: bodyMm.armLength - baseM.armLength,
    neckDelta: (bodyMm.neckCircumference - baseM.neckCircumference) / 6,
  };
}

export interface MeasurementFieldMeta {
  key: keyof SourceGarmentMeasurementsMm;
  labelPt: string;
  guidePt: string;
  defaultCm: number;
}

/**
 * Category-specific source garment measurement questionnaire (Section 16).
 */
export function getSourceMeasurementFields(category: GarmentCategory): MeasurementFieldMeta[] {
  switch (category) {
    case 'calcas':
    case 'calcas_ganga':
    case 'calcoes':
      return [
        { key: 'totalLength', labelPt: 'Comprimento total exterior', guidePt: 'Da borda superior do cós até à bainha.', defaultCm: category === 'calcoes' ? 46 : 104 },
        { key: 'waistWidth', labelPt: 'Largura da cintura (plana)', guidePt: 'Medida de ponta a ponta no cós fechado e plano.', defaultCm: 42 },
        { key: 'hipWidth', labelPt: 'Largura da anca (plana)', guidePt: 'Na zona mais larga abaixo do fecho.', defaultCm: 54 },
        { key: 'frontRise', labelPt: 'Gancho frente', guidePt: 'Do centro do cós frente até à costura da entreperna.', defaultCm: 28 },
        { key: 'backRise', labelPt: 'Gancho costas', guidePt: 'Do centro do cós costas até à entreperna.', defaultCm: 36 },
        { key: 'inseam', labelPt: 'Entreperna', guidePt: 'Da junção da virilha até à bainha.', defaultCm: category === 'calcoes' ? 18 : 77 },
        { key: 'thighWidth', labelPt: 'Largura da coxa (plana)', guidePt: 'Logo abaixo da entreperna, de costura a costura.', defaultCm: 32 },
        { key: 'kneeWidth', labelPt: 'Largura do joelho (plana)', guidePt: 'A meia altura da perna.', defaultCm: 24 },
        { key: 'hemWidth', labelPt: 'Largura da bainha (plana)', guidePt: 'Abertura inferior da perna.', defaultCm: 21 },
      ];
    case 'casaco':
    case 'blazer':
    case 'sobretudo':
      return [
        { key: 'totalLength', labelPt: 'Comprimento total', guidePt: 'Da base da gola nas costas até à bainha.', defaultCm: category === 'sobretudo' ? 105 : 76 },
        { key: 'chestWidth', labelPt: 'Largura do peito (plana)', guidePt: 'De cava a cava com a peça abotoada.', defaultCm: 56 },
        { key: 'shoulderWidth', labelPt: 'Largura de ombros', guidePt: 'De costura de ombro a costura de ombro.', defaultCm: 46 },
        { key: 'sleeveLength', labelPt: 'Comprimento da manga', guidePt: 'Da costura do ombro até ao punho.', defaultCm: 64 },
        { key: 'sleeveCircumference', labelPt: 'Largura do braço (plana)', guidePt: 'Medida plana na zona do bíceps.', defaultCm: 21 },
        { key: 'armhole', labelPt: 'Altura da cava', guidePt: 'Distância vertical da costura do ombro à axila.', defaultCm: 25 },
        { key: 'waistWidth', labelPt: 'Largura na cintura (plana)', guidePt: 'Na zona mais estreita do tronco.', defaultCm: 52 },
        { key: 'hemWidth', labelPt: 'Largura na bainha (plana)', guidePt: 'De ponta a ponta na base.', defaultCm: 56 },
      ];
    case 'vestido':
    case 'macacao':
      return [
        { key: 'totalLength', labelPt: 'Comprimento total', guidePt: 'Do ponto alto do ombro até à bainha.', defaultCm: 112 },
        { key: 'chestWidth', labelPt: 'Largura do peito (plana)', guidePt: 'De cava a cava na frente.', defaultCm: 49 },
        { key: 'waistWidth', labelPt: 'Largura da cintura (plana)', guidePt: 'Na linha da cintura.', defaultCm: 42 },
        { key: 'hipWidth', labelPt: 'Largura da anca (plana)', guidePt: '20 cm abaixo da cintura.', defaultCm: 56 },
        { key: 'shoulderWidth', labelPt: 'Largura de ombros', guidePt: 'De costura a costura.', defaultCm: 41 },
        { key: 'armhole', labelPt: 'Altura da cava', guidePt: 'Da costura do ombro até ao fundo da cava.', defaultCm: 23 },
        { key: 'sleeveLength', labelPt: 'Comprimento da manga', guidePt: 'Coloque 0 se for sem mangas.', defaultCm: 58 },
        { key: 'hemWidth', labelPt: 'Largura da bainha (plana)', guidePt: 'Abertura total da saia/bainha plana.', defaultCm: 72 },
      ];
    case 'saia':
      return [
        { key: 'totalLength', labelPt: 'Comprimento total', guidePt: 'Do topo do cós até à bainha.', defaultCm: 72 },
        { key: 'waistWidth', labelPt: 'Largura da cintura (plana)', guidePt: 'No cós fechado.', defaultCm: 39 },
        { key: 'hipWidth', labelPt: 'Largura da anca (plana)', guidePt: '20 cm abaixo do cós.', defaultCm: 52 },
        { key: 'hemWidth', labelPt: 'Largura da bainha (plana)', guidePt: 'Base inferior da saia.', defaultCm: 66 },
      ];
    default:
      return [
        { key: 'totalLength', labelPt: 'Comprimento do corpo', guidePt: 'Do ombro junto ao pescoço até à bainha.', defaultCm: 72 },
        { key: 'chestWidth', labelPt: 'Largura do peito (plana)', guidePt: 'De cava a cava.', defaultCm: 54 },
        { key: 'shoulderWidth', labelPt: 'Largura de ombros', guidePt: 'De costura a costura.', defaultCm: 45 },
        { key: 'sleeveLength', labelPt: 'Comprimento da manga', guidePt: 'Do ombro ao punho (0 se sem mangas).', defaultCm: 62 },
        { key: 'collarCircumference', labelPt: 'Perímetro da gola', guidePt: 'Comprimento total da gola esticada.', defaultCm: 41 },
        { key: 'cuffWidth', labelPt: 'Largura do punho', guidePt: 'Punho aberto de ponta a ponta.', defaultCm: 23 },
        { key: 'hemWidth', labelPt: 'Largura da bainha (plana)', guidePt: 'Base inferior da peça.', defaultCm: 53 },
      ];
  }
}

export interface BodyFieldMeta {
  key: keyof BodyMeasurementsMm;
  labelPt: string;
  guidePt: string;
  relevantFor: 'all' | 'upper' | 'lower';
}

export const BODY_MEASUREMENT_FIELDS: BodyFieldMeta[] = [
  { key: 'height', labelPt: 'Altura total', guidePt: 'Descalço, costas direitas junto à parede.', relevantFor: 'all' },
  { key: 'bust', labelPt: 'Perímetro de peito / busto', guidePt: 'Na zona mais proeminente do peito, fita horizontal.', relevantFor: 'upper' },
  { key: 'underbust', labelPt: 'Abaixo do peito', guidePt: 'Logo abaixo do busto, sem apertar.', relevantFor: 'upper' },
  { key: 'waist', labelPt: 'Perímetro de cintura', guidePt: 'Na linha natural mais estreita do tronco.', relevantFor: 'all' },
  { key: 'highHip', labelPt: 'Anca alta', guidePt: 'Cerca de 10 cm abaixo da cintura.', relevantFor: 'lower' },
  { key: 'fullHip', labelPt: 'Perímetro de anca', guidePt: 'Na zona mais larga das ancas e glúteos.', relevantFor: 'all' },
  { key: 'shoulderWidth', labelPt: 'Largura de ombros', guidePt: 'Entre os pontos ósseos exteriores dos ombros.', relevantFor: 'upper' },
  { key: 'backWidth', labelPt: 'Largura de costas', guidePt: 'De cava a cava nas costas.', relevantFor: 'upper' },
  { key: 'neckCircumference', labelPt: 'Perímetro de pescoço', guidePt: 'Na base do pescoço.', relevantFor: 'upper' },
  { key: 'armLength', labelPt: 'Comprimento do braço', guidePt: 'Do ombro até ao osso do pulso com braço ligeiramente fletido.', relevantFor: 'upper' },
  { key: 'upperArm', labelPt: 'Perímetro do bíceps', guidePt: 'Na zona mais larga do braço superior.', relevantFor: 'upper' },
  { key: 'wrist', labelPt: 'Perímetro do pulso', guidePt: 'À volta do osso do pulso.', relevantFor: 'upper' },
  { key: 'armholeDepth', labelPt: 'Profundidade da cava', guidePt: 'Da vértebra cervical até à linha horizontal da axila.', relevantFor: 'upper' },
  { key: 'frontWaistLength', labelPt: 'Altura de corpo frente', guidePt: 'Do ponto alto do ombro passando pelo busto até à cintura.', relevantFor: 'upper' },
  { key: 'backWaistLength', labelPt: 'Altura de corpo costas', guidePt: 'Da base do pescoço nas costas até à linha da cintura.', relevantFor: 'upper' },
  { key: 'rise', labelPt: 'Altura de gancho (sentado)', guidePt: 'Sentado numa cadeira rígida, da cintura ao assento.', relevantFor: 'lower' },
  { key: 'inseam', labelPt: 'Comprimento entreperna', guidePt: 'Da virilha até ao tornozelo.', relevantFor: 'lower' },
  { key: 'outseam', labelPt: 'Comprimento lateral perna', guidePt: 'Da cintura até ao tornozelo pela lateral.', relevantFor: 'lower' },
  { key: 'thigh', labelPt: 'Perímetro da coxa', guidePt: 'Na zona mais larga da coxa superior.', relevantFor: 'lower' },
  { key: 'knee', labelPt: 'Perímetro do joelho', guidePt: 'À volta do joelho ligeiramente fletido.', relevantFor: 'lower' },
  { key: 'ankle', labelPt: 'Perímetro do tornozelo', guidePt: 'Acima do osso do tornozelo.', relevantFor: 'lower' },
];

export function getRelevantBodyFields(targetCategory: GarmentCategory): BodyFieldMeta[] {
  const isLowerOnly = targetCategory === 'saia' || targetCategory === 'calcas' || targetCategory === 'calcas_ganga' || targetCategory === 'calcoes';
  const isUpperOnly = targetCategory === 'top' || targetCategory === 'blusa' || targetCategory === 'camisa' || targetCategory === 'tshirt' || targetCategory === 'colete';
  return BODY_MEASUREMENT_FIELDS.filter((f) => {
    if (f.relevantFor === 'all') return true;
    if (isLowerOnly) return f.relevantFor === 'lower';
    if (isUpperOnly) return f.relevantFor === 'upper';
    return true; // dresses, jumpsuits, jackets, two-piece outfits need both
  });
}

export function mmToCm(mm: number): number {
  return Math.round((mm / 10) * 10) / 10;
}

export function cmToMm(cm: number): number {
  return Math.round(cm * 10);
}
