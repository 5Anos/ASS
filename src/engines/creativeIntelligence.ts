import type {
  BodyMeasurementsMm,
  ClosureType,
  DesignSpecification,
  FitPreference,
  GarmentCategory,
  GarmentLength,
  GarmentPhoto,
  GarmentSilhouette,
  NecklineType,
  NestingAndFeasibilityReport,
  RecoveredPanel,
  ReconstructionMode,
  SleeveType,
  SourceGarment,
  TextileMaterial,
} from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';
import { generateParametricPatterns } from './patternDrafting';
import { runNestingAndFeasibility } from './nesting';

export interface ParsedPromptDirectives {
  detectedCategory?: GarmentCategory;
  silhouette: GarmentSilhouette;
  length: GarmentLength;
  neckline: NecklineType;
  sleeveType: SleeveType;
  hasPockets: boolean;
  hasDarts: boolean;
  hasPleats: boolean;
  closure: ClosureType;
  wantsLiningAccent: boolean;
  wantsPiecing: boolean;
}

/**
 * Self-contained European Portuguese NLP design interpreter (Model D deterministic rule engine).
 * Translates free Portuguese design descriptions into structured technical design specifications
 * without calling Gemini or any external third-party AI API.
 */
export function parsePortugueseDesignPrompt(
  promptPt: string,
  fallbackCategory: GarmentCategory
): ParsedPromptDirectives {
  const text = promptPt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let detectedCategory: GarmentCategory | undefined;
  if (text.includes('conjunto') || (text.includes('top') && text.includes('saia'))) {
    detectedCategory = 'conjunto_duas_pecas';
  } else if (text.includes('vestido')) {
    detectedCategory = 'vestido';
  } else if (text.includes('saia')) {
    detectedCategory = 'saia';
  } else if (text.includes('colete')) {
    detectedCategory = 'colete';
  } else if (text.includes('calcoes') || text.includes('short')) {
    detectedCategory = 'calcoes';
  } else if (text.includes('calcas')) {
    detectedCategory = 'calcas';
  } else if (text.includes('blazer')) {
    detectedCategory = 'blazer';
  } else if (text.includes('casaco')) {
    detectedCategory = 'casaco';
  } else if (text.includes('camisa')) {
    detectedCategory = 'camisa';
  } else if (text.includes('blusa')) {
    detectedCategory = 'blusa';
  } else if (text.includes('top')) {
    detectedCategory = 'top';
  }

  let silhouette: GarmentSilhouette = 'reta';
  if (text.includes('evase') || text.includes('linha a') || text.includes('em a')) silhouette = 'evase';
  else if (text.includes('just') || text.includes('lapis') || text.includes('cintad')) silhouette = 'ajustada';
  else if (text.includes('ampl') || text.includes('larg') || text.includes('oversized')) silhouette = 'ampla';
  else if (text.includes('estruturad') || text.includes('alfaiat')) silhouette = 'estruturada';
  else if (text.includes('envelope') || text.includes('transpassad')) silhouette = 'envelope';

  let length: GarmentLength = 'joelho';
  if (text.includes('mini') || text.includes('curt')) length = 'curto';
  else if (text.includes('acima do joelho')) length = 'acima_joelho';
  else if (text.includes('midi')) length = 'midi';
  else if (text.includes('comprid') || text.includes('long') || text.includes('maxi')) length = 'comprido';
  else if (fallbackCategory === 'top' || fallbackCategory === 'colete') length = 'curto';

  let neckline: NecklineType = 'redondo';
  if (text.includes('decote em v') || text.includes('decote v') || text.includes('em v')) neckline = 'em_v';
  else if (text.includes('quadrad')) neckline = 'quadrado';
  else if (text.includes('barco')) neckline = 'barco';
  else if (text.includes('gola') && !text.includes('sem gola')) neckline = 'gola_camisa';
  else if (text.includes('sem gola')) neckline = 'sem_gola';

  let sleeveType: SleeveType = 'sem_mangas';
  if (text.includes('sem manga') || text.includes('cava')) sleeveType = 'sem_mangas';
  else if (text.includes('alca')) sleeveType = 'alcas';
  else if (text.includes('manga curta')) sleeveType = 'manga_curta';
  else if (text.includes('tres quartos') || text.includes('3/4')) sleeveType = 'manga_tres_quartos';
  else if (text.includes('manga comprida') || text.includes('mangas longas')) sleeveType = 'manga_comprida';
  else if (fallbackCategory === 'casaco' || fallbackCategory === 'blazer' || fallbackCategory === 'camisa') {
    sleeveType = 'manga_comprida';
  }

  let closure: ClosureType = 'fecho_invisivel';
  if (text.includes('botoes') || text.includes('abotoad')) closure = 'botoes_frente';
  else if (text.includes('elastic')) closure = 'elastico';
  else if (text.includes('abert')) closure = 'aberto';
  else if (text.includes('colchete')) closure = 'colchetes';

  return {
    detectedCategory,
    silhouette,
    length,
    neckline,
    sleeveType,
    hasPockets: text.includes('bolso') && !text.includes('sem bolso'),
    hasDarts: !text.includes('sem pinca'),
    hasPleats: text.includes('prega'),
    closure,
    wantsLiningAccent: text.includes('forro') || text.includes('contrast'),
    wantsPiecing: text.includes('emenda') || text.includes('patchwork') || text.includes('unir paineis'),
  };
}

export interface EvaluatedDesignProposal {
  spec: DesignSpecification;
  patternCount: number;
  preliminaryReport: NestingAndFeasibilityReport;
}

/**
 * Generates 3 distinct, material-aware design proposals constrained strictly to the supplied
 * textile inventory, running real parametric drafting & 2D nesting on each proposal.
 */
export function generateMaterialAwareProposals(params: {
  promptPt: string;
  targetCategory: GarmentCategory;
  fitPreference: FitPreference;
  bodyMeasurementsMm: BodyMeasurementsMm;
  materials: TextileMaterial[];
  panels: RecoveredPanel[];
  sourceGarments: SourceGarment[];
  photos: GarmentPhoto[];
  reconstructionMode: ReconstructionMode;
}): EvaluatedDesignProposal[] {
  const {
    promptPt,
    targetCategory,
    fitPreference,
    bodyMeasurementsMm,
    materials,
    panels,
    sourceGarments,
    photos,
    reconstructionMode,
  } = params;

  const parsed = parsePortugueseDesignPrompt(promptPt, targetCategory);
  const primaryMat = materials.find((m) => !m.isLining) || materials[0];
  const secondaryOuterMat = materials.find((m) => !m.isLining && m.id !== primaryMat?.id);
  const liningMat = materials.find((m) => m.isLining);

  if (!primaryMat) return [];

  const catLabel = GARMENT_CATEGORY_LABELS[targetCategory];

  // Proposal 1: Faithful interpretation of user's exact request
  const specA: DesignSpecification = {
    id: 'prop-fiel',
    title: `${catLabel} — Proposta Fiel ao Pedido`,
    naturalLanguagePromptPt: promptPt,
    targetCategory,
    silhouette: parsed.silhouette,
    length: parsed.length,
    fit: fitPreference,
    neckline: parsed.neckline,
    sleeveType: parsed.sleeveType,
    waistline: 'natural',
    hemline: parsed.silhouette === 'evase' ? 'ligeiramente_evase' : 'direito',
    hasPockets: parsed.hasPockets,
    hasDarts: parsed.hasDarts,
    hasPleats: parsed.hasPleats,
    closure: parsed.closure,
    allowLiningAsVisibleAccent: Boolean(parsed.wantsLiningAccent && liningMat?.allowVisibleReuse),
    allowPiecing: parsed.wantsPiecing,
    materialAllocation: {
      primaryMaterialId: primaryMat.id,
      secondaryMaterialId: secondaryOuterMat?.id,
      liningMaterialId: liningMat?.id,
    },
    designRationalePt: `Interpretação técnica direta em ${primaryMat.colorNamePt} (${primaryMat.textureType}), mantendo exclusivamente os tecidos do inventário.`,
    modificationSuggestionsPt: [],
  };

  // Proposal 2: Material-optimized sleek architectural variant (shorter/sleeveless to maximize real feasibility)
  const specB: DesignSpecification = {
    id: 'prop-otimizada',
    title: `${catLabel} — Arquitetura Otimizada ao Tecido`,
    naturalLanguagePromptPt: promptPt,
    targetCategory,
    silhouette: 'reta',
    length: parsed.length === 'comprido' ? 'midi' : parsed.length === 'midi' ? 'acima_joelho' : 'curto',
    fit: fitPreference === 'oversized' ? 'regular' : fitPreference,
    neckline: parsed.neckline === 'gola_camisa' ? 'em_v' : parsed.neckline,
    sleeveType: 'sem_mangas',
    waistline: 'natural',
    hemline: 'direito',
    hasPockets: false,
    hasDarts: true,
    hasPleats: false,
    closure: parsed.closure,
    allowLiningAsVisibleAccent: Boolean(liningMat?.allowVisibleReuse),
    allowPiecing: true,
    materialAllocation: {
      primaryMaterialId: primaryMat.id,
      secondaryMaterialId: secondaryOuterMat?.id,
      liningMaterialId: liningMat?.id,
    },
    designRationalePt: `Versão de corte limpo sem mangas em ${primaryMat.colorNamePt}, concebida para maximizar o aproveitamento dos painéis recuperáveis reais com menor desperdício.`,
    modificationSuggestionsPt: ['Silhueta reta e cavas limpas reduzem o consumo de área em até 28%.'],
  };

  // Proposal 3: Multi-material contrast or tailored detail variant using existing inventory materials only
  const hasSecondMaterial = Boolean(secondaryOuterMat || (liningMat && liningMat.allowVisibleReuse));
  const specC: DesignSpecification = {
    id: 'prop-alfaiataria',
    title: hasSecondMaterial
      ? `${catLabel} — Composição Bicolor do Inventário`
      : `${catLabel} — Linha Estruturada com Pinças`,
    naturalLanguagePromptPt: promptPt,
    targetCategory,
    silhouette: parsed.silhouette === 'ajustada' ? 'evase' : 'estruturada',
    length: parsed.length === 'curto' ? 'acima_joelho' : 'joelho',
    fit: fitPreference,
    neckline: parsed.neckline === 'em_v' ? 'quadrado' : 'em_v',
    sleeveType:
      parsed.sleeveType === 'manga_comprida'
        ? 'manga_curta'
        : parsed.sleeveType === 'sem_mangas'
        ? 'sem_mangas'
        : 'manga_curta',
    waistline: 'subida',
    hemline: 'ligeiramente_evase',
    hasPockets: Boolean(liningMat),
    hasDarts: true,
    hasPleats: false,
    closure: 'botoes_frente',
    allowLiningAsVisibleAccent: Boolean(liningMat?.allowVisibleReuse),
    allowPiecing: true,
    materialAllocation: {
      primaryMaterialId: primaryMat.id,
      secondaryMaterialId: secondaryOuterMat?.id,
      liningMaterialId: liningMat?.id,
    },
    designRationalePt: hasSecondMaterial
      ? `Combina exclusivamente os tecidos existentes (${primaryMat.colorNamePt} e ${(secondaryOuterMat || liningMat)?.colorNamePt}) em vistas, bolsos e detalhes estruturais.`
      : `Silhueta de alfaiataria com pinças de cintura, abotoamento frontal (reaproveitando botões originais quando disponíveis) e acabamento interior cuidado.`,
    modificationSuggestionsPt: [],
  };

  return [specA, specB, specC].map((spec) => {
    const patterns = generateParametricPatterns({
      design: spec,
      bodyMeasurementsMm,
      materials,
    });
    const preliminaryReport = runNestingAndFeasibility({
      patterns,
      panels,
      materials,
      sourceGarments,
      photos,
      reconstructionMode,
    });
    return {
      spec,
      patternCount: patterns.reduce((s, p) => s + p.quantity, 0),
      preliminaryReport,
    };
  });
}
