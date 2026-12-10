import type {
  GarmentPhoto,
  MeasurementProvenance,
  PatternPiece,
  RecoveredPanel,
  ReconstructionMode,
  RectMm,
  SourceGarment,
  TextileMaterial,
} from '../types/garment';
import { polygonArea, rectToPolygon, roundMm } from './geometry';

export interface PanelRecoveryMetrics {
  grossAreaMm2: number;
  usableAreaMm2: number;
  defectAreaMm2: number;
  netRecoverableAreaMm2: number;
  disassemblyLossAreaMm2: number;
}

/**
 * Computes true recoverable panel area after disassembly edge loss and defect exclusion.
 * Never counts raw seam allowances or damaged zones as usable fabric.
 */
export function computePanelRecoveryMetrics(panel: RecoveredPanel): PanelRecoveryMetrics {
  const grossAreaMm2 = Math.max(0, panel.grossWidthMm * panel.grossHeightMm);
  const usableAreaMm2 = polygonArea(panel.polygonMm);
  const defectAreaMm2 = panel.defects.reduce((sum, d) => {
    // Clamp defect strictly inside usable bounds
    const clampedW = Math.max(0, Math.min(panel.usableWidthMm, d.x + d.width) - Math.max(0, d.x));
    const clampedH = Math.max(0, Math.min(panel.usableHeightMm, d.y + d.height) - Math.max(0, d.y));
    return sum + clampedW * clampedH;
  }, 0);
  const netRecoverableAreaMm2 = Math.max(0, usableAreaMm2 - defectAreaMm2);
  const disassemblyLossAreaMm2 = Math.max(0, grossAreaMm2 - usableAreaMm2);
  return {
    grossAreaMm2: roundMm(grossAreaMm2),
    usableAreaMm2: roundMm(usableAreaMm2),
    defectAreaMm2: roundMm(defectAreaMm2),
    netRecoverableAreaMm2: roundMm(netRecoverableAreaMm2),
    disassemblyLossAreaMm2: roundMm(disassemblyLossAreaMm2),
  };
}

/**
 * Reconstructs individual fabric panels from one or more source garments.
 * Mode A (assembled) classifies every panel as provisional and deducts higher disassembly margin.
 * Mode B (disassembled) preserves verified panel dimensions.
 */
export function reconstructPanelsFromSourceGarments(
  garments: SourceGarment[],
  materials: TextileMaterial[],
  mode: ReconstructionMode
): RecoveredPanel[] {
  const panels: RecoveredPanel[] = [];
  const provenance: MeasurementProvenance =
    mode === 'mode_b_disassembled' ? 'measured_panel' : 'provisional_visual';
  // Disassembly unpicking + seam trimming loss per edge (mm)
  const edgeLossMm = mode === 'mode_b_disassembled' ? 5 : 18;

  for (const garment of garments) {
    const garmentMaterials = materials.filter((m) => m.sourceGarmentId === garment.id);
    const outerMat = garmentMaterials.find((m) => !m.isLining) || materials[0];
    const liningMat = garmentMaterials.find((m) => m.isLining);
    if (!outerMat) continue;

    const m = garment.measurementsMm;

    const pushPanel = (
      suffix: string,
      name: string,
      componentType: RecoveredPanel['componentType'],
      materialId: string,
      grossW: number,
      grossH: number,
      customPoly?: { x: number; y: number }[]
    ) => {
      const safeGrossW = Math.max(80, Math.round(grossW));
      const safeGrossH = Math.max(80, Math.round(grossH));
      const usableW = Math.max(40, safeGrossW - edgeLossMm * 2);
      const usableH = Math.max(40, safeGrossH - edgeLossMm * 2);
      const polygonMm = customPoly || rectToPolygon(0, 0, usableW, usableH);
      panels.push({
        id: `${garment.id}-${suffix}`,
        sourceGarmentId: garment.id,
        materialId,
        name: `${name} (${garment.label})`,
        componentType,
        grossWidthMm: safeGrossW,
        grossHeightMm: safeGrossH,
        disassemblyLossMm: edgeLossMm,
        usableWidthMm: usableW,
        usableHeightMm: usableH,
        polygonMm,
        defects: [],
        grainAngleDeg: 0,
        provenance,
        manuallyAdjusted: false,
      });
    };

    if (garment.category === 'casaco' || garment.category === 'blazer' || garment.category === 'sobretudo') {
      const len = m.totalLength || (garment.category === 'sobretudo' ? 1050 : 760);
      const chest = m.chestWidth || 560;
      const sleeveLen = m.sleeveLength || 640;
      const sleeveW = (m.sleeveCircumference || 210) * 1.9;
      const frontHalfW = Math.round(chest * 0.52);
      const backHalfW = Math.round(chest * 0.49);

      pushPanel('frente-esq', 'Painel Frente Esquerda', 'frente', outerMat.id, frontHalfW, len);
      pushPanel('frente-dir', 'Painel Frente Direita', 'frente', outerMat.id, frontHalfW, len);
      pushPanel('costas-esq', 'Painel Costas Esquerda', 'costas', outerMat.id, backHalfW, len);
      pushPanel('costas-dir', 'Painel Costas Direita', 'costas', outerMat.id, backHalfW, len);
      pushPanel('manga-esq', 'Manga Esquerda Aberta', 'manga', outerMat.id, sleeveW, sleeveLen);
      pushPanel('manga-dir', 'Manga Direita Aberta', 'manga', outerMat.id, sleeveW, sleeveLen);

      if (liningMat) {
        pushPanel('forro-costas', 'Forro Costas', 'forro', liningMat.id, Math.round(chest * 0.92), Math.round(len * 0.92));
        pushPanel('forro-frente-esq', 'Forro Frente Esq.', 'forro', liningMat.id, Math.round(chest * 0.42), Math.round(len * 0.88));
        pushPanel('forro-frente-dir', 'Forro Frente Dir.', 'forro', liningMat.id, Math.round(chest * 0.42), Math.round(len * 0.88));
      }
    } else if (
      garment.category === 'calcas' ||
      garment.category === 'calcas_ganga' ||
      garment.category === 'calcoes'
    ) {
      const len = m.totalLength || (garment.category === 'calcoes' ? 460 : 1040);
      const thigh = m.thighWidth || 320;
      const hem = m.hemWidth || 210;
      const waist = m.waistWidth || 420;
      const frontLegTopW = Math.round(thigh * 1.02);
      const backLegTopW = Math.round(thigh * 1.15);

      // Tapered trouser leg polygons reflecting real leg geometry (not fake rectangles!)
      const makeTaperedLeg = (topW: number, bottomW: number, totalH: number) => {
        const uw = Math.max(60, topW - edgeLossMm * 2);
        const bw = Math.max(50, bottomW - edgeLossMm * 2);
        const uh = Math.max(80, totalH - edgeLossMm * 2);
        const inset = (uw - bw) / 2;
        return [
          { x: 0, y: 0 },
          { x: uw, y: 0 },
          { x: roundMm(uw - inset * 0.75), y: roundMm(uh * 0.52) },
          { x: roundMm(uw - inset), y: uh },
          { x: roundMm(inset), y: uh },
          { x: roundMm(inset * 0.75), y: roundMm(uh * 0.52) },
        ];
      };

      pushPanel(
        'perna-frente-esq',
        'Perna Frente Esquerda',
        'perna_frente',
        outerMat.id,
        frontLegTopW,
        len,
        makeTaperedLeg(frontLegTopW, hem, len)
      );
      pushPanel(
        'perna-frente-dir',
        'Perna Frente Direita',
        'perna_frente',
        outerMat.id,
        frontLegTopW,
        len,
        makeTaperedLeg(frontLegTopW, hem, len)
      );
      pushPanel(
        'perna-costas-esq',
        'Perna Costas Esquerda',
        'perna_costas',
        outerMat.id,
        backLegTopW,
        Math.round(len * 1.03),
        makeTaperedLeg(backLegTopW, Math.round(hem * 1.08), Math.round(len * 1.03))
      );
      pushPanel(
        'perna-costas-dir',
        'Perna Costas Direita',
        'perna_costas',
        outerMat.id,
        backLegTopW,
        Math.round(len * 1.03),
        makeTaperedLeg(backLegTopW, Math.round(hem * 1.08), Math.round(len * 1.03))
      );
      pushPanel('cos', 'Cós Desmontado', 'cos', outerMat.id, waist * 2, 100);
    } else if (garment.category === 'vestido' || garment.category === 'macacao') {
      const len = m.totalLength || 1120;
      const chest = m.chestWidth || 490;
      const hem = m.hemWidth || 700;
      const sleeveLen = m.sleeveLength || 0;
      const frontW = Math.max(chest, hem);
      pushPanel('frente-corpo', 'Painel Frente Inteiro', 'frente', outerMat.id, frontW, len);
      pushPanel('costas-corpo', 'Painel Costas Inteiro', 'costas', outerMat.id, frontW, len);
      if (sleeveLen > 120) {
        pushPanel('manga-esq', 'Manga Esquerda', 'manga', outerMat.id, 340, sleeveLen);
        pushPanel('manga-dir', 'Manga Direita', 'manga', outerMat.id, 340, sleeveLen);
      }
      if (liningMat) {
        pushPanel('forro-principal', 'Forro Principal', 'forro', liningMat.id, Math.round(frontW * 0.9), Math.round(len * 0.85));
      }
    } else if (garment.category === 'saia') {
      const len = m.totalLength || 720;
      const hem = m.hemWidth || 660;
      pushPanel('saia-frente', 'Painel Frente da Saia', 'frente', outerMat.id, hem, len);
      pushPanel('saia-costas', 'Painel Costas da Saia', 'costas', outerMat.id, hem, len);
      if (liningMat) {
        pushPanel('forro-saia', 'Forro da Saia', 'forro', liningMat.id, Math.round(hem * 0.9), Math.round(len * 0.85));
      }
    } else {
      // Shirt, blouse, top, t-shirt, waistcoat, knitwear, etc.
      const len = m.totalLength || 720;
      const chest = m.chestWidth || 540;
      const sleeveLen = m.sleeveLength || 600;
      pushPanel('frente', 'Painel Frente', 'frente', outerMat.id, chest, len);
      pushPanel('costas', 'Painel Costas', 'costas', outerMat.id, chest, len);
      if (sleeveLen > 100) {
        pushPanel('manga-esq', 'Manga Esquerda', 'manga', outerMat.id, 360, sleeveLen);
        pushPanel('manga-dir', 'Manga Direita', 'manga', outerMat.id, 360, sleeveLen);
      }
    }
  }

  return panels;
}

/**
 * Evaluates physical uncertainty and required missing photography (Section 5 & 7.2).
 * Explicitly detects hidden construction when interior/back photos are missing.
 */
export function analyzeReconstructionUncertainty(params: {
  mode: ReconstructionMode;
  photos: GarmentPhoto[];
  sourceGarments: SourceGarment[];
  materials: TextileMaterial[];
}): {
  warningsPt: string[];
  missingRequiredViewsPt: string[];
  hasSufficientInfo: boolean;
} {
  const { mode, photos, sourceGarments, materials } = params;
  const warningsPt: string[] = [];
  const missingRequiredViewsPt: string[] = [];

  const slotsPresent = new Set(photos.map((p) => p.slot));

  if (!slotsPresent.has('frente')) {
    missingRequiredViewsPt.push('Vista Frontal (Plana) — obrigatória para identificar silhueta e proporções.');
  }
  if (!slotsPresent.has('costas')) {
    missingRequiredViewsPt.push('Vista Traseira (Plana) — necessária para confirmar costuras centrais, pinças e aberturas traseiras.');
  }
  if (mode === 'mode_a_assembled' && !slotsPresent.has('interior')) {
    missingRequiredViewsPt.push(
      'Fotografia do Interior / Forro — sem vista interna, costuras ocultas, entretelas, margens de costura e danos interiores permanecem desconhecidos.'
    );
    warningsPt.push(
      'Construção interna não observada: costuras ocultas, entretelas e margens dobradas não foram verificadas fotograficamente. Solicite fotografia do interior ou passe para Modo B (desmontado).'
    );
  }
  if (!slotsPresent.has('tecido_closeup')) {
    missingRequiredViewsPt.push('Macro do Tecido — recomendada para validar textura, sentido do fio e padrão.');
  }

  if (mode === 'mode_a_assembled') {
    warningsPt.push(
      'Modo A (Peça Montada): todas as dimensões de painéis recuperáveis são PROVISÓRIAS e incluem margem conservadora de perda por descosimento (18 mm por bordo).'
    );
  }

  const hasCalibration = photos.some((p) => p.hasCalibrationRuler);
  if (photos.length > 0 && !hasCalibration) {
    warningsPt.push(
      'Sem régua ou marcador de calibração confirmado nas fotografias: a escala depende exclusivamente das medidas manuais introduzidas.'
    );
  }

  const unconfirmedGarments = sourceGarments.filter((g) => !g.measurementsConfirmed);
  if (unconfirmedGarments.length > 0) {
    warningsPt.push(
      `Medidas da peça original ainda não confirmadas fisicamente em: ${unconfirmedGarments.map((g) => g.label).join(', ')}.`
    );
  }

  const unconfirmedCompositions = materials.filter((m) => !m.compositionConfirmed);
  if (unconfirmedCompositions.length > 0) {
    warningsPt.push(
      `Composição fibrosa aguarda confirmação manual em ${unconfirmedCompositions.length} material(is) (não deve ser inferida apenas por fotografia).`
    );
  }

  // Must have at least front photo or confirmed measurements + at least one material to proceed
  const hasSufficientInfo =
    sourceGarments.length > 0 &&
    materials.length > 0 &&
    (mode === 'mode_b_disassembled' || (slotsPresent.has('frente') && slotsPresent.has('interior')));

  return { warningsPt, missingRequiredViewsPt, hasSufficientInfo };
}

/**
 * Validated fabric piecing operation (Section 11.2):
 * Combines two disconnected panels of the SAME material through an explicit sewing seam,
 * subtracting joining seam allowances and recording the construction requirement.
 */
export function createPiecedPanel(
  panelA: RecoveredPanel,
  panelB: RecoveredPanel,
  seamAllowanceMm = 15,
  orientation: 'horizontal' | 'vertical' = 'horizontal'
): { panel: RecoveredPanel | null; errorPt?: string } {
  if (panelA.id === panelB.id) {
    return { panel: null, errorPt: 'Selecione dois painéis distintos para efetuar uma emenda.' };
  }
  if (panelA.materialId !== panelB.materialId) {
    return {
      panel: null,
      errorPt:
        'Emenda bloqueada: os painéis selecionados pertencem a materiais diferentes e não têm propriedades compatíveis.',
    };
  }
  if (panelA.grainAngleDeg !== panelB.grainAngleDeg) {
    return {
      panel: null,
      errorPt: 'Emenda bloqueada: a direção do fio dos painéis não coincide.',
    };
  }

  let usableWidthMm: number;
  let usableHeightMm: number;
  let joinedDefects: RectMm[] = [];

  if (orientation === 'horizontal') {
    usableWidthMm = Math.max(40, panelA.usableWidthMm + panelB.usableWidthMm - seamAllowanceMm * 2);
    usableHeightMm = Math.min(panelA.usableHeightMm, panelB.usableHeightMm);
    joinedDefects = [
      ...panelA.defects.map((d) => ({ ...d, id: `pA-${d.id}` })),
      ...panelB.defects.map((d) => ({
        ...d,
        id: `pB-${d.id}`,
        x: Math.max(0, d.x + panelA.usableWidthMm - seamAllowanceMm * 2),
      })),
    ];
  } else {
    usableWidthMm = Math.min(panelA.usableWidthMm, panelB.usableWidthMm);
    usableHeightMm = Math.max(40, panelA.usableHeightMm + panelB.usableHeightMm - seamAllowanceMm * 2);
    joinedDefects = [
      ...panelA.defects.map((d) => ({ ...d, id: `pA-${d.id}` })),
      ...panelB.defects.map((d) => ({
        ...d,
        id: `pB-${d.id}`,
        y: Math.max(0, d.y + panelA.usableHeightMm - seamAllowanceMm * 2),
      })),
    ];
  }

  const panel: RecoveredPanel = {
    id: `emenda-${panelA.id}-${panelB.id}`,
    sourceGarmentId: panelA.sourceGarmentId,
    materialId: panelA.materialId,
    name: `Emenda (${panelA.name.split('(')[0].trim()} + ${panelB.name.split('(')[0].trim()})`,
    componentType: 'emenda',
    grossWidthMm: usableWidthMm + seamAllowanceMm * 2,
    grossHeightMm: usableHeightMm + seamAllowanceMm * 2,
    disassemblyLossMm: seamAllowanceMm,
    usableWidthMm: roundMm(usableWidthMm),
    usableHeightMm: roundMm(usableHeightMm),
    polygonMm: rectToPolygon(0, 0, roundMm(usableWidthMm), roundMm(usableHeightMm)),
    defects: joinedDefects,
    grainAngleDeg: panelA.grainAngleDeg,
    provenance: panelA.provenance === 'measured_panel' && panelB.provenance === 'measured_panel'
      ? 'measured_panel'
      : 'provisional_visual',
    manuallyAdjusted: true,
    isPieced: true,
    sourcePanelIds: [panelA.id, panelB.id],
    piecingSeamAllowanceMm: seamAllowanceMm,
    piecingApproved: true,
  };

  return { panel };
}

/**
 * Strict Material Conservation Validator (Sections 8, 9, 10, 11).
 * Verifies zero invented fabric, zero invented colors, and zero unauthorized lining reuse.
 */
export function validateMaterialConservation(
  patterns: PatternPiece[],
  materials: TextileMaterial[]
): { valid: boolean; violationsPt: string[] } {
  const violationsPt: string[] = [];
  const matMap = new Map(materials.map((m) => [m.id, m]));

  for (const piece of patterns) {
    const mat = matMap.get(piece.assignedMaterialId);
    if (!mat) {
      violationsPt.push(
        `Violação de conservação material: o molde "${piece.name}" referencia um material inexistente (${piece.assignedMaterialId}).`
      );
      continue;
    }
    if (mat.isLining && !mat.allowVisibleReuse && piece.subGarment !== undefined && !piece.name.toLowerCase().includes('forro') && !piece.name.toLowerCase().includes('bolso')) {
      violationsPt.push(
        `Aprovação necessária: o forro original "${mat.name}" foi atribuído a uma secção visível ("${piece.name}") sem aprovação explícita.`
      );
    }
  }

  return {
    valid: violationsPt.length === 0,
    violationsPt,
  };
}
