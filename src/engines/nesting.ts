import type {
  FabricAccounting,
  FeasibilityStatus,
  GarmentPhoto,
  NestingAndFeasibilityReport,
  PatternPiece,
  PlacedPatternInstance,
  Point2D,
  RecoveredPanel,
  ReconstructionMode,
  SourceGarment,
  TextileMaterial,
  UnplacedPatternInstance,
} from '../types/garment';
import {
  mirrorPolygonX,
  normalizePolygonOrigin,
  polygonBoundingBox,
  polygonContainedInPolygon,
  polygonIntersectsDefect,
  polygonsOverlap,
  rotatePolygon,
  roundMm,
  translatePolygon,
} from './geometry';
import {
  analyzeReconstructionUncertainty,
  computePanelRecoveryMetrics,
  validateMaterialConservation,
} from './deconstruction';
import { validatePatternSeams } from './patternDrafting';

interface ExpandedInstance {
  instanceId: string;
  piece: PatternPiece;
  copyIndex: number;
  mirrored: boolean;
  cuttingPoly: Point2D[];
  sewingPoly: Point2D[];
  grainline: [Point2D, Point2D];
  widthMm: number;
  heightMm: number;
  areaMm2: number;
}

function expandPatternInstances(patterns: PatternPiece[]): ExpandedInstance[] {
  const instances: ExpandedInstance[] = [];
  for (const piece of patterns) {
    for (let i = 0; i < piece.quantity; i++) {
      const mirrored = piece.mirrorPair && i % 2 === 1;
      const cutPoly = mirrored
        ? normalizePolygonOrigin(mirrorPolygonX(piece.cuttingPolygonMm))
        : normalizePolygonOrigin(piece.cuttingPolygonMm);
      const sewPoly = mirrored
        ? mirrorPolygonX(piece.sewingPolygonMm)
        : piece.sewingPolygonMm;

      // Align sewing poly with cutting poly's normalized shift
      const rawBox = polygonBoundingBox(
        mirrored ? mirrorPolygonX(piece.cuttingPolygonMm) : piece.cuttingPolygonMm
      );
      const alignedSew = sewPoly.map((p) => ({
        x: roundMm(p.x - rawBox.minX),
        y: roundMm(p.y - rawBox.minY),
      }));
      const box = polygonBoundingBox(cutPoly);
      const gx = roundMm(box.width * 0.5);

      instances.push({
        instanceId: `${piece.id}__copy_${i + 1}`,
        piece,
        copyIndex: i + 1,
        mirrored,
        cuttingPoly: cutPoly,
        sewingPoly: alignedSew,
        grainline: [
          { x: gx, y: roundMm(Math.max(15, box.height * 0.16)) },
          { x: gx, y: roundMm(Math.min(box.height - 15, box.height * 0.84)) },
        ],
        widthMm: roundMm(box.width),
        heightMm: roundMm(box.height),
        areaMm2: piece.areaMm2,
      });
    }
  }
  // Place largest / tallest pieces first (First-Fit Decreasing heuristic)
  return instances.sort((a, b) => b.areaMm2 - a.areaMm2 || b.heightMm - a.heightMm);
}

/**
 * Irregular 2D polygon nesting across multiple disconnected recovered panels.
 * Strictly respects:
 * - Separate disconnected panels (never merges panels without an approved pieced panel)
 * - Material identity matching
 * - Grainline (never 90° off-grain)
 * - Nap & directional prints (forbids 180° flip when hasNap or isDirectionalPrint)
 * - Print repeat snapping
 * - Defect region exclusion
 * - Cutting scissor clearance (4mm)
 */
export function runNestingAndFeasibility(params: {
  patterns: PatternPiece[];
  panels: RecoveredPanel[];
  materials: TextileMaterial[];
  sourceGarments: SourceGarment[];
  photos: GarmentPhoto[];
  reconstructionMode: ReconstructionMode;
  cuttingClearanceMm?: number;
}): NestingAndFeasibilityReport {
  const {
    patterns,
    panels,
    materials,
    sourceGarments,
    photos,
    reconstructionMode,
    cuttingClearanceMm = 4,
  } = params;

  const materialMap = new Map(materials.map((m) => [m.id, m]));
  const expanded = expandPatternInstances(patterns);

  // Exclude raw source panels that have already been consumed by an approved pieced panel
  const consumedPanelIds = new Set<string>();
  for (const p of panels) {
    if (p.isPieced && p.piecingApproved && p.sourcePanelIds) {
      for (const sid of p.sourcePanelIds) consumedPanelIds.add(sid);
    }
  }
  const activePanels = panels.filter((p) => !consumedPanelIds.has(p.id));

  // Track placed polygons per panel
  const placedByPanel = new Map<string, PlacedPatternInstance[]>();
  for (const panel of activePanels) placedByPanel.set(panel.id, []);

  const placedInstances: PlacedPatternInstance[] = [];
  const unplacedInstances: UnplacedPatternInstance[] = [];

  for (const inst of expanded) {
    const mat = materialMap.get(inst.piece.assignedMaterialId);
    if (!mat) {
      unplacedInstances.push({
        instanceId: inst.instanceId,
        pieceId: inst.piece.id,
        pieceCode: inst.piece.code,
        pieceName: inst.piece.name,
        materialId: inst.piece.assignedMaterialId,
        widthMm: inst.widthMm,
        heightMm: inst.heightMm,
        areaMm2: inst.areaMm2,
        reasonPt: 'Material atribuído não existe no inventário fornecido.',
      });
      continue;
    }

    // Strict rotation rules:
    // Grainline MUST stay aligned with panel grain (0° or 180° only).
    // Nap or directional print forbids 180° flip!
    const allowedRotations: number[] =
      !mat.hasNap && !mat.isDirectionalPrint && inst.piece.allowRotation180 ? [0, 180] : [0];

    const compatiblePanels = activePanels
      .filter((p) => p.materialId === mat.id)
      // Prefer tighter-fitting panels first (Best-Fit) to preserve larger panels for big pieces
      .sort((a, b) => a.usableWidthMm * a.usableHeightMm - b.usableWidthMm * b.usableHeightMm);

    let placed = false;

    for (const panel of compatiblePanels) {
      const panelPlaced = placedByPanel.get(panel.id) || [];
      const panelBox = polygonBoundingBox(panel.polygonMm);

      for (const rotDeg of allowedRotations) {
        const candidateCut = rotDeg === 0 ? inst.cuttingPoly : rotatePolygon(inst.cuttingPoly, rotDeg);
        const candidateSew = rotDeg === 0 ? inst.sewingPoly : rotatePolygon(inst.sewingPoly, rotDeg);
        const candBox = polygonBoundingBox(candidateCut);

        if (
          candBox.width > panelBox.width + 0.5 ||
          candBox.height > panelBox.height + 0.5
        ) {
          continue;
        }

        // Build candidate anchor coordinates (edge-hugging from existing placed pieces + grid sweep)
        const stepX = Math.max(12, Math.min(24, Math.floor((panelBox.width - candBox.width) / 14) || 12));
        const stepY =
          mat.printRepeatMm > 0
            ? mat.printRepeatMm
            : Math.max(12, Math.min(24, Math.floor((panelBox.height - candBox.height) / 14) || 12));

        const xCandidates = new Set<number>([0]);
        const yCandidates = new Set<number>([0]);

        for (const existing of panelPlaced) {
          const eb = polygonBoundingBox(existing.placedPolygonMm);
          xCandidates.add(roundMm(eb.maxX + cuttingClearanceMm));
          yCandidates.add(roundMm(eb.maxY + cuttingClearanceMm));
        }

        for (let x = 0; x <= panelBox.width - candBox.width + 0.5; x += stepX) {
          xCandidates.add(roundMm(x));
        }
        xCandidates.add(roundMm(Math.max(0, panelBox.width - candBox.width)));

        for (let y = 0; y <= panelBox.height - candBox.height + 0.5; y += stepY) {
          yCandidates.add(roundMm(y));
        }
        if (mat.printRepeatMm === 0) {
          yCandidates.add(roundMm(Math.max(0, panelBox.height - candBox.height)));
        }

        const sortedY = Array.from(yCandidates).sort((a, b) => a - b);
        const sortedX = Array.from(xCandidates).sort((a, b) => a - b);

        outerSearch: for (const cy of sortedY) {
          if (cy + candBox.height > panelBox.height + 0.5) continue;
          for (const cx of sortedX) {
            if (cx + candBox.width > panelBox.width + 0.5) continue;

            const shiftedCut = translatePolygon(candidateCut, cx, cy);

            // 1. Strict geometric containment inside recovered panel polygon
            if (!polygonContainedInPolygon(shiftedCut, panel.polygonMm)) continue;

            // 2. Defect exclusion check
            let hitsDefect = false;
            for (const defect of panel.defects) {
              if (polygonIntersectsDefect(shiftedCut, defect, 4)) {
                hitsDefect = true;
                break;
              }
            }
            if (hitsDefect) continue;

            // 3. Collision check against already placed pieces in this panel
            let collides = false;
            for (const existing of panelPlaced) {
              if (polygonsOverlap(shiftedCut, existing.placedPolygonMm, cuttingClearanceMm)) {
                collides = true;
                break;
              }
            }
            if (collides) continue;

            // Valid placement found!
            const shiftedSew = translatePolygon(candidateSew, cx, cy);
            const gBox = polygonBoundingBox(shiftedCut);
            const placement: PlacedPatternInstance = {
              instanceId: inst.instanceId,
              pieceId: inst.piece.id,
              pieceCode: inst.piece.code,
              pieceName: inst.piece.name,
              copyIndex: inst.copyIndex,
              mirrored: inst.mirrored,
              panelId: panel.id,
              panelName: panel.name,
              materialId: mat.id,
              x: cx,
              y: cy,
              rotationDeg: rotDeg,
              placedPolygonMm: shiftedCut,
              sewingPolygonMm: shiftedSew,
              grainlineMm: [
                { x: roundMm((gBox.minX + gBox.maxX) / 2), y: roundMm(gBox.minY + gBox.height * 0.18) },
                { x: roundMm((gBox.minX + gBox.maxX) / 2), y: roundMm(gBox.maxY - gBox.height * 0.18) },
              ],
              areaMm2: inst.areaMm2,
            };

            panelPlaced.push(placement);
            placedInstances.push(placement);
            placed = true;
            break outerSearch;
          }
        }
        if (placed) break;
      }
      if (placed) break;
    }

    if (!placed) {
      const matPanels = activePanels.filter((p) => p.materialId === mat.id);
      const maxPanelW = matPanels.reduce((m, p) => Math.max(m, p.usableWidthMm), 0);
      const maxPanelH = matPanels.reduce((m, p) => Math.max(m, p.usableHeightMm), 0);
      let reasonPt = 'Sem espaço livre contíguo após alocação dos restantes moldes.';
      if (matPanels.length === 0) {
        reasonPt = `Nenhum painel recuperável disponível para o material "${mat.name}".`;
      } else if (inst.widthMm > maxPanelW || inst.heightMm > maxPanelH) {
        reasonPt = `Dimensão do molde (${(inst.widthMm / 10).toFixed(1)} × ${(inst.heightMm / 10).toFixed(1)} cm) excede o maior painel disponível (${(maxPanelW / 10).toFixed(1)} × ${(maxPanelH / 10).toFixed(1)} cm) mantendo o sentido do fio.`;
      } else if (matPanels.some((p) => p.defects.length > 0)) {
        reasonPt = 'Zonas danificadas excluídas e restrições de orientação impedem encaixe sem sobreposição.';
      }
      unplacedInstances.push({
        instanceId: inst.instanceId,
        pieceId: inst.piece.id,
        pieceCode: inst.piece.code,
        pieceName: inst.piece.name,
        materialId: mat.id,
        widthMm: inst.widthMm,
        heightMm: inst.heightMm,
        areaMm2: inst.areaMm2,
        reasonPt,
      });
    }
  }

  // --- Complete Fabric Accounting (Section 31) ---
  let grossAreaMm2 = 0;
  let recoverableAreaMm2 = 0;
  let unusableAreaMm2 = 0;
  let piecingSeamAreaMm2 = 0;

  for (const panel of activePanels) {
    const metrics = computePanelRecoveryMetrics(panel);
    grossAreaMm2 += metrics.grossAreaMm2;
    recoverableAreaMm2 += metrics.netRecoverableAreaMm2;
    unusableAreaMm2 += metrics.disassemblyLossAreaMm2 + metrics.defectAreaMm2;
    if (panel.isPieced && panel.piecingSeamAllowanceMm) {
      piecingSeamAreaMm2 += panel.usableHeightMm * panel.piecingSeamAllowanceMm * 2;
    }
  }

  const assignedPatternAreaMm2 = placedInstances.reduce((s, p) => s + p.areaMm2, 0);
  const usedPanelIds = new Set(placedInstances.map((p) => p.panelId));
  const usedPanelsRecoverableMm2 = activePanels
    .filter((p) => usedPanelIds.has(p.id))
    .reduce((s, p) => s + computePanelRecoveryMetrics(p).netRecoverableAreaMm2, 0);
  const unusedRecoverableAreaMm2 = activePanels
    .filter((p) => !usedPanelIds.has(p.id))
    .reduce((s, p) => s + computePanelRecoveryMetrics(p).netRecoverableAreaMm2, 0);
  const cuttingWasteMm2 = Math.max(0, usedPanelsRecoverableMm2 - assignedPatternAreaMm2);
  const utilizationPercent =
    recoverableAreaMm2 > 0
      ? Math.min(100, Math.round((assignedPatternAreaMm2 / recoverableAreaMm2) * 1000) / 10)
      : 0;

  const accounting: FabricAccounting = {
    grossAreaMm2: roundMm(grossAreaMm2),
    recoverableAreaMm2: roundMm(recoverableAreaMm2),
    unusableAreaMm2: roundMm(unusableAreaMm2),
    assignedPatternAreaMm2: roundMm(assignedPatternAreaMm2),
    piecingSeamAreaMm2: roundMm(piecingSeamAreaMm2),
    cuttingWasteMm2: roundMm(cuttingWasteMm2),
    unusedRecoverableAreaMm2: roundMm(unusedRecoverableAreaMm2),
    utilizationPercent,
  };

  // --- Seam, Conservation & Uncertainty Validation ---
  const seamValidation = validatePatternSeams(patterns);
  const conservation = validateMaterialConservation(patterns, materials);
  const uncertainty = analyzeReconstructionUncertainty({
    mode: reconstructionMode,
    photos,
    sourceGarments,
    materials,
  });

  // --- Strict 5-State Feasibility Classification (Section 32) ---
  let status: FeasibilityStatus;
  let statusLabelPt: string;
  let summaryPt: string;
  const recommendedActionsPt: string[] = [];

  const blockingComponentsPt = Array.from(
    new Set(unplacedInstances.map((u) => `${u.pieceName} (${(u.widthMm / 10).toFixed(1)} × ${(u.heightMm / 10).toFixed(1)} cm)`))
  );

  if (!uncertainty.hasSufficientInfo) {
    status = 'insufficient_information';
    statusLabelPt = 'Informação insuficiente para determinar viabilidade';
    summaryPt =
      'Faltam dados críticos da peça original (ex.: vista interior/forro em Modo A ou medidas confirmadas). Complete o levantamento antes de validar o corte.';
    recommendedActionsPt.push(...uncertainty.missingRequiredViewsPt);
  } else if (
    unplacedInstances.length === 0 &&
    seamValidation.allPassed &&
    conservation.valid &&
    patterns.length > 0
  ) {
    status = 'fully_feasible';
    statusLabelPt = 'Totalmente viável';
    summaryPt = `Todos os ${placedInstances.length} moldes encaixam geometricamente nos painéis recuperáveis reais respeitando o sentido do fio e a conservação absoluta dos materiais.`;
  } else if (!conservation.valid) {
    status = 'not_feasible';
    statusLabelPt = 'Inviável — violação de conservação material';
    summaryPt = conservation.violationsPt.join(' ');
    recommendedActionsPt.push('Aprovar explicitamente a reutilização do forro ou restringir o design aos materiais do inventário.');
  } else {
    const ratioUnplaced = expanded.length > 0 ? unplacedInstances.length / expanded.length : 1;
    const totalNeededArea = expanded.reduce((s, e) => s + e.areaMm2, 0);

    if (ratioUnplaced <= 0.35 && totalNeededArea <= recoverableAreaMm2 * 1.15) {
      status = 'feasible_with_modification';
      statusLabelPt = 'Viável com modificação de design';
      summaryPt = `${unplacedInstances.length} de ${expanded.length} moldes não couberam nos painéis individuais atuais. Pequenos ajustes de design ou emendas aprovadas tornam o modelo exequível.`;
      recommendedActionsPt.push(
        'Reduzir o comprimento da peça (ex.: de midi para acima do joelho) ou remover mangas/bolsos.',
        'Ativar emenda estrutural (piecing) unindo dois painéis compatíveis do mesmo tecido no Passo 6.',
        'Aprovar o aproveitamento do forro original para vistas interiores ou detalhes contrastantes.'
      );
    } else if (totalNeededArea > recoverableAreaMm2 * 1.15 && totalNeededArea <= recoverableAreaMm2 * 2.2) {
      status = 'feasible_with_additional_garment';
      statusLabelPt = 'Viável com peça de origem adicional';
      summaryPt = `A área exigida (${(totalNeededArea / 10000).toFixed(2)} m²) excede o tecido recuperável disponível (${(recoverableAreaMm2 / 10000).toFixed(2)} m²). Não é permitido inventar tecido nem reduzir silenciosamente o tamanho selecionado.`;
      recommendedActionsPt.push(
        'Adicionar uma segunda peça de origem (fotografada e inventariada separadamente) para fornecer tecido adicional.',
        'Escolher uma categoria alvo com menor consumo (ex.: saia, top ou colete).'
      );
    } else {
      status = 'not_feasible';
      statusLabelPt = 'Inviável com os materiais fornecidos';
      summaryPt = `${unplacedInstances.length} de ${expanded.length} moldes obrigatórios excedem a geometria física dos painéis disponíveis. O sistema recusou inventar tecido e manteve rigorosamente o tamanho escolhido.`;
      recommendedActionsPt.push(
        'Adicionar outra peça de origem compatível ao inventário.',
        'Alterar o modelo para uma silhueta mais curta ou sem mangas.'
      );
    }
  }

  return {
    status,
    statusLabelPt,
    summaryPt,
    placedInstances,
    unplacedInstances,
    accounting,
    seamChecks: seamValidation.checks,
    allSeamsCompatible: seamValidation.allPassed,
    materialConservationValid: conservation.valid,
    conservationViolationsPt: conservation.violationsPt,
    uncertaintyWarningsPt: uncertainty.warningsPt,
    blockingComponentsPt,
    recommendedActionsPt,
    computedAt: new Date().toISOString(),
  };
}
