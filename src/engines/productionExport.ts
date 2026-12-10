import { jsPDF } from 'jspdf';
import type {
  DesignSpecification,
  HardwareAccessory,
  NestingAndFeasibilityReport,
  PatternPiece,
  RecoveredPanel,
  SewingInstructionStep,
  TextileMaterial,
  TransformationProjectState,
} from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';
import { clipSegmentToRect } from './geometry';

/**
 * Generates step-by-step technical sewing instructions in European Portuguese
 * directly derived from the validated pattern pieces, pieced panels, and hardware.
 */
export function generateSewingInstructions(params: {
  design: DesignSpecification;
  patterns: PatternPiece[];
  panels: RecoveredPanel[];
  materials: TextileMaterial[];
  accessories: HardwareAccessory[];
  report: NestingAndFeasibilityReport | null;
}): SewingInstructionStep[] {
  const { design, patterns, panels, accessories } = params;
  const steps: SewingInstructionStep[] = [];
  let idx = 1;

  const piecedPanels = panels.filter((p) => p.isPieced && p.piecingApproved);
  const hasDarts = patterns.some((p) => p.darts.length > 0);
  const hasSleeves = patterns.some((p) => p.id === 'piece-sleeve');
  const hasPockets = patterns.some((p) => p.id === 'piece-pocket-bag');
  const hasWaistband = patterns.some((p) => p.id.includes('waistband') || p.id.includes('wb'));
  const hasCollar = patterns.some((p) => p.id === 'piece-collar');
  const primarySa = patterns[0]?.seamAllowanceMm || 15;

  steps.push({
    stepNumber: idx++,
    phase: 'preparacao',
    titlePt: 'Desmontagem, limpeza e prensagem dos painéis recuperados',
    detailsPt:
      'Descosa cuidadosamente as costuras originais necessárias com abre-casas, retire fios soltos, passe os painéis a ferro com vapor moderado (consoante a fibra confirmada) e confirme a exclusão de todas as zonas danificadas.',
    seamAllowanceMm: 0,
    componentsInvolved: panels.slice(0, 4).map((p) => p.name),
  });

  if (piecedPanels.length > 0) {
    steps.push({
      stepNumber: idx++,
      phase: 'emendas',
      titlePt: 'Execução das emendas estruturais aprovadas (Piecing)',
      detailsPt: `Antes de cortar os moldes, una os painéis originais das ${piecedPanels.length} emenda(s) aprovada(s) direito com direito, alinhando o fio direito e eventuais riscas. Abra as costuras a ferro e chuleie as margens.`,
      seamAllowanceMm: piecedPanels[0].piecingSeamAllowanceMm || 15,
      componentsInvolved: piecedPanels.map((p) => p.name),
    });
  }

  steps.push({
    stepNumber: idx++,
    phase: 'preparacao',
    titlePt: 'Corte técnico e transferência de piques e pinças',
    detailsPt: `Posicione cada molde sobre o painel atribuído no plano de corte respeitando rigorosamente a seta de fio direito e o sentido do pelo/padrão. Corte pela linha exterior de corte e marque todos os piques (3 mm) e vértices de pinças com giz de alfaiate.`,
    seamAllowanceMm: primarySa,
    componentsInvolved: patterns.map((p) => `${p.code} ${p.name}`),
  });

  if (hasDarts) {
    steps.push({
      stepNumber: idx++,
      phase: 'montagem',
      titlePt: 'Costura e moldagem das pinças',
      detailsPt:
        'Dobre cada pinça direito com direito fazendo coincidir as pernas da pinça. Cosa da base para o vértice diminuindo suavemente até zero e remate com nó manual (sem retrocesso na ponta). Passe as pinças de cintura em direção ao centro.',
      seamAllowanceMm: 0,
      componentsInvolved: patterns.filter((p) => p.darts.length > 0).map((p) => p.name),
    });
  }

  if (hasPockets) {
    steps.push({
      stepNumber: idx++,
      phase: 'montagem',
      titlePt: 'Montagem dos bolsos embutidos nas costuras laterais',
      detailsPt:
        'Fixe os sacos de bolso às margens laterais da frente e das costas entre os piques marcados (margem 10 mm). Pesponte a margem sobre o saco do bolso para evitar que vire para o exterior.',
      seamAllowanceMm: 10,
      componentsInvolved: ['Saco de Bolso Lateral'],
    });
  }

  const isSkirt = design.targetCategory === 'saia';
  const isTrousers = ['calcas', 'calcas_ganga', 'calcoes'].includes(design.targetCategory);
  const isTwoPiece = design.targetCategory === 'conjunto_duas_pecas';
  const isOuterwear = ['casaco', 'blazer', 'sobretudo', 'colete'].includes(design.targetCategory);

  steps.push({
    stepNumber: idx++,
    phase: 'montagem',
    titlePt: `União estrutural principal (${GARMENT_CATEGORY_LABELS[design.targetCategory]})`,
    detailsPt: isTrousers
      ? 'Una as pernas frente e costas pelas costuras laterais exteriores e pela entreperna (direito com direito). De seguida, encaixe uma perna dentro da outra e cosa o gancho contínuo com reforço duplo.'
      : isSkirt
      ? 'Una o centro frente da saia (se composto por duas metades) e feche o centro costas deixando abertura de 18–22 cm no topo para o fecho invisível. Em seguida, una as costuras laterais direito com direito alinhando os piques de cintura e anca, chuleando as margens.'
      : isTwoPiece
      ? 'Monte separadamente a parte superior (ombros e laterais do top) e a parte inferior (centro e laterais da saia), alinhando todos os piques de cintura e anca antes de aplicar os acabamentos.'
      : isOuterwear
      ? 'Una os ombros frente e costas direito com direito com fita estabilizadora nas costuras de ombro, abra as costuras a ferro e feche as costuras laterais alinhando os piques de cintura e cava.'
      : 'Una os ombros frente e costas direito com direito e abra as costuras a ferro. Em seguida, feche as costuras laterais alinhando os piques de cintura e anca, chuleando todas as margens.',
    seamAllowanceMm: primarySa,
    componentsInvolved: patterns.slice(0, 2).map((p) => p.name),
  });

  if (hasSleeves) {
    steps.push({
      stepNumber: idx++,
      phase: 'montagem',
      titlePt: 'Embebimento e montagem das mangas nas cavas',
      detailsPt:
        'Passe dois alinhavos de embebimento na copa da manga entre os piques. Feche a costura inferior da manga, encaixe-a na cava direito com direito alinhando o pique de topo com a costura do ombro e distribua o embebimento sem formar pregas.',
      seamAllowanceMm: primarySa,
      componentsInvolved: ['Manga', 'Cava Frente/Costas'],
    });
  }

  if (hasCollar) {
    steps.push({
      stepNumber: idx++,
      phase: 'acabamentos',
      titlePt: 'Aplicação da gola entretelada',
      detailsPt:
        'Entretela uma das folhas da gola, cosa o contorno exterior a 10 mm, apare os cantos em diagonal e vire para o direito. Fixe ao decote alinhando o centro costas e os piques de ombro.',
      seamAllowanceMm: 10,
      componentsInvolved: ['Gola de Camisa'],
    });
  } else if (patterns.some((p) => p.id === 'piece-neck-facing')) {
    steps.push({
      stepNumber: idx++,
      phase: 'acabamentos',
      titlePt: 'Acabamento do decote com vista interior',
      detailsPt:
        'Una as vistas nos ombros, chuleie o bordo exterior e aplique direito com direito no decote (10 mm). Dê pequenos golpes nas curvas, vire para o avesso e execute pesponto de tombamento a 2 mm na vista.',
      seamAllowanceMm: 10,
      componentsInvolved: ['Vista de Decote'],
    });
  }

  if (hasWaistband) {
    steps.push({
      stepNumber: idx++,
      phase: 'acabamentos',
      titlePt: 'Montagem do cós anatómico',
      detailsPt:
        'Aplique entretela termocolante no cós, una as metades laterais e fixe à cintura da peça alinhando piques laterais e centro. Dobre para o interior e remate pela vala da costura.',
      seamAllowanceMm: 12,
      componentsInvolved: ['Cós Anatómico'],
    });
  }

  const closureHardware = accessories.filter((a) => a.type === 'fecho_eclair' || a.type === 'botao');
  steps.push({
    stepNumber: idx++,
    phase: 'acabamentos',
    titlePt: 'Aplicação do fecho / abotoamento e bainhas finais',
    detailsPt: `Instale o sistema de fecho escolhido (${
      design.closure === 'botoes_frente'
        ? 'casas e botões frontais'
        : design.closure === 'fecho_invisivel'
        ? 'fecho éclair invisível com calcador próprio'
        : 'acabamento de abertura/elástico'
    })${
      closureHardware.length > 0
        ? ` utilizando os aviamentos identificados (${closureHardware.map((a) => `${a.quantity}× ${a.name} [${a.origin === 'recovered' ? 'recuperado' : 'a adquirir'}]`).join(', ')})`
        : ''
    }. Execute bainha dupla limpa (25 mm) e passe toda a peça a ferro final.`,
    seamAllowanceMm: 25,
    componentsInvolved: ['Bainha', 'Sistema de Fecho'],
  });

  steps.push({
    stepNumber: idx++,
    phase: 'verificacao',
    titlePt: 'Prova física e registo de validação de confeção',
    detailsPt:
      'Verifique o caimento, mobilidade de cavas/ancas e alinhamento de costuras no corpo. Registe o resultado físico real na secção de Aprendizagem Contínua para distinguir este projeto de um modelo apenas simulado.',
    seamAllowanceMm: 0,
    componentsInvolved: ['Peça Finalizada'],
  });

  return steps;
}

/**
 * Generates a technically accurate 1:1 millimetre CAD SVG sewing pattern sheet
 * with 100×100 mm calibration square, cutting lines, dashed sewing lines, grainlines, darts, and notches.
 */
export function buildPatternSvgString(
  projectTitle: string,
  patterns: PatternPiece[],
  materials: TextileMaterial[]
): string {
  const matMap = new Map(materials.map((m) => [m.id, m]));
  const gap = 35;
  const margin = 30;
  let cursorX = margin;
  let cursorY = margin + 125; // Space for header & 100x100mm calibration square
  let rowH = 0;
  const maxRowW = 1400;

  const placements: { piece: PatternPiece; x: number; y: number }[] = [];
  for (const piece of patterns) {
    if (cursorX + piece.widthMm > maxRowW && cursorX > margin) {
      cursorX = margin;
      cursorY += rowH + gap;
      rowH = 0;
    }
    placements.push({ piece, x: cursorX, y: cursorY });
    cursorX += piece.widthMm + gap;
    rowH = Math.max(rowH, piece.heightMm);
  }

  const totalW = Math.max(maxRowW + margin, cursorX + margin);
  const totalH = cursorY + rowH + margin + 40;

  const piecesSvg = placements
    .map(({ piece, x, y }) => {
      const mat = matMap.get(piece.assignedMaterialId);
      const cutPts = piece.cuttingPolygonMm.map((p) => `${(p.x + x).toFixed(2)},${(p.y + y).toFixed(2)}`).join(' ');
      const sewPts = piece.sewingPolygonMm.map((p) => `${(p.x + x).toFixed(2)},${(p.y + y).toFixed(2)}`).join(' ');
      const gx1 = (piece.grainline[0].x + x).toFixed(2);
      const gy1 = (piece.grainline[0].y + y).toFixed(2);
      const gx2 = (piece.grainline[1].x + x).toFixed(2);
      const gy2 = (piece.grainline[1].y + y).toFixed(2);

      const dartsSvg = piece.darts
        .map(
          (d) =>
            `<polyline points="${(d.legA.x + x).toFixed(2)},${(d.legA.y + y).toFixed(2)} ${(d.apex.x + x).toFixed(2)},${(d.apex.y + y).toFixed(2)} ${(d.legB.x + x).toFixed(2)},${(d.legB.y + y).toFixed(2)}" fill="none" stroke="#9A3412" stroke-width="1.2" stroke-dasharray="4 3" />`
        )
        .join('');

      const notchesSvg = piece.notches
        .map(
          (n) =>
            `<circle cx="${(n.position.x + x).toFixed(2)}" cy="${(n.position.y + y).toFixed(2)}" r="3.5" fill="#1E3A5F" />`
        )
        .join('');

      const labelX = (x + piece.widthMm / 2).toFixed(2);
      const labelY = (y + piece.heightMm / 2).toFixed(2);

      return `
      <g id="${piece.id}">
        <polygon points="${cutPts}" fill="${mat ? mat.colorHex + '14' : '#f8fafc'}" stroke="#17191C" stroke-width="1.5" />
        <polygon points="${sewPts}" fill="none" stroke="#1E3A5F" stroke-width="1" stroke-dasharray="6 4" />
        <line x1="${gx1}" y1="${gy1}" x2="${gx2}" y2="${gy2}" stroke="#0F766E" stroke-width="1.1" />
        ${dartsSvg}
        ${notchesSvg}
        <text x="${labelX}" y="${Number(labelY) - 10}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="bold" fill="#17191C">${piece.code} — ${piece.name}</text>
        <text x="${labelX}" y="${Number(labelY) + 8}" text-anchor="middle" font-family="monospace" font-size="11" fill="#475569">Cortar ${piece.quantity}× ${piece.mirrorPair ? '(Espelhado)' : ''} · Margem ${piece.seamAllowanceMm} mm</text>
        <text x="${labelX}" y="${Number(labelY) + 24}" text-anchor="middle" font-family="monospace" font-size="10" fill="#475569">${(piece.widthMm / 10).toFixed(1)} × ${(piece.heightMm / 10).toFixed(1)} cm · ${mat?.name || piece.assignedMaterialId}</text>
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}mm" height="${totalH}mm" viewBox="0 0 ${totalW} ${totalH}">
  <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#FFFFFF" />
  <text x="${margin}" y="${margin + 18}" font-family="sans-serif" font-size="18" font-weight="bold" fill="#17191C">Atelier ReForma — Moldes Técnicos 1:1 (Unidades: mm) — ${projectTitle}</text>
  <text x="${margin}" y="${margin + 36}" font-family="monospace" font-size="11" fill="#475569">Linha contínua: Linha de Corte | Linha tracejada azul: Linha de Costura | Linha verde: Fio Direito</text>
  <g id="calibration-square">
    <rect x="${totalW - 140}" y="${margin}" width="100" height="100" fill="none" stroke="#17191C" stroke-width="1.5" />
    <line x1="${totalW - 140}" y1="${margin + 50}" x2="${totalW - 40}" y2="${margin + 50}" stroke="#94A3B8" stroke-width="0.7" />
    <line x1="${totalW - 90}" y1="${margin}" x2="${totalW - 90}" y2="${margin + 100}" stroke="#94A3B8" stroke-width="0.7" />
    <text x="${totalW - 90}" y="${margin + 46}" text-anchor="middle" font-family="monospace" font-size="10" fill="#17191C">CALIBRAÇÃO</text>
    <text x="${totalW - 90}" y="${margin + 64}" text-anchor="middle" font-family="monospace" font-size="11" font-weight="bold" fill="#17191C">100 × 100 mm</text>
  </g>
  ${piecesSvg}
</svg>`;
}

/**
 * Generates an AutoCAD R12 DXF file in true millimetre coordinates with CAD layers.
 */
export function buildPatternDxfString(patterns: PatternPiece[]): string {
  const lines: string[] = [
    '0', 'SECTION', '2', 'HEADER',
    '9', '$INSUNITS', '70', '4', // 4 = Millimetres
    '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ];

  const addLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    lines.push(
      '0', 'LINE',
      '8', layer,
      '10', x1.toFixed(2),
      '20', (-y1).toFixed(2),
      '11', x2.toFixed(2),
      '21', (-y2).toFixed(2)
    );
  };

  // Calibration square 100x100mm at origin
  addLine('CALIBRATION_100MM', 0, 0, 100, 0);
  addLine('CALIBRATION_100MM', 100, 0, 100, 100);
  addLine('CALIBRATION_100MM', 100, 100, 0, 100);
  addLine('CALIBRATION_100MM', 0, 100, 0, 0);

  let offsetX = 140;
  for (const piece of patterns) {
    const cut = piece.cuttingPolygonMm;
    for (let i = 0; i < cut.length; i++) {
      const a = cut[i];
      const b = cut[(i + 1) % cut.length];
      addLine('CUT_LINE', a.x + offsetX, a.y, b.x + offsetX, b.y);
    }
    const sew = piece.sewingPolygonMm;
    for (let i = 0; i < sew.length; i++) {
      const a = sew[i];
      const b = sew[(i + 1) % sew.length];
      addLine('SEW_LINE', a.x + offsetX, a.y, b.x + offsetX, b.y);
    }
    addLine(
      'GRAINLINE',
      piece.grainline[0].x + offsetX,
      piece.grainline[0].y,
      piece.grainline[1].x + offsetX,
      piece.grainline[1].y
    );
    for (const d of piece.darts) {
      addLine('DARTS', d.legA.x + offsetX, d.legA.y, d.apex.x + offsetX, d.apex.y);
      addLine('DARTS', d.apex.x + offsetX, d.apex.y, d.legB.x + offsetX, d.legB.y);
    }
    offsetX += piece.widthMm + 40;
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

/**
 * Generates and downloads a real tiled printable PDF (A4 or A3) at true 1:1 scale
 * with 10×10 cm calibration square, registration marks, and tile assembly coordinates.
 */
export function exportTiledPatternPdf(params: {
  projectTitle: string;
  patterns: PatternPiece[];
  format: 'a4' | 'a3';
}): void {
  const { projectTitle, patterns, format } = params;
  const pageW = format === 'a4' ? 210 : 297;
  const pageH = format === 'a4' ? 297 : 420;
  const margin = 15;
  const printableW = pageW - margin * 2;
  const printableH = pageH - margin * 2;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: format.toUpperCase() as 'A4' | 'A3',
  });

  // Cover & Calibration Sheet (Page 1)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('Atelier ReForma — Molde Técnico 1:1 em Mosaico', margin, 25);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text(`Projeto: ${projectTitle}`, margin, 33);
  pdf.text(`Formato de impressão: ${format.toUpperCase()} (escala 100% / sem ajustar à página)`, margin, 40);
  pdf.text(`Total de moldes base: ${patterns.length} · Verifique o quadrado de calibração antes de cortar.`, margin, 47);

  // Exact 100mm x 100mm calibration square
  pdf.setDrawColor(23, 25, 28);
  pdf.setLineWidth(0.5);
  pdf.rect(margin, 58, 100, 100);
  pdf.setFontSize(9);
  pdf.text('QUADRADO DE CALIBRAÇÃO', margin + 22, 104);
  pdf.setFont('helvetica', 'bold');
  pdf.text('10,0 cm × 10,0 cm (100 × 100 mm)', margin + 17, 112);

  // Piece list table on cover
  let listY = 175;
  pdf.setFont('helvetica', 'bold');
  pdf.text('Índice de Moldes Incluídos:', margin, listY);
  listY += 7;
  pdf.setFont('helvetica', 'normal');
  for (const p of patterns) {
    pdf.text(
      `${p.code} — ${p.name} | Qtd: ${p.quantity}× | ${(p.widthMm / 10).toFixed(1)} × ${(p.heightMm / 10).toFixed(1)} cm | Margem costura: ${p.seamAllowanceMm} mm`,
      margin,
      listY
    );
    listY += 6;
    if (listY > pageH - 25) break;
  }

  // Tile each pattern piece across pages at exact 1:1 mm scale
  for (const piece of patterns) {
    const cols = Math.max(1, Math.ceil(piece.widthMm / printableW));
    const rows = Math.max(1, Math.ceil(piece.heightMm / printableH));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pdf.addPage();
        const originX = c * printableW;
        const originY = r * printableH;

        // Registration border & tile header
        pdf.setDrawColor(180, 180, 180);
        pdf.setLineWidth(0.2);
        pdf.rect(margin, margin, printableW, printableH);

        pdf.setFontSize(8);
        pdf.setTextColor(80, 80, 80);
        pdf.text(
          `${piece.code} ${piece.name} · Folha Linha ${r + 1}/${rows}, Coluna ${c + 1}/${cols} (${format.toUpperCase()} 1:1)`,
          margin + 2,
          margin - 3
        );

        const tileRect = {
          minX: margin,
          minY: margin,
          maxX: pageW - margin,
          maxY: pageH - margin,
        };

        const drawPolyClipped = (poly: { x: number; y: number }[], dashed: boolean) => {
          pdf.setLineWidth(dashed ? 0.35 : 0.6);
          if (dashed) {
            pdf.setDrawColor(30, 58, 95);
            pdf.setLineDashPattern([3, 2], 0);
          } else {
            pdf.setDrawColor(23, 25, 28);
            pdf.setLineDashPattern([], 0);
          }
          for (let i = 0; i < poly.length; i++) {
            const a = poly[i];
            const b = poly[(i + 1) % poly.length];
            const clipped = clipSegmentToRect(
              { x: margin + (a.x - originX), y: margin + (a.y - originY) },
              { x: margin + (b.x - originX), y: margin + (b.y - originY) },
              tileRect
            );
            if (clipped) {
              pdf.line(clipped[0].x, clipped[0].y, clipped[1].x, clipped[1].y);
            }
          }
          pdf.setLineDashPattern([], 0);
        };

        drawPolyClipped(piece.cuttingPolygonMm, false);
        drawPolyClipped(piece.sewingPolygonMm, true);

        // Also draw clipped grainline arrow on tile
        const clippedGrain = clipSegmentToRect(
          { x: margin + (piece.grainline[0].x - originX), y: margin + (piece.grainline[0].y - originY) },
          { x: margin + (piece.grainline[1].x - originX), y: margin + (piece.grainline[1].y - originY) },
          tileRect
        );
        if (clippedGrain) {
          pdf.setDrawColor(15, 118, 110);
          pdf.setLineWidth(0.35);
          pdf.line(clippedGrain[0].x, clippedGrain[0].y, clippedGrain[1].x, clippedGrain[1].y);
        }
      }
    }
  }

  const slug = projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'molde';
  pdf.save(`atelier-reforma-${slug}-${format}.pdf`);
}

/**
 * Generates a 1:1 mm SVG Cutting Layout Sheet (Plano de Corte) showing every active
 * recovered fabric panel, defect exclusions, and nested pattern pieces with exact coordinates.
 */
export function buildCuttingLayoutSvgString(params: {
  projectTitle: string;
  panels: RecoveredPanel[];
  materials: TextileMaterial[];
  report: NestingAndFeasibilityReport | null;
}): string {
  const { projectTitle, panels, materials, report } = params;
  const matMap = new Map(materials.map((m) => [m.id, m]));
  const placedAll = report?.placedInstances || [];

  const consumedIds = new Set<string>();
  for (const p of panels) {
    if (p.isPieced && p.piecingApproved && p.sourcePanelIds) {
      for (const sid of p.sourcePanelIds) consumedIds.add(sid);
    }
  }
  const activePanels = panels.filter((p) => !consumedIds.has(p.id));

  const margin = 35;
  const gap = 45;
  const maxRowW = 1600;
  let cx = margin;
  let cy = margin + 95;
  let rowH = 0;

  const blocks = activePanels.map((panel) => {
    if (cx + panel.usableWidthMm > maxRowW && cx > margin) {
      cx = margin;
      cy += rowH + gap + 35;
      rowH = 0;
    }
    const pos = { panel, x: cx, y: cy };
    cx += panel.usableWidthMm + gap;
    rowH = Math.max(rowH, panel.usableHeightMm);
    return pos;
  });

  const totalW = Math.max(maxRowW + margin, cx + margin);
  const totalH = cy + rowH + margin + 50;

  const panelsSvg = blocks
    .map(({ panel, x, y }) => {
      const mat = matMap.get(panel.materialId);
      const placed = placedAll.filter((pl) => pl.panelId === panel.id);
      const polyPts = panel.polygonMm.map((pt) => `${(pt.x + x).toFixed(2)},${(pt.y + y).toFixed(2)}`).join(' ');

      const defectsSvg = panel.defects
        .map(
          (d) =>
            `<rect x="${(d.x + x).toFixed(2)}" y="${(d.y + y).toFixed(2)}" width="${d.width.toFixed(2)}" height="${d.height.toFixed(2)}" fill="#FEE2E2" stroke="#B91C1C" stroke-width="1.5" />`
        )
        .join('');

      const placedSvg = placed
        .map((inst) => {
          const cutPts = inst.placedPolygonMm.map((pt) => `${(pt.x + x).toFixed(2)},${(pt.y + y).toFixed(2)}`).join(' ');
          const sewPts = inst.sewingPolygonMm.map((pt) => `${(pt.x + x).toFixed(2)},${(pt.y + y).toFixed(2)}`).join(' ');
          const midX = inst.placedPolygonMm.reduce((s, p) => s + p.x, 0) / inst.placedPolygonMm.length + x;
          const midY = inst.placedPolygonMm.reduce((s, p) => s + p.y, 0) / inst.placedPolygonMm.length + y;
          return `
            <polygon points="${cutPts}" fill="#FFFFFF" fill-opacity="0.86" stroke="#17191C" stroke-width="1.6" />
            <polygon points="${sewPts}" fill="none" stroke="#1E3A5F" stroke-width="1" stroke-dasharray="5 4" />
            <line x1="${(inst.grainlineMm[0].x + x).toFixed(2)}" y1="${(inst.grainlineMm[0].y + y).toFixed(2)}" x2="${(inst.grainlineMm[1].x + x).toFixed(2)}" y2="${(inst.grainlineMm[1].y + y).toFixed(2)}" stroke="#0F766E" stroke-width="1.2" />
            <text x="${midX.toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="middle" font-family="monospace" font-size="13" font-weight="bold" fill="#17191C">${inst.pieceCode} (${inst.rotationDeg}°)</text>`;
        })
        .join('');

      return `
        <g id="panel-${panel.id}">
          <text x="${x}" y="${y - 10}" font-family="sans-serif" font-size="13" font-weight="bold" fill="#17191C">${panel.name} — ${(panel.usableWidthMm / 10).toFixed(1)}×${(panel.usableHeightMm / 10).toFixed(1)} cm (${mat?.colorNamePt || panel.materialId})</text>
          <polygon points="${polyPts}" fill="${mat ? mat.colorHex + '30' : '#E2E8F0'}" stroke="#17191C" stroke-width="1.8" />
          ${defectsSvg}
          ${placedSvg}
        </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}mm" height="${totalH}mm" viewBox="0 0 ${totalW} ${totalH}">
  <rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#FFFFFF" />
  <text x="${margin}" y="${margin + 18}" font-family="sans-serif" font-size="18" font-weight="bold" fill="#17191C">Atelier ReForma — Plano de Corte em Painéis Recuperados (1:1 mm) — ${projectTitle}</text>
  <text x="${margin}" y="${margin + 38}" font-family="monospace" font-size="11" fill="#475569">Aproveitamento: ${report?.accounting.utilizationPercent ?? 0}% | Moldes posicionados: ${placedAll.length} | Zonas a vermelho: danos excluídos</text>
  ${panelsSvg}
</svg>`;
}

/**
 * Generates a structured JSON technical dossier of the entire transformation contract
 * (excluding raw base64 photo payloads for clean archival portability).
 */
export function buildProjectDossierJsonString(project: TransformationProjectState): string {
  const sanitized = {
    schemaVersion: 'atelier-reforma-dossier/1.0',
    exportedAt: new Date().toISOString(),
    project: {
      ...project,
      photos: project.photos.map((p) => ({
        ...p,
        dataUrl: p.dataUrl.startsWith('data:') ? '[OMITIDO_BASE64_PRIVACIDADE]' : p.dataUrl,
      })),
    },
  };
  return JSON.stringify(sanitized, null, 2);
}

export function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
