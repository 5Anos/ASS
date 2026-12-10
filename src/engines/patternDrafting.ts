import type {
  BodyMeasurementsMm,
  DesignSpecification,
  PatternDart,
  PatternNotch,
  PatternPiece,
  Point2D,
  SeamValidationCheck,
  TextileMaterial,
} from '../types/garment';
import {
  distanceMm,
  normalizePolygonOrigin,
  offsetPolygonOutward,
  polygonArea,
  polygonBoundingBox,
  polylineLengthMm,
  roundMm,
} from './geometry';
import { calculateEaseMm, computeDifferentialGrading } from './sizingAndGrading';

function createPiece(params: {
  id: string;
  code: string;
  name: string;
  subGarment?: 'parte_superior' | 'parte_inferior' | 'unico';
  assignedMaterialId: string;
  quantity: number;
  mirrorPair: boolean;
  cutOnFold: boolean;
  seamAllowanceMm: number;
  rawSewingPoly: Point2D[];
  notches?: PatternNotch[];
  darts?: PatternDart[];
  seamEdges?: PatternPiece['seamEdges'];
  joiningNotesPt: string;
  allowRotation180: boolean;
}): PatternPiece {
  const offsetPoly = offsetPolygonOutward(params.rawSewingPoly, params.seamAllowanceMm);
  // Shift both sewing and cutting polygons by the same offset so cutting box starts at (0,0)
  const cutBox = polygonBoundingBox(offsetPoly);
  const shiftX = -cutBox.minX;
  const shiftY = -cutBox.minY;

  const cuttingPolygonMm = offsetPoly.map((p) => ({
    x: roundMm(p.x + shiftX),
    y: roundMm(p.y + shiftY),
  }));
  const sewingPolygonMm = params.rawSewingPoly.map((p) => ({
    x: roundMm(p.x + shiftX),
    y: roundMm(p.y + shiftY),
  }));
  const box = polygonBoundingBox(cuttingPolygonMm);

  const grainX = roundMm(box.width * 0.5);
  const grainline: [Point2D, Point2D] = [
    { x: grainX, y: roundMm(Math.max(20, box.height * 0.16)) },
    { x: grainX, y: roundMm(Math.min(box.height - 20, box.height * 0.84)) },
  ];

  const shiftedNotches = (params.notches || []).map((n) => ({
    ...n,
    position: { x: roundMm(n.position.x + shiftX), y: roundMm(n.position.y + shiftY) },
  }));

  const shiftedDarts = (params.darts || []).map((d) => ({
    ...d,
    apex: { x: roundMm(d.apex.x + shiftX), y: roundMm(d.apex.y + shiftY) },
    legA: { x: roundMm(d.legA.x + shiftX), y: roundMm(d.legA.y + shiftY) },
    legB: { x: roundMm(d.legB.x + shiftX), y: roundMm(d.legB.y + shiftY) },
  }));

  const foldEdge: [Point2D, Point2D] | undefined = params.cutOnFold
    ? [sewingPolygonMm[0], sewingPolygonMm[sewingPolygonMm.length - 1]]
    : undefined;

  return {
    id: params.id,
    code: params.code,
    name: params.name,
    subGarment: params.subGarment || 'unico',
    assignedMaterialId: params.assignedMaterialId,
    quantity: params.quantity,
    mirrorPair: params.mirrorPair,
    cutOnFold: params.cutOnFold,
    foldEdge,
    seamAllowanceMm: params.seamAllowanceMm,
    sewingPolygonMm,
    cuttingPolygonMm,
    widthMm: roundMm(box.width),
    heightMm: roundMm(box.height),
    areaMm2: roundMm(polygonArea(cuttingPolygonMm)),
    grainline,
    notches: shiftedNotches,
    darts: shiftedDarts,
    seamEdges: params.seamEdges || [],
    joiningNotesPt: params.joiningNotesPt,
    allowRotation180: params.allowRotation180,
  };
}

function resolveTargetLengthMm(design: DesignSpecification, bodyMm: BodyMeasurementsMm): number {
  const isSkirt = design.targetCategory === 'saia';
  const isUpper = ['top', 'blusa', 'camisa', 'tshirt', 'colete', 'casaco', 'blazer'].includes(
    design.targetCategory
  );
  const isTrouser = ['calcas', 'calcas_ganga', 'calcoes'].includes(design.targetCategory);

  if (isTrouser) {
    if (design.targetCategory === 'calcoes' || design.length === 'curto') return Math.round(bodyMm.outseam * 0.42);
    if (design.length === 'midi') return Math.round(bodyMm.outseam * 0.78);
    return Math.round(bodyMm.outseam * 0.98);
  }

  if (isUpper) {
    const baseTorso = bodyMm.backWaistLength;
    if (design.length === 'curto') return Math.round(baseTorso * 1.05);
    if (design.length === 'comprido' || design.targetCategory === 'sobretudo') {
      return Math.round(baseTorso + 480);
    }
    return Math.round(baseTorso + (design.targetCategory === 'casaco' || design.targetCategory === 'blazer' ? 230 : 170));
  }

  if (isSkirt) {
    const scale = bodyMm.height / 1680;
    const map = {
      curto: 430,
      acima_joelho: 510,
      joelho: 590,
      midi: 720,
      comprido: 920,
    };
    return Math.round(map[design.length] * scale);
  }

  // Dress / Jumpsuit / Two-piece
  const scale = bodyMm.height / 1680;
  const map = {
    curto: 840,
    acima_joelho: 920,
    joelho: 1000,
    midi: 1120,
    comprido: 1320,
  };
  return Math.round(map[design.length] * scale);
}

/**
 * Generates genuine, differentially graded, measurement-driven 2D sewing patterns in mm.
 * Every pattern piece uses only verified material IDs from the user's inventory.
 */
export function generateParametricPatterns(params: {
  design: DesignSpecification;
  bodyMeasurementsMm: BodyMeasurementsMm;
  materials: TextileMaterial[];
  seamAllowanceOverrides?: Record<string, number>;
}): PatternPiece[] {
  const { design, bodyMeasurementsMm: body, materials, seamAllowanceOverrides } = params;
  const primaryMat =
    materials.find((m) => m.id === design.materialAllocation.primaryMaterialId) || materials[0];
  if (!primaryMat) return [];
  const saFor = (pieceId: string, fallbackMm: number) =>
    seamAllowanceOverrides && typeof seamAllowanceOverrides[pieceId] === 'number'
      ? Math.max(5, Math.min(30, seamAllowanceOverrides[pieceId]))
      : fallbackMm;

  const secondaryMat =
    design.materialAllocation.secondaryMaterialId &&
    materials.find((m) => m.id === design.materialAllocation.secondaryMaterialId);
  const liningMat =
    design.materialAllocation.liningMaterialId &&
    materials.find((m) => m.id === design.materialAllocation.liningMaterialId);

  const ease = calculateEaseMm({
    targetCategory: design.targetCategory,
    fit: design.fit,
    fabricConstruction: primaryMat.construction,
    stretchPercent: primaryMat.stretchPercent,
  });

  const grade = computeDifferentialGrading(body);
  const seamAllowanceMm = primaryMat.construction === 'malha' ? 10 : 15;
  const allowRot180 = !primaryMat.hasNap && !primaryMat.isDirectionalPrint;

  const pieces: PatternPiece[] = [];

  const quarterBust = roundMm((body.bust + ease.bustEaseMm) / 4);
  const quarterWaist = roundMm((body.waist + ease.waistEaseMm) / 4);
  const quarterHip = roundMm((body.fullHip + ease.hipEaseMm) / 4);
  const halfShoulder = roundMm(body.shoulderWidth / 2);
  const neckW = roundMm(body.neckCircumference / 6 + 6 + grade.neckDelta * 0.2);
  const neckDropFront =
    design.neckline === 'em_v' ? 155 : design.neckline === 'quadrado' ? 120 : design.neckline === 'barco' ? 58 : 88;
  const neckDropBack = 24;
  const shoulderSlope = 36;
  const armholeDepth = roundMm(body.armholeDepth + ease.armholeEaseMm * 0.35);
  const bodiceLen = roundMm(body.backWaistLength + 10);

  const flareMm =
    design.silhouette === 'evase'
      ? 65
      : design.silhouette === 'ampla'
      ? 110
      : design.silhouette === 'ajustada'
      ? -12
      : 18;

  const isSkirtOnly = design.targetCategory === 'saia';
  const isTrousers = ['calcas', 'calcas_ganga', 'calcoes'].includes(design.targetCategory);
  const isTwoPiece = design.targetCategory === 'conjunto_duas_pecas';
  const isDress = design.targetCategory === 'vestido' || design.targetCategory === 'macacao';
  const isUpper = !isSkirtOnly && !isTrousers;

  const accentMatId =
    design.allowLiningAsVisibleAccent && liningMat && liningMat.allowVisibleReuse
      ? liningMat.id
      : secondaryMat
      ? secondaryMat.id
      : primaryMat.id;

  // --- 1. UPPER BODICE / DRESS / JACKET / TOP / WAISTCOAT ---
  if (isUpper) {
    const totalUpperLen = isTwoPiece
      ? roundMm(body.backWaistLength + 55)
      : isDress
      ? resolveTargetLengthMm(design, body)
      : resolveTargetLengthMm(design, body);

    const hipY = Math.min(totalUpperLen - 20, roundMm(bodiceLen + 195));
    const hemQuarterW = isDress
      ? roundMm(Math.max(quarterHip + flareMm, quarterWaist + 40))
      : roundMm(Math.max(quarterBust + (design.silhouette === 'ampla' ? 35 : 5), quarterWaist + 22));

    const frontBustW = roundMm(quarterBust + 10); // Front balance (+10mm over back)
    const backBustW = roundMm(quarterBust - 10);
    const frontWaistW = roundMm(quarterWaist + (design.hasDarts ? 34 : 10));
    const backWaistW = roundMm(quarterWaist + (design.hasDarts ? 18 : -6));

    // Front Panel (2 mirrored halves so jacket/trouser narrow panels can fit cleanly without requiring fold double-width)
    const frontPoly: Point2D[] = [
      { x: 0, y: neckDropFront },
      { x: neckW, y: 0 },
      { x: halfShoulder, y: shoulderSlope },
      { x: roundMm(halfShoulder - 12), y: roundMm(armholeDepth * 0.62) },
      { x: frontBustW, y: armholeDepth },
      { x: frontWaistW, y: bodiceLen },
      ...(isDress ? [{ x: roundMm(quarterHip + 8), y: hipY }] : []),
      { x: roundMm(hemQuarterW + 6), y: totalUpperLen },
      { x: 0, y: totalUpperLen },
    ];

    const backPoly: Point2D[] = [
      { x: 0, y: neckDropBack },
      { x: neckW, y: 0 },
      { x: halfShoulder, y: shoulderSlope },
      { x: roundMm(halfShoulder - 6), y: roundMm(armholeDepth * 0.62) },
      { x: backBustW, y: armholeDepth },
      { x: backWaistW, y: bodiceLen },
      ...(isDress ? [{ x: roundMm(quarterHip - 4), y: hipY }] : []),
      { x: roundMm(hemQuarterW - 6), y: totalUpperLen },
      { x: 0, y: totalUpperLen },
    ];

    // Calculate true mated seam lengths
    const frontShoulderLen = roundMm(distanceMm(frontPoly[1], frontPoly[2]));
    const backShoulderLen = roundMm(distanceMm(backPoly[1], backPoly[2]));
    const frontArmholeLen = polylineLengthMm([frontPoly[2], frontPoly[3], frontPoly[4]]);
    const backArmholeLen = polylineLengthMm([backPoly[2], backPoly[3], backPoly[4]]);
    const frontSidePoints = isDress
      ? [frontPoly[4], frontPoly[5], frontPoly[6], frontPoly[7]]
      : [frontPoly[4], frontPoly[5], frontPoly[6]];
    const backSidePoints = isDress
      ? [backPoly[4], backPoly[5], backPoly[6], backPoly[7]]
      : [backPoly[4], backPoly[5], backPoly[6]];
    const frontSideLen = polylineLengthMm(frontSidePoints);
    const backSideLen = polylineLengthMm(backSidePoints);
    const frontNeckLen = roundMm(distanceMm(frontPoly[0], frontPoly[1]));
    const backNeckLen = roundMm(distanceMm(backPoly[0], backPoly[1]));

    const frontDarts: PatternDart[] = design.hasDarts
      ? [
          {
            id: 'dart-f-waist',
            apex: { x: roundMm(frontBustW * 0.44), y: roundMm(armholeDepth + 35) },
            legA: { x: roundMm(frontBustW * 0.44 - 11), y: bodiceLen },
            legB: { x: roundMm(frontBustW * 0.44 + 11), y: bodiceLen },
            intakeMm: 22,
          },
        ]
      : [];

    const backDarts: PatternDart[] = design.hasDarts
      ? [
          {
            id: 'dart-b-waist',
            apex: { x: roundMm(backBustW * 0.42), y: roundMm(armholeDepth + 25) },
            legA: { x: roundMm(backBustW * 0.42 - 10), y: bodiceLen },
            legB: { x: roundMm(backBustW * 0.42 + 10), y: bodiceLen },
            intakeMm: 20,
          },
        ]
      : [];

    pieces.push(
      createPiece({
        id: 'piece-front-bodice',
        code: 'M-01',
        name: isDress ? 'Frente do Vestido (Par)' : isTwoPiece ? 'Frente do Top (Par)' : 'Painel Frente (Par)',
        subGarment: isTwoPiece ? 'parte_superior' : 'unico',
        assignedMaterialId: primaryMat.id,
        quantity: 2,
        mirrorPair: true,
        cutOnFold: false,
        seamAllowanceMm,
        rawSewingPoly: normalizePolygonOrigin(frontPoly),
        darts: frontDarts,
        notches: [
          { id: 'n-f-cava', position: frontPoly[3], label: 'Pique cava frente', edgeRef: 'cava_frente' },
          { id: 'n-f-cintura', position: frontPoly[5], label: 'Pique cintura', edgeRef: 'lateral_frente' },
        ],
        seamEdges: [
          { id: 'ombro_frente', name: 'Costura de Ombro', lengthMm: frontShoulderLen, matesWithPieceId: 'piece-back-bodice', matesWithEdgeId: 'ombro_costas', maxToleranceMm: 3 },
          { id: 'lateral_frente', name: 'Costura Lateral', lengthMm: frontSideLen, matesWithPieceId: 'piece-back-bodice', matesWithEdgeId: 'lateral_costas', maxToleranceMm: 6 },
          { id: 'cava_frente', name: 'Cava Frente', lengthMm: frontArmholeLen, matesWithPieceId: 'piece-sleeve', matesWithEdgeId: 'copa_frente', maxToleranceMm: 18 },
        ],
        joiningNotesPt: 'Unir ombros e laterais com as costas; aplicar costura central ou vista frontal conforme fecho selecionado.',
        allowRotation180: allowRot180,
      })
    );

    pieces.push(
      createPiece({
        id: 'piece-back-bodice',
        code: 'M-02',
        name: isDress ? 'Costas do Vestido (Par)' : isTwoPiece ? 'Costas do Top (Par)' : 'Painel Costas (Par)',
        subGarment: isTwoPiece ? 'parte_superior' : 'unico',
        assignedMaterialId: primaryMat.id,
        quantity: 2,
        mirrorPair: true,
        cutOnFold: false,
        seamAllowanceMm,
        rawSewingPoly: normalizePolygonOrigin(backPoly),
        darts: backDarts,
        notches: [
          { id: 'n-b-cava', position: backPoly[3], label: 'Pique duplo cava costas', edgeRef: 'cava_costas' },
          { id: 'n-b-cintura', position: backPoly[5], label: 'Pique cintura', edgeRef: 'lateral_costas' },
        ],
        seamEdges: [
          { id: 'ombro_costas', name: 'Costura de Ombro', lengthMm: backShoulderLen, matesWithPieceId: 'piece-front-bodice', matesWithEdgeId: 'ombro_frente', maxToleranceMm: 3 },
          { id: 'lateral_costas', name: 'Costura Lateral', lengthMm: backSideLen, matesWithPieceId: 'piece-front-bodice', matesWithEdgeId: 'lateral_frente', maxToleranceMm: 6 },
          { id: 'cava_costas', name: 'Cava Costas', lengthMm: backArmholeLen, matesWithPieceId: 'piece-sleeve', matesWithEdgeId: 'copa_costas', maxToleranceMm: 18 },
        ],
        joiningNotesPt: 'Costura central das costas acomoda o fecho invisível quando aplicável.',
        allowRotation180: allowRot180,
      })
    );

    // Sleeves (graded compatibly with total armhole circumference!)
    if (design.sleeveType !== 'sem_mangas' && design.sleeveType !== 'alcas') {
      const sleeveLen =
        design.sleeveType === 'manga_curta'
          ? Math.round(body.armLength * 0.38)
          : design.sleeveType === 'manga_tres_quartos'
          ? Math.round(body.armLength * 0.72)
          : roundMm(body.armLength);
      const bicepW = roundMm(body.upperArm + ease.sleeveEaseMm);
      const cuffW =
        design.sleeveType === 'manga_curta'
          ? roundMm(bicepW * 0.88)
          : roundMm(Math.max(body.wrist + 38, bicepW * 0.62));
      const halfBicep = roundMm(bicepW / 2);
      const halfCuff = roundMm(cuffW / 2);

      // Solve sleeve cap height analytically from the drafted front & back armholes (+12mm ease per side)
      const targetHalfCap = roundMm((frontArmholeLen + backArmholeLen) / 2 + 10);
      const solvedCapH = Math.sqrt(Math.max(3600, targetHalfCap * targetHalfCap - halfBicep * halfBicep));
      const capHeight = roundMm(Math.max(armholeDepth * 0.45, Math.min(armholeDepth * 0.78, solvedCapH * 0.92)));
      // Shift crown slightly toward back to balance asymmetric front vs back armhole lengths
      const crownOffset = roundMm(Math.max(-14, Math.min(14, (frontArmholeLen - backArmholeLen) * 0.45)));
      const crownX = roundMm(halfBicep + crownOffset);

      const sleevePoly: Point2D[] = [
        { x: 0, y: capHeight },
        { x: roundMm(crownX * 0.48), y: roundMm(capHeight * 0.36) },
        { x: crownX, y: 0 },
        { x: roundMm(crownX + (bicepW - crownX) * 0.52), y: roundMm(capHeight * 0.36) },
        { x: bicepW, y: capHeight },
        { x: roundMm(halfBicep + halfCuff), y: sleeveLen },
        { x: roundMm(halfBicep - halfCuff), y: sleeveLen },
      ];

      const capFrontLen = polylineLengthMm([sleevePoly[0], sleevePoly[1], sleevePoly[2]]);
      const capBackLen = polylineLengthMm([sleevePoly[2], sleevePoly[3], sleevePoly[4]]);
      const sleeveUnderseamA = roundMm(distanceMm(sleevePoly[0], sleevePoly[6]));
      const sleeveUnderseamB = roundMm(distanceMm(sleevePoly[4], sleevePoly[5]));

      pieces.push(
        createPiece({
          id: 'piece-sleeve',
          code: 'M-03',
          name:
            design.sleeveType === 'manga_curta'
              ? 'Manga Curta (Par)'
              : design.sleeveType === 'manga_tres_quartos'
              ? 'Manga 3/4 (Par)'
              : 'Manga Comprida (Par)',
          subGarment: isTwoPiece ? 'parte_superior' : 'unico',
          assignedMaterialId: primaryMat.id,
          quantity: 2,
          mirrorPair: true,
          cutOnFold: false,
          seamAllowanceMm,
          rawSewingPoly: normalizePolygonOrigin(sleevePoly),
          notches: [
            { id: 'n-s-ombro', position: sleevePoly[2], label: 'Pique topo ombro', edgeRef: 'copa' },
            { id: 'n-s-frente', position: sleevePoly[1], label: 'Pique frente', edgeRef: 'copa_frente' },
          ],
          seamEdges: [
            { id: 'copa_frente', name: 'Copa Frente da Manga', lengthMm: capFrontLen, matesWithPieceId: 'piece-front-bodice', matesWithEdgeId: 'cava_frente', maxToleranceMm: 22 },
            { id: 'copa_costas', name: 'Copa Costas da Manga', lengthMm: capBackLen, matesWithPieceId: 'piece-back-bodice', matesWithEdgeId: 'cava_costas', maxToleranceMm: 22 },
            { id: 'costura_manga_a', name: 'Costura Inferior Manga', lengthMm: sleeveUnderseamA, matesWithPieceId: 'piece-sleeve', matesWithEdgeId: 'costura_manga_b', maxToleranceMm: 2 },
            { id: 'costura_manga_b', name: 'Costura Inferior Manga (par)', lengthMm: sleeveUnderseamB, matesWithPieceId: 'piece-sleeve', matesWithEdgeId: 'costura_manga_a', maxToleranceMm: 2 },
          ],
          joiningNotesPt: 'Embeber suavemente o topo da copa entre os piques antes de fixar à cava.',
          allowRotation180: allowRot180,
        })
      );
    }

    // Collar or Neckline Facing
    if (design.neckline === 'gola_camisa') {
      const halfNeckTotal = roundMm(frontNeckLen + backNeckLen);
      const collarPoly: Point2D[] = [
        { x: 0, y: 10 },
        { x: halfNeckTotal, y: 0 },
        { x: roundMm(halfNeckTotal + 12), y: 68 },
        { x: 0, y: 74 },
      ];
      pieces.push(
        createPiece({
          id: 'piece-collar',
          code: 'M-04',
          name: 'Gola de Camisa (Par)',
          subGarment: isTwoPiece ? 'parte_superior' : 'unico',
          assignedMaterialId: accentMatId,
          quantity: 2,
          mirrorPair: false,
          cutOnFold: false,
          seamAllowanceMm: 10,
          rawSewingPoly: normalizePolygonOrigin(collarPoly),
          seamEdges: [
            { id: 'base_gola', name: 'Base da Gola', lengthMm: halfNeckTotal, matesWithPieceId: 'piece-front-bodice', matesWithEdgeId: 'decote_combinado', maxToleranceMm: 8 },
          ],
          joiningNotesPt: 'Entretelar uma das folhas da gola e unir ao decote alinhando o centro das costas.',
          allowRotation180: allowRot180,
        })
      );
    } else {
      const facingW = roundMm(neckW + 42);
      const facingH = roundMm(Math.min(180, neckDropFront + 45));
      const facingPoly: Point2D[] = [
        { x: 0, y: roundMm(facingH * 0.55) },
        { x: roundMm(facingW * 0.65), y: 0 },
        { x: facingW, y: 24 },
        { x: roundMm(facingW * 0.8), y: facingH },
        { x: 0, y: facingH },
      ];
      pieces.push(
        createPiece({
          id: 'piece-neck-facing',
          code: 'M-04',
          name: 'Vista de Decote (Par)',
          subGarment: isTwoPiece ? 'parte_superior' : 'unico',
          assignedMaterialId: accentMatId,
          quantity: 2,
          mirrorPair: true,
          cutOnFold: false,
          seamAllowanceMm: 10,
          rawSewingPoly: normalizePolygonOrigin(facingPoly),
          joiningNotesPt: 'Acabamento limpo do decote com pesponto de tombamento no interior.',
          allowRotation180: allowRot180,
        })
      );
    }
  }

  // --- 2. SKIRT (Standalone OR Bottom half of Two-Piece Outfit) ---
  if (isSkirtOnly || isTwoPiece) {
    const skirtLen = isTwoPiece
      ? roundMm(Math.min(620, body.height * 0.36))
      : resolveTargetLengthMm(design, body);
    const hipDepth = 195;
    const skirtWaistQ = roundMm(quarterWaist + (design.hasDarts ? 22 : 4) + (design.hasPleats ? 45 : 0));
    const skirtHemQ = roundMm(Math.max(quarterHip + flareMm, skirtWaistQ + 30));

    const skirtFrontPoly: Point2D[] = [
      { x: 0, y: 8 },
      { x: skirtWaistQ, y: 0 },
      { x: roundMm(quarterHip + 5), y: hipDepth },
      { x: skirtHemQ, y: skirtLen },
      { x: 0, y: skirtLen },
    ];

    const skirtBackPoly: Point2D[] = [
      { x: 0, y: 8 },
      { x: roundMm(skirtWaistQ - 4), y: 0 },
      { x: roundMm(quarterHip - 3), y: hipDepth },
      { x: roundMm(skirtHemQ - 4), y: skirtLen },
      { x: 0, y: skirtLen },
    ];

    const skirtFrontSideLen = polylineLengthMm([skirtFrontPoly[1], skirtFrontPoly[2], skirtFrontPoly[3]]);
    const skirtBackSideLen = polylineLengthMm([skirtBackPoly[1], skirtBackPoly[2], skirtBackPoly[3]]);
    const skirtWaistTotalHalf = roundMm(
      distanceMm(skirtFrontPoly[0], skirtFrontPoly[1]) +
        distanceMm(skirtBackPoly[0], skirtBackPoly[1]) -
        (design.hasDarts ? 42 : 0) -
        (design.hasPleats ? 90 : 0)
    );

    pieces.push(
      createPiece({
        id: 'piece-skirt-front',
        code: isTwoPiece ? 'M-05' : 'M-01',
        name: 'Frente da Saia (Par)',
        subGarment: isTwoPiece ? 'parte_inferior' : 'unico',
        assignedMaterialId: primaryMat.id,
        quantity: 2,
        mirrorPair: true,
        cutOnFold: false,
        seamAllowanceMm,
        rawSewingPoly: normalizePolygonOrigin(skirtFrontPoly),
        darts: design.hasDarts
          ? [
              {
                id: 'dart-sf',
                apex: { x: roundMm(skirtWaistQ * 0.42), y: 110 },
                legA: { x: roundMm(skirtWaistQ * 0.42 - 11), y: 4 },
                legB: { x: roundMm(skirtWaistQ * 0.42 + 11), y: 4 },
                intakeMm: 22,
              },
            ]
          : [],
        seamEdges: [
          { id: 'saia_lat_f', name: 'Lateral Saia', lengthMm: skirtFrontSideLen, matesWithPieceId: 'piece-skirt-back', matesWithEdgeId: 'saia_lat_c', maxToleranceMm: 4 },
        ],
        joiningNotesPt: 'Costurar centro frente e unir laterais à saia costas.',
        allowRotation180: allowRot180,
      })
    );

    pieces.push(
      createPiece({
        id: 'piece-skirt-back',
        code: isTwoPiece ? 'M-06' : 'M-02',
        name: 'Costas da Saia (Par)',
        subGarment: isTwoPiece ? 'parte_inferior' : 'unico',
        assignedMaterialId: primaryMat.id,
        quantity: 2,
        mirrorPair: true,
        cutOnFold: false,
        seamAllowanceMm,
        rawSewingPoly: normalizePolygonOrigin(skirtBackPoly),
        seamEdges: [
          { id: 'saia_lat_c', name: 'Lateral Saia', lengthMm: skirtBackSideLen, matesWithPieceId: 'piece-skirt-front', matesWithEdgeId: 'saia_lat_f', maxToleranceMm: 4 },
        ],
        joiningNotesPt: 'Deixar abertura de 18 cm no centro costas para fecho invisível.',
        allowRotation180: allowRot180,
      })
    );

    // Waistband (split in 2 halves oriented vertically along lengthwise warp grain to prevent stretch & fit narrow panels)
    const wbHalfLen = roundMm(Math.max(skirtWaistTotalHalf, (body.waist + ease.waistEaseMm) / 2));
    const wbPoly: Point2D[] = [
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 80, y: wbHalfLen },
      { x: 0, y: wbHalfLen },
    ];
    pieces.push(
      createPiece({
        id: 'piece-waistband',
        code: isTwoPiece ? 'M-07' : 'M-03',
        name: 'Cós Anatómico (2 Metades)',
        subGarment: isTwoPiece ? 'parte_inferior' : 'unico',
        assignedMaterialId: accentMatId,
        quantity: 2,
        mirrorPair: false,
        cutOnFold: false,
        seamAllowanceMm: 12,
        rawSewingPoly: wbPoly,
        seamEdges: [
          { id: 'cos_cintura', name: 'Encaixe do Cós na Cintura', lengthMm: wbHalfLen, matesWithPieceId: 'piece-skirt-front', matesWithEdgeId: 'cintura_combinada', maxToleranceMm: 10 },
        ],
        joiningNotesPt: 'Unir as duas metades do cós nas laterais, aplicar entretela e fixar à cintura da saia.',
        allowRotation180: allowRot180,
      })
    );
  }

  // --- 3. TROUSERS / SHORTS ---
  if (isTrousers) {
    const outseam = resolveTargetLengthMm(design, body);
    const rise = roundMm(body.rise + 15);
    const thighHalf = roundMm((body.thigh + ease.hipEaseMm * 0.7) / 2);
    const hemHalf =
      design.silhouette === 'ampla'
        ? roundMm(thighHalf * 0.92)
        : design.silhouette === 'ajustada'
        ? roundMm(Math.max(body.ankle * 0.65, 165))
        : roundMm(thighHalf * 0.72);

    const frontLegPoly: Point2D[] = [
      { x: 25, y: 0 },
      { x: roundMm(quarterWaist + 25), y: 0 },
      { x: roundMm(thighHalf + 10), y: rise },
      { x: roundMm(hemHalf + 20), y: outseam },
      { x: 20, y: outseam },
      { x: 0, y: rise },
    ];
    const backLegPoly: Point2D[] = [
      { x: 35, y: 0 },
      { x: roundMm(quarterWaist + 45), y: 0 },
      { x: roundMm(thighHalf + 35), y: roundMm(rise + 10) },
      { x: roundMm(hemHalf + 35), y: outseam },
      { x: 15, y: outseam },
      { x: 0, y: roundMm(rise + 10) },
    ];

    const frontOutseam = polylineLengthMm([frontLegPoly[1], frontLegPoly[2], frontLegPoly[3]]);
    const backOutseam = polylineLengthMm([backLegPoly[1], backLegPoly[2], backLegPoly[3]]);
    const frontInseam = roundMm(distanceMm(frontLegPoly[5], frontLegPoly[4]));
    const backInseam = roundMm(distanceMm(backLegPoly[5], backLegPoly[4]));

    pieces.push(
      createPiece({
        id: 'piece-trouser-front',
        code: 'M-01',
        name: 'Perna Frente (Par)',
        assignedMaterialId: primaryMat.id,
        quantity: 2,
        mirrorPair: true,
        cutOnFold: false,
        seamAllowanceMm,
        rawSewingPoly: normalizePolygonOrigin(frontLegPoly),
        seamEdges: [
          { id: 'lat_ext_f', name: 'Costura Lateral Exterior', lengthMm: frontOutseam, matesWithPieceId: 'piece-trouser-back', matesWithEdgeId: 'lat_ext_c', maxToleranceMm: 10 },
          { id: 'entreperna_f', name: 'Entreperna', lengthMm: frontInseam, matesWithPieceId: 'piece-trouser-back', matesWithEdgeId: 'entreperna_c', maxToleranceMm: 12 },
        ],
        joiningNotesPt: 'Costurar entreperna e lateral exterior com a perna costas correspondente.',
        allowRotation180: allowRot180,
      })
    );
    pieces.push(
      createPiece({
        id: 'piece-trouser-back',
        code: 'M-02',
        name: 'Perna Costas (Par)',
        assignedMaterialId: primaryMat.id,
        quantity: 2,
        mirrorPair: true,
        cutOnFold: false,
        seamAllowanceMm,
        rawSewingPoly: normalizePolygonOrigin(backLegPoly),
        seamEdges: [
          { id: 'lat_ext_c', name: 'Costura Lateral Exterior', lengthMm: backOutseam, matesWithPieceId: 'piece-trouser-front', matesWithEdgeId: 'lat_ext_f', maxToleranceMm: 10 },
          { id: 'entreperna_c', name: 'Entreperna', lengthMm: backInseam, matesWithPieceId: 'piece-trouser-front', matesWithEdgeId: 'entreperna_f', maxToleranceMm: 12 },
        ],
        joiningNotesPt: 'Unir gancho traseiro com costura reforçada dupla.',
        allowRotation180: allowRot180,
      })
    );

    const wbHalfLen = roundMm((body.waist + ease.waistEaseMm) / 2);
    pieces.push(
      createPiece({
        id: 'piece-trouser-wb',
        code: 'M-03',
        name: 'Cós de Calças (2 Metades)',
        assignedMaterialId: primaryMat.id,
        quantity: 2,
        mirrorPair: false,
        cutOnFold: false,
        seamAllowanceMm: 12,
        rawSewingPoly: [
          { x: 0, y: 0 },
          { x: 82, y: 0 },
          { x: 82, y: wbHalfLen },
          { x: 0, y: wbHalfLen },
        ],
        joiningNotesPt: 'Entretelar o cós e montar com braguilha ou fecho lateral.',
        allowRotation180: allowRot180,
      })
    );
  }

  // --- 4. OPTIONAL POCKETS (Prefer lining or pocket material if available!) ---
  if (design.hasPockets) {
    const pocketMatId = liningMat ? liningMat.id : primaryMat.id;
    const pocketPoly: Point2D[] = [
      { x: 0, y: 0 },
      { x: 145, y: 0 },
      { x: 155, y: 175 },
      { x: 75, y: 205 },
      { x: 0, y: 165 },
    ];
    pieces.push(
      createPiece({
        id: 'piece-pocket-bag',
        code: `M-0${pieces.length + 1}`,
        name: 'Saco de Bolso Lateral (4 Peças)',
        subGarment: isTwoPiece ? 'parte_inferior' : 'unico',
        assignedMaterialId: pocketMatId,
        quantity: 4,
        mirrorPair: true,
        cutOnFold: false,
        seamAllowanceMm: 10,
        rawSewingPoly: pocketPoly,
        joiningNotesPt: 'Embutir os sacos de bolso nas costuras laterais entre os piques de cintura e anca.',
        allowRotation180: true,
      })
    );
  }

  if (!seamAllowanceOverrides || Object.keys(seamAllowanceOverrides).length === 0) {
    return pieces;
  }

  return pieces.map((piece) => {
    const overrideSa = saFor(piece.id, piece.seamAllowanceMm);
    if (overrideSa === piece.seamAllowanceMm) return piece;
    return createPiece({
      id: piece.id,
      code: piece.code,
      name: piece.name,
      subGarment: piece.subGarment,
      assignedMaterialId: piece.assignedMaterialId,
      quantity: piece.quantity,
      mirrorPair: piece.mirrorPair,
      cutOnFold: piece.cutOnFold,
      seamAllowanceMm: overrideSa,
      rawSewingPoly: normalizePolygonOrigin(piece.sewingPolygonMm),
      notches: piece.notches,
      darts: piece.darts,
      seamEdges: piece.seamEdges,
      joiningNotesPt: piece.joiningNotesPt,
      allowRotation180: piece.allowRotation180,
    });
  });
}

/**
 * Validates sewing line compatibility across every mated seam edge (Tests 12 & 13).
 */
export function validatePatternSeams(patterns: PatternPiece[]): {
  checks: SeamValidationCheck[];
  allPassed: boolean;
} {
  const pieceMap = new Map(patterns.map((p) => [p.id, p]));
  const seenPairs = new Set<string>();
  const checks: SeamValidationCheck[] = [];

  for (const pieceA of patterns) {
    for (const edgeA of pieceA.seamEdges) {
      const pieceB = pieceMap.get(edgeA.matesWithPieceId);
      if (!pieceB) continue;
      const edgeB = pieceB.seamEdges.find((e) => e.id === edgeA.matesWithEdgeId);
      if (!edgeB) continue;

      const pairKey = [
        `${pieceA.id}:${edgeA.id}`,
        `${pieceB.id}:${edgeB.id}`,
      ]
        .sort()
        .join('|');
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const diff = roundMm(Math.abs(edgeA.lengthMm - edgeB.lengthMm));
      const tol = Math.max(edgeA.maxToleranceMm, edgeB.maxToleranceMm);
      const passed = diff <= tol;

      checks.push({
        id: pairKey,
        label: edgeA.name,
        pieceAName: pieceA.name,
        pieceBName: pieceB.name,
        lengthAMm: edgeA.lengthMm,
        lengthBMm: edgeB.lengthMm,
        differenceMm: diff,
        toleranceMm: tol,
        passed,
        notePt: passed
          ? `Compatível (diferença ${diff} mm ≤ tolerância ${tol} mm).`
          : `Desajuste geométrico (${diff} mm > tolerância ${tol} mm) — requer correção de molde.`,
      });
    }
  }

  // Also explicitly validate Sleeve Cap vs Combined Armhole when sleeves exist
  const front = pieceMap.get('piece-front-bodice');
  const back = pieceMap.get('piece-back-bodice');
  const sleeve = pieceMap.get('piece-sleeve');
  if (front && back && sleeve) {
    const fCava = front.seamEdges.find((e) => e.id === 'cava_frente')?.lengthMm || 0;
    const bCava = back.seamEdges.find((e) => e.id === 'cava_costas')?.lengthMm || 0;
    const capF = sleeve.seamEdges.find((e) => e.id === 'copa_frente')?.lengthMm || 0;
    const capB = sleeve.seamEdges.find((e) => e.id === 'copa_costas')?.lengthMm || 0;
    const totalArmhole = roundMm(fCava + bCava);
    const totalCap = roundMm(capF + capB);
    const diff = roundMm(Math.abs(totalCap - totalArmhole));
    const passed = diff <= 42; // Standard tailoring sleeve cap ease window
    checks.push({
      id: 'sleeve-cap-vs-armhole',
      label: 'Copa da Manga vs Perímetro Total da Cava',
      pieceAName: sleeve.name,
      pieceBName: 'Cava Frente + Costas',
      lengthAMm: totalCap,
      lengthBMm: totalArmhole,
      differenceMm: diff,
      toleranceMm: 42,
      passed,
      notePt: passed
        ? `Embebimento de copa validado (${diff} mm dentro da margem técnica).`
        : `Diferença excessiva entre copa e cava (${diff} mm).`,
    });
  }

  return {
    checks,
    allPassed: checks.every((c) => c.passed),
  };
}
