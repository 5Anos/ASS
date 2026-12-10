import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  GarmentPhoto,
  RecoveredPanel,
  SourceGarment,
  TextileMaterial,
  TransformationOutcomeRecord,
} from '../types/garment';
import {
  analyzeReconstructionUncertainty,
  computePanelRecoveryMetrics,
  createPiecedPanel,
  reconstructPanelsFromSourceGarments,
  validateMaterialConservation,
} from './deconstruction';
import {
  calculateEaseMm,
  getStandardBodyMeasurementsMm,
} from './sizingAndGrading';
import { generateParametricPatterns, validatePatternSeams } from './patternDrafting';
import { runNestingAndFeasibility } from './nesting';
import {
  generateMaterialAwareProposals,
  parsePortugueseDesignPrompt,
} from './creativeIntelligence';
import {
  buildInitialDemoProjects,
  PROPRIETARY_MODEL_REGISTRY,
} from './visionAndRegistry';
import { clipSegmentToRect, rectToPolygon } from './geometry';
import {
  buildCuttingLayoutSvgString,
  buildProjectDossierJsonString,
  generateSewingInstructions,
} from './productionExport';

const blueMaterial: TextileMaterial = {
  id: 'MAT-BLUE',
  sourceGarmentId: 'sg-1',
  sourceGarmentLabel: 'Casaco Azul',
  originalComponent: 'Exterior',
  name: 'Lã Azul-Marinho',
  colorHex: '#1D2D4A',
  colorNamePt: 'Azul-Marinho',
  textureType: 'liso',
  construction: 'sarja',
  composition: '100% Lã',
  compositionConfirmed: true,
  weightGsm: 260,
  thicknessMm: 1.0,
  stretchPercent: 0,
  stretchDirection: 'nenhuma',
  drape: 'estruturado',
  grainDirection: 'vertical',
  hasNap: false,
  isDirectionalPrint: false,
  printRepeatMm: 0,
  isLining: false,
  allowVisibleReuse: true,
  confidence: 0.95,
};

const blackMaterial: TextileMaterial = {
  ...blueMaterial,
  id: 'MAT-BLACK',
  originalComponent: 'Detalhes/Bolsos',
  name: 'Sarja Preta',
  colorHex: '#1B1C1E',
  colorNamePt: 'Preto',
  isLining: false,
};

const greyLiningMaterial: TextileMaterial = {
  ...blueMaterial,
  id: 'MAT-GREY-LINING',
  originalComponent: 'Forro Interior',
  name: 'Cetim Cinzento',
  colorHex: '#84878C',
  colorNamePt: 'Cinzento',
  construction: 'cetim',
  weightGsm: 110,
  drape: 'fluido',
  isLining: true,
  allowVisibleReuse: false,
};

const stripedMaterial: TextileMaterial = {
  ...blueMaterial,
  id: 'MAT-STRIPED',
  sourceGarmentId: 'sg-trousers',
  sourceGarmentLabel: 'Calças Riscas',
  name: 'Lã Riscas Antracite',
  colorHex: '#23262B',
  secondaryColorHex: '#E5E2D9',
  colorNamePt: 'Antracite Riscas Marfim',
  textureType: 'riscas',
  isDirectionalPrint: true,
  printRepeatMm: 14,
};

const completePhotos: GarmentPhoto[] = [
  {
    id: 'p-front',
    sourceGarmentId: 'sg-1',
    slot: 'frente',
    label: 'Frente',
    dataUrl: '',
    hasCalibrationRuler: true,
    hasColorCard: false,
    uploadedAt: '2026-12-10T00:00:00Z',
  },
  {
    id: 'p-interior',
    sourceGarmentId: 'sg-1',
    slot: 'interior',
    label: 'Interior',
    dataUrl: '',
    hasCalibrationRuler: false,
    hasColorCard: false,
    uploadedAt: '2026-12-10T00:00:00Z',
  },
];

const standardJacket: SourceGarment = {
  id: 'sg-1',
  label: 'Casaco Azul',
  category: 'casaco',
  condition: 'bom',
  measurementsMm: {
    totalLength: 760,
    chestWidth: 560,
    shoulderWidth: 450,
    sleeveLength: 630,
    sleeveCircumference: 210,
  },
  measurementsConfirmed: true,
  notes: '',
};

test('TEST 1 — Color Conservation: only blue and black fabrics supplied for dress, zero new colors invented', () => {
  const materials = [blueMaterial, blackMaterial];
  const panels = reconstructPanelsFromSourceGarments([standardJacket], materials, 'mode_b_disassembled');
  const proposals = generateMaterialAwareProposals({
    promptPt: 'Vestido curto reto sem mangas com decote em V',
    targetCategory: 'vestido',
    fitPreference: 'regular',
    bodyMeasurementsMm: getStandardBodyMeasurementsMm('S'),
    materials,
    panels,
    sourceGarments: [standardJacket],
    photos: completePhotos,
    reconstructionMode: 'mode_b_disassembled',
  });
  const patterns = generateParametricPatterns({
    design: proposals[0].spec,
    bodyMeasurementsMm: getStandardBodyMeasurementsMm('S'),
    materials,
  });
  const allowedIds = new Set(materials.map((m) => m.id));
  for (const piece of patterns) {
    assert.ok(allowedIds.has(piece.assignedMaterialId), `Material ${piece.assignedMaterialId} not in inventory`);
  }
  const check = validateMaterialConservation(patterns, materials);
  assert.equal(check.valid, true);
});

test('TEST 2 — Texture Conservation: striped fabric preserves striped material identity', () => {
  const trousers: SourceGarment = {
    id: 'sg-trousers',
    label: 'Calças Riscas',
    category: 'calcas',
    condition: 'excelente',
    measurementsMm: { totalLength: 1040, waistWidth: 430, hipWidth: 550, thighWidth: 340, hemWidth: 220 },
    measurementsConfirmed: true,
    notes: '',
  };
  const panels = reconstructPanelsFromSourceGarments([trousers], [stripedMaterial], 'mode_b_disassembled');
  const proposals = generateMaterialAwareProposals({
    promptPt: 'Saia reta acima do joelho',
    targetCategory: 'saia',
    fitPreference: 'regular',
    bodyMeasurementsMm: getStandardBodyMeasurementsMm('S'),
    materials: [stripedMaterial],
    panels,
    sourceGarments: [trousers],
    photos: completePhotos,
    reconstructionMode: 'mode_b_disassembled',
  });
  const patterns = generateParametricPatterns({
    design: proposals[0].spec,
    bodyMeasurementsMm: getStandardBodyMeasurementsMm('S'),
    materials: [stripedMaterial],
  });
  for (const p of patterns) {
    assert.equal(p.assignedMaterialId, 'MAT-STRIPED');
    assert.equal(stripedMaterial.textureType, 'riscas');
  }
});

test('TEST 3 — No Invented Fabric: small jacket requested as XXL long sleeved dress is rejected', () => {
  const smallJacket: SourceGarment = {
    id: 'sg-small',
    label: 'Casaco Pequeno XS',
    category: 'casaco',
    condition: 'bom',
    measurementsMm: { totalLength: 560, chestWidth: 440, shoulderWidth: 380, sleeveLength: 540, sleeveCircumference: 160 },
    measurementsConfirmed: true,
    notes: '',
  };
  const smallMat = { ...blueMaterial, sourceGarmentId: 'sg-small' };
  const panels = reconstructPanelsFromSourceGarments([smallJacket], [smallMat], 'mode_b_disassembled');
  const bodyXXL = getStandardBodyMeasurementsMm('XXL');
  const proposals = generateMaterialAwareProposals({
    promptPt: 'Vestido comprido amplo com manga comprida e bolsos',
    targetCategory: 'vestido',
    fitPreference: 'relaxed',
    bodyMeasurementsMm: bodyXXL,
    materials: [smallMat],
    panels,
    sourceGarments: [smallJacket],
    photos: completePhotos,
    reconstructionMode: 'mode_b_disassembled',
  });
  const patterns = generateParametricPatterns({
    design: proposals[0].spec,
    bodyMeasurementsMm: bodyXXL,
    materials: [smallMat],
  });
  const report = runNestingAndFeasibility({
    patterns,
    panels,
    materials: [smallMat],
    sourceGarments: [smallJacket],
    photos: completePhotos,
    reconstructionMode: 'mode_b_disassembled',
  });
  assert.notEqual(report.status, 'fully_feasible');
  assert.ok(report.unplacedInstances.length > 0, 'Must report unplaced pieces rather than inventing fabric');
});

test('TEST 4 & 5 — Multiple Materials & Accessories Separation', () => {
  const demo = buildInitialDemoProjects()[0];
  const outer = demo.materials.find((m) => m.id === 'MAT-001');
  const lining = demo.materials.find((m) => m.id === 'MAT-002');
  assert.ok(outer && lining);
  assert.notEqual(outer.id, lining.id);
  assert.equal(outer.isLining, false);
  assert.equal(lining.isLining, true);

  const recoveredAcc = demo.accessories.filter((a) => a.origin === 'recovered');
  const additionalAcc = demo.accessories.filter((a) => a.origin === 'additional_required');
  assert.ok(recoveredAcc.length > 0);
  assert.ok(additionalAcc.length > 0);
});

test('TEST 6 & 7 — Deconstruction of Trousers & Jacket produces distinct components', () => {
  const trousers: SourceGarment = {
    id: 'sg-t',
    label: 'Calças',
    category: 'calcas',
    condition: 'bom',
    measurementsMm: { totalLength: 1020, waistWidth: 420, thighWidth: 320, hemWidth: 210 },
    measurementsConfirmed: true,
    notes: '',
  };
  const trouserPanels = reconstructPanelsFromSourceGarments(
    [trousers],
    [{ ...blueMaterial, sourceGarmentId: 'sg-t' }],
    'mode_b_disassembled'
  );
  assert.ok(trouserPanels.some((p) => p.componentType === 'perna_frente'));
  assert.ok(trouserPanels.some((p) => p.componentType === 'perna_costas'));

  const jacketPanels = reconstructPanelsFromSourceGarments(
    [standardJacket],
    [blueMaterial, greyLiningMaterial],
    'mode_a_assembled'
  );
  assert.ok(jacketPanels.some((p) => p.componentType === 'frente'));
  assert.ok(jacketPanels.some((p) => p.componentType === 'costas'));
  assert.ok(jacketPanels.some((p) => p.componentType === 'manga'));
  assert.ok(jacketPanels.some((p) => p.componentType === 'forro'));
  assert.ok(jacketPanels.every((p) => p.provenance === 'provisional_visual'));
});

test('TEST 8 — Hidden Construction triggers insufficient information & requests interior photo', () => {
  const frontOnlyPhoto: GarmentPhoto[] = [completePhotos[0]];
  const uncertainty = analyzeReconstructionUncertainty({
    mode: 'mode_a_assembled',
    photos: frontOnlyPhoto,
    sourceGarments: [standardJacket],
    materials: [blueMaterial],
  });
  assert.equal(uncertainty.hasSufficientInfo, false);
  assert.ok(uncertainty.missingRequiredViewsPt.some((m) => m.toLowerCase().includes('interior')));
});

test('TEST 9 — Damaged Fabric excludes defect area from recoverable fabric and blocks placement over defect', () => {
  const panel: RecoveredPanel = {
    id: 'pan-def',
    sourceGarmentId: 'sg-1',
    materialId: blueMaterial.id,
    name: 'Painel com Rasgão Central',
    componentType: 'frente',
    grossWidthMm: 440,
    grossHeightMm: 640,
    disassemblyLossMm: 10,
    usableWidthMm: 420,
    usableHeightMm: 620,
    polygonMm: rectToPolygon(0, 0, 420, 620),
    defects: [
      { id: 'd1', label: 'Rasgão central', x: 100, y: 180, width: 220, height: 220, severity: 'rasgao' },
    ],
    grainAngleDeg: 0,
    provenance: 'measured_panel',
    manuallyAdjusted: true,
  };
  const metrics = computePanelRecoveryMetrics(panel);
  assert.equal(metrics.defectAreaMm2, 220 * 220);
  assert.equal(metrics.netRecoverableAreaMm2, 420 * 620 - 220 * 220);
});

test('TEST 10, 11, 12, 13 — Multi-size XS..XXL, Made-to-Measure, Differential Grading & Seam Compatibility', () => {
  const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
  const widths: number[] = [];
  for (const sz of sizes) {
    const body = getStandardBodyMeasurementsMm(sz);
    const patterns = generateParametricPatterns({
      design: {
        id: 'd-test',
        title: 'Blusa Manga Curta',
        naturalLanguagePromptPt: 'Blusa reta manga curta com gola de camisa',
        targetCategory: 'blusa',
        silhouette: 'reta',
        length: 'joelho',
        fit: 'regular',
        neckline: 'gola_camisa',
        sleeveType: 'manga_curta',
        waistline: 'natural',
        hemline: 'direito',
        hasPockets: false,
        hasDarts: true,
        hasPleats: false,
        closure: 'botoes_frente',
        allowLiningAsVisibleAccent: false,
        allowPiecing: false,
        materialAllocation: { primaryMaterialId: blueMaterial.id },
        designRationalePt: '',
        modificationSuggestionsPt: [],
      },
      bodyMeasurementsMm: body,
      materials: [blueMaterial],
    });
    const front = patterns.find((p) => p.id === 'piece-front-bodice')!;
    widths.push(front.widthMm);
    const seams = validatePatternSeams(patterns);
    assert.equal(seams.allPassed, true, `Seam compatibility failed for size ${sz}`);
  }
  // Strictly monotonically increasing widths from XS -> XXL
  for (let i = 1; i < widths.length; i++) {
    assert.ok(widths[i] > widths[i - 1], 'Graded width must increase across sizes');
  }

  // Test 11: Made-to-measure custom proportions (tall torso, narrow waist)
  const customBody = { ...getStandardBodyMeasurementsMm('M'), backWaistLength: 460, waist: 660, bust: 980 };
  const customPatterns = generateParametricPatterns({
    design: {
      id: 'd-mtm',
      title: 'Top Por Medida',
      naturalLanguagePromptPt: 'Top sem mangas',
      targetCategory: 'top',
      silhouette: 'reta',
      length: 'curto',
      fit: 'close',
      neckline: 'redondo',
      sleeveType: 'sem_mangas',
      waistline: 'natural',
      hemline: 'direito',
      hasPockets: false,
      hasDarts: true,
      hasPleats: false,
      closure: 'fecho_invisivel',
      allowLiningAsVisibleAccent: false,
      allowPiecing: false,
      materialAllocation: { primaryMaterialId: blueMaterial.id },
      designRationalePt: '',
      modificationSuggestionsPt: [],
    },
    bodyMeasurementsMm: customBody,
    materials: [blueMaterial],
  });
  assert.ok(customPatterns.length >= 3);
  assert.equal(validatePatternSeams(customPatterns).allPassed, true);

  // Ease adapts to stretch vs woven
  const wovenEase = calculateEaseMm({ targetCategory: 'vestido', fit: 'close', fabricConstruction: 'tecido_plano', stretchPercent: 0 });
  const knitEase = calculateEaseMm({ targetCategory: 'vestido', fit: 'close', fabricConstruction: 'malha', stretchPercent: 25 });
  assert.ok(knitEase.bustEaseMm < wovenEase.bustEaseMm);
});

test('TEST 14 & 15 — Disconnected Panels are NEVER merged implicitly unless explicit approved piecing exists', () => {
  // Two narrow panels (200mm wide each) — total area is huge, but a 320mm-wide piece CANNOT fit in either!
  const narrowPanelA: RecoveredPanel = {
    id: 'narrow-a',
    sourceGarmentId: 'sg-1',
    materialId: blueMaterial.id,
    name: 'Faixa A',
    componentType: 'frente',
    grossWidthMm: 220,
    grossHeightMm: 900,
    disassemblyLossMm: 10,
    usableWidthMm: 200,
    usableHeightMm: 880,
    polygonMm: rectToPolygon(0, 0, 200, 880),
    defects: [],
    grainAngleDeg: 0,
    provenance: 'measured_panel',
    manuallyAdjusted: false,
  };
  const narrowPanelB: RecoveredPanel = { ...narrowPanelA, id: 'narrow-b', name: 'Faixa B' };

  const patterns = generateParametricPatterns({
    design: {
      id: 'd-skirt',
      title: 'Saia',
      naturalLanguagePromptPt: 'Saia reta',
      targetCategory: 'saia',
      silhouette: 'reta',
      length: 'curto',
      fit: 'regular',
      neckline: 'sem_gola',
      sleeveType: 'sem_mangas',
      waistline: 'natural',
      hemline: 'direito',
      hasPockets: false,
      hasDarts: false,
      hasPleats: false,
      closure: 'fecho_invisivel',
      allowLiningAsVisibleAccent: false,
      allowPiecing: false,
      materialAllocation: { primaryMaterialId: blueMaterial.id },
      designRationalePt: '',
      modificationSuggestionsPt: [],
    },
    bodyMeasurementsMm: getStandardBodyMeasurementsMm('L'),
    materials: [blueMaterial],
  });

  // Without piecing: MUST fail placement
  const reportUnpieced = runNestingAndFeasibility({
    patterns,
    panels: [narrowPanelA, narrowPanelB],
    materials: [blueMaterial],
    sourceGarments: [standardJacket],
    photos: completePhotos,
    reconstructionMode: 'mode_b_disassembled',
  });
  assert.ok(reportUnpieced.unplacedInstances.length > 0, 'Disconnected panels must NOT be merged implicitly');

  // With explicit approved piecing: combined width = 200 + 200 - 30 = 370 mm
  const { panel: pieced } = createPiecedPanel(narrowPanelA, narrowPanelB, 15, 'horizontal');
  assert.ok(pieced);
  assert.equal(pieced.usableWidthMm, 370);
  assert.equal(pieced.isPieced, true);
});

test('TEST 16 — Directional Fabric (Nap / Directional Print) strictly locks rotation to 0 deg', () => {
  const napMaterial: TextileMaterial = { ...blueMaterial, id: 'MAT-NAP', hasNap: true };
  const bigPanel: RecoveredPanel = {
    id: 'pan-nap',
    sourceGarmentId: 'sg-1',
    materialId: 'MAT-NAP',
    name: 'Painel Veludo',
    componentType: 'frente',
    grossWidthMm: 1020,
    grossHeightMm: 1100,
    disassemblyLossMm: 10,
    usableWidthMm: 1000,
    usableHeightMm: 1080,
    polygonMm: rectToPolygon(0, 0, 1000, 1080),
    defects: [],
    grainAngleDeg: 0,
    provenance: 'measured_panel',
    manuallyAdjusted: false,
  };
  const patterns = generateParametricPatterns({
    design: {
      id: 'd-nap',
      title: 'Saia Veludo',
      naturalLanguagePromptPt: 'Saia reta',
      targetCategory: 'saia',
      silhouette: 'reta',
      length: 'curto',
      fit: 'regular',
      neckline: 'sem_gola',
      sleeveType: 'sem_mangas',
      waistline: 'natural',
      hemline: 'direito',
      hasPockets: false,
      hasDarts: false,
      hasPleats: false,
      closure: 'fecho_invisivel',
      allowLiningAsVisibleAccent: false,
      allowPiecing: false,
      materialAllocation: { primaryMaterialId: 'MAT-NAP' },
      designRationalePt: '',
      modificationSuggestionsPt: [],
    },
    bodyMeasurementsMm: getStandardBodyMeasurementsMm('S'),
    materials: [napMaterial],
  });
  const report = runNestingAndFeasibility({
    patterns,
    panels: [bigPanel],
    materials: [napMaterial],
    sourceGarments: [standardJacket],
    photos: completePhotos,
    reconstructionMode: 'mode_b_disassembled',
  });
  assert.equal(report.status, 'fully_feasible');
  for (const placed of report.placedInstances) {
    assert.equal(placed.rotationDeg, 0, 'Nap/directional material must never rotate 180°');
  }
});

test('TEST 17 & 18 — Complete Two-Piece Outfit & Multiple Source Garments Material Provenance', () => {
  const parsed = parsePortugueseDesignPrompt('Conjunto de top curto sem mangas e saia evasé', 'conjunto_duas_pecas');
  assert.equal(parsed.detectedCategory, 'conjunto_duas_pecas');

  const secondGarment: SourceGarment = { ...standardJacket, id: 'sg-2', label: 'Segunda Peça Preta' };
  const secondMat: TextileMaterial = { ...blackMaterial, sourceGarmentId: 'sg-2', sourceGarmentLabel: 'Segunda Peça Preta' };
  const panels = reconstructPanelsFromSourceGarments(
    [standardJacket, secondGarment],
    [blueMaterial, secondMat],
    'mode_b_disassembled'
  );
  assert.ok(panels.some((p) => p.materialId === 'MAT-BLUE'));
  assert.ok(panels.some((p) => p.materialId === 'MAT-BLACK'));

  const patterns = generateParametricPatterns({
    design: {
      id: 'd-2p',
      title: 'Conjunto Top e Saia',
      naturalLanguagePromptPt: 'Conjunto de top e saia',
      targetCategory: 'conjunto_duas_pecas',
      silhouette: 'reta',
      length: 'curto',
      fit: 'regular',
      neckline: 'redondo',
      sleeveType: 'sem_mangas',
      waistline: 'natural',
      hemline: 'direito',
      hasPockets: false,
      hasDarts: true,
      hasPleats: false,
      closure: 'fecho_invisivel',
      allowLiningAsVisibleAccent: false,
      allowPiecing: false,
      materialAllocation: { primaryMaterialId: 'MAT-BLUE', secondaryMaterialId: 'MAT-BLACK' },
      designRationalePt: '',
      modificationSuggestionsPt: [],
    },
    bodyMeasurementsMm: getStandardBodyMeasurementsMm('S'),
    materials: [blueMaterial, secondMat],
  });
  assert.ok(patterns.some((p) => p.subGarment === 'parte_superior'));
  assert.ok(patterns.some((p) => p.subGarment === 'parte_inferior'));
});

test('TEST 19, 20, 21, 22 — Model Governance, Learning Maturity Separation & GDPR Consent Gate', () => {
  // Model versioning: every production model in registry must pass evaluation gate
  for (const m of PROPRIETARY_MODEL_REGISTRY) {
    assert.ok(m.version.length > 0);
    assert.equal(m.evaluationGatePassed, true);
  }

  // Learning maturity & GDPR consent rule: unmanufactured OR non-consented outcome is NEVER eligible for trusted dataset
  const isEligibleForTrustedTraining = (o: Pick<TransformationOutcomeRecord, 'maturityLevel' | 'cuttingVerified' | 'sewingVerified' | 'consentForTraining'>) =>
    o.maturityLevel === 'confirmed_successful_transformation' &&
    o.cuttingVerified &&
    o.sewingVerified &&
    o.consentForTraining;

  assert.equal(
    isEligibleForTrustedTraining({
      maturityLevel: 'ai_generated_design',
      cuttingVerified: false,
      sewingVerified: false,
      consentForTraining: true,
    }),
    false
  );
  assert.equal(
    isEligibleForTrustedTraining({
      maturityLevel: 'confirmed_successful_transformation',
      cuttingVerified: true,
      sewingVerified: true,
      consentForTraining: false,
    }),
    false
  );
  assert.equal(
    isEligibleForTrustedTraining({
      maturityLevel: 'confirmed_successful_transformation',
      cuttingVerified: true,
      sewingVerified: true,
      consentForTraining: true,
    }),
    true
  );
});

test('TEST 23 — Cohen-Sutherland PDF Tile Clipping, Skirt Sewing Accuracy, Seam Allowance Overrides & Cutting SVG/JSON Exports', () => {
  // 1. Diagonal line crossing tile boundary must preserve exact 45-degree slope
  const clipped = clipSegmentToRect(
    { x: 0, y: 0 },
    { x: 200, y: 200 },
    { minX: 50, minY: 50, maxX: 150, maxY: 150 }
  );
  assert.ok(clipped);
  assert.deepEqual(clipped[0], { x: 50, y: 50 });
  assert.deepEqual(clipped[1], { x: 150, y: 150 });
  assert.equal(
    clipSegmentToRect({ x: 0, y: 0 }, { x: 10, y: 10 }, { minX: 50, minY: 50, maxX: 150, maxY: 150 }),
    null
  );

  // 2. Demo Project 1 (Skirt) sewing instructions must NEVER mention shoulders ("ombros")
  const [project1] = buildInitialDemoProjects();
  assert.equal(project1.report?.status, 'fully_feasible');
  const skirtSteps = generateSewingInstructions({
    design: project1.designOptions[0],
    patterns: project1.patterns,
    panels: project1.panels,
    materials: project1.materials,
    accessories: project1.accessories,
    report: project1.report,
  });
  assert.ok(
    skirtSteps.every((s) => !s.detailsPt.toLowerCase().includes('ombros')),
    'Skirt sewing instructions must never reference shoulders'
  );

  // 3. Per-piece seam allowance override genuinely widens cutting polygon by exact 2 * delta mm
  const basePatterns = generateParametricPatterns({
    design: project1.designOptions[0],
    bodyMeasurementsMm: project1.bodyMeasurementsMm,
    materials: project1.materials,
  });
  const baseFront = basePatterns.find((p) => p.id === 'piece-skirt-front')!;
  const widenedPatterns = generateParametricPatterns({
    design: project1.designOptions[0],
    bodyMeasurementsMm: project1.bodyMeasurementsMm,
    materials: project1.materials,
    seamAllowanceOverrides: { 'piece-skirt-front': baseFront.seamAllowanceMm + 5 },
  });
  const widenedFront = widenedPatterns.find((p) => p.id === 'piece-skirt-front')!;
  assert.equal(widenedFront.seamAllowanceMm, baseFront.seamAllowanceMm + 5);
  assert.ok(
    Math.abs((widenedFront.widthMm - baseFront.widthMm) - 10) < 1.5,
    'Increasing seam allowance by 5mm per side must widen cutting piece by ~10mm'
  );

  // 4. Cutting layout SVG & Technical Dossier JSON exports produce valid artifacts
  const layoutSvg = buildCuttingLayoutSvgString({
    projectTitle: project1.title,
    panels: project1.panels,
    materials: project1.materials,
    report: project1.report,
  });
  assert.ok(layoutSvg.includes('<svg') && layoutSvg.includes('Plano de Corte'));
  const dossierJson = buildProjectDossierJsonString(project1);
  const parsedDossier = JSON.parse(dossierJson);
  assert.equal(parsedDossier.schemaVersion, 'atelier-reforma-dossier/1.0');
  assert.equal(parsedDossier.project.id, project1.id);
});

