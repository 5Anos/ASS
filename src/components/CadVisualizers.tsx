import React from 'react';
import type {
  DesignSpecification,
  NestingAndFeasibilityReport,
  PatternPiece,
  RecoveredPanel,
  ReconstructionMode,
  TextileMaterial,
} from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';

/**
 * Generates an inline SVG <pattern> definition strictly matching the real source textile
 * (plain wool, vertical pinstripes, check, textured weave) — NEVER inventing colors or prints.
 */
function MaterialSvgPatternDefs({ materials }: { materials: TextileMaterial[] }) {
  return (
    <defs>
      {materials.map((mat) => {
        const patId = `tex-${mat.id.replace(/[^a-zA-Z0-9]/g, '')}`;
        if (mat.textureType === 'riscas') {
          const stripeCol = mat.secondaryColorHex || '#E5E2D9';
          const pitch = Math.max(8, Math.min(20, mat.printRepeatMm || 12));
          return (
            <pattern key={patId} id={patId} width={pitch} height={pitch} patternUnits="userSpaceOnUse">
              <rect width={pitch} height={pitch} fill={mat.colorHex} />
              <line x1={pitch / 2} y1={0} x2={pitch / 2} y2={pitch} stroke={stripeCol} strokeWidth="1.2" opacity="0.72" />
            </pattern>
          );
        }
        if (mat.textureType === 'xadrez') {
          const sec = mat.secondaryColorHex || '#D4D4D8';
          return (
            <pattern key={patId} id={patId} width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill={mat.colorHex} />
              <line x1="8" y1="0" x2="8" y2="16" stroke={sec} strokeWidth="1.2" opacity="0.45" />
              <line x1="0" y1="8" x2="16" y2="8" stroke={sec} strokeWidth="1.2" opacity="0.45" />
            </pattern>
          );
        }
        if (mat.textureType === 'espinha' || mat.textureType === 'texturado') {
          return (
            <pattern key={patId} id={patId} width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="10" height="10" fill={mat.colorHex} />
              <path d="M0 5 L5 0 L10 5 M0 10 L5 5 L10 10" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.14" fill="none" />
            </pattern>
          );
        }
        // Plain / twill / satin subtle weave preserving exact source color
        return (
          <pattern key={patId} id={patId} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill={mat.colorHex} />
            <path d="M0 8 L8 0" stroke="#FFFFFF" strokeWidth="0.5" opacity={mat.construction === 'cetim' ? '0.16' : '0.07'} />
          </pattern>
        );
      })}
    </defs>
  );
}

/**
 * Interactive 2D CAD Sewing Pattern Viewer showing true mm geometry:
 * solid cutting line, dashed sewing line, grainline arrows, darts, and notches.
 */
export function PatternBlueprintViewer({
  patterns,
  materials,
  selectedPieceId,
  onSelectPiece,
}: {
  patterns: PatternPiece[];
  materials: TextileMaterial[];
  selectedPieceId: string | null;
  onSelectPiece: (id: string) => void;
}) {
  const matMap = new Map(materials.map((m) => [m.id, m]));
  if (patterns.length === 0) {
    return (
      <div className="cad-grid-bg border border-[#E2E0DA] p-8 text-center text-sm text-[#5B6068]">
        Sem moldes gerados. Complete a seleção de design para gerar os moldes paramétricos 2D.
      </div>
    );
  }

  const gap = 36;
  const pad = 28;
  const maxRowWidth = 1080;
  let cx = pad;
  let cy = pad + 38;
  let rowH = 0;

  const laidOut = patterns.map((p) => {
    if (cx + p.widthMm > maxRowWidth && cx > pad) {
      cx = pad;
      cy += rowH + gap;
      rowH = 0;
    }
    const pos = { piece: p, x: cx, y: cy };
    cx += p.widthMm + gap;
    rowH = Math.max(rowH, p.heightMm);
    return pos;
  });

  const viewW = Math.max(760, Math.min(maxRowWidth + pad, cx + pad), ...laidOut.map((l) => l.x + l.piece.widthMm + pad));
  const viewH = Math.max(420, cy + rowH + pad + 20);

  return (
    <div className="cad-grid-bg border border-[#E2E0DA] p-4 overflow-x-auto" data-testid="pattern-blueprint-viewer">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 mb-3 border-b border-[#E2E0DA] text-xs text-[#4A4F57]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-[#17191C] inline-block" /> Linha de corte
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t border-dashed border-[#1E3A5F] inline-block" /> Linha de costura
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-[#0F766E] inline-block" /> Fio direito
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t border-dashed border-[#B45309] inline-block" /> Pinças
          </span>
        </div>
        <span className="font-mono-tabular text-[#5B6068]">Escala proporcional · Unidades internas em mm</span>
      </div>

      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="w-full h-auto max-h-[540px]"
        role="img"
        aria-label="Visualização técnica CAD 2D dos moldes paramétricos gerados"
      >
        <MaterialSvgPatternDefs materials={materials} />

        {/* 100mm Reference Scale Bar */}
        <g transform={`translate(${viewW - 140}, 16)`}>
          <line x1="0" y1="8" x2="100" y2="8" stroke="#17191C" strokeWidth="1.8" />
          <line x1="0" y1="3" x2="0" y2="13" stroke="#17191C" strokeWidth="1.5" />
          <line x1="100" y1="3" x2="100" y2="13" stroke="#17191C" strokeWidth="1.5" />
          <text x="50" y="23" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#4A4F57">
            10 cm (100 mm)
          </text>
        </g>

        {laidOut.map(({ piece, x, y }) => {
          const mat = matMap.get(piece.assignedMaterialId);
          const isSelected = selectedPieceId === piece.id;
          const cutPts = piece.cuttingPolygonMm.map((pt) => `${pt.x + x},${pt.y + y}`).join(' ');
          const sewPts = piece.sewingPolygonMm.map((pt) => `${pt.x + x},${pt.y + y}`).join(' ');
          const patId = mat ? `tex-${mat.id.replace(/[^a-zA-Z0-9]/g, '')}` : '';

          return (
            <g
              key={piece.id}
              onClick={() => onSelectPiece(piece.id)}
              className="cursor-pointer"
            >
              <polygon
                points={cutPts}
                fill={patId ? `url(#${patId})` : '#F1F5F9'}
                fillOpacity={isSelected ? 0.24 : 0.14}
                stroke={isSelected ? '#1E3A5F' : '#17191C'}
                strokeWidth={isSelected ? 2.6 : 1.6}
              />
              <polygon
                points={sewPts}
                fill="none"
                stroke="#1E3A5F"
                strokeWidth="1.2"
                strokeDasharray="6 4"
              />
              {/* Grainline */}
              <line
                x1={piece.grainline[0].x + x}
                y1={piece.grainline[0].y + y}
                x2={piece.grainline[1].x + x}
                y2={piece.grainline[1].y + y}
                stroke="#0F766E"
                strokeWidth="1.4"
              />
              <polygon
                points={`${piece.grainline[0].x + x},${piece.grainline[0].y + y - 6} ${piece.grainline[0].x + x - 4},${piece.grainline[0].y + y + 4} ${piece.grainline[0].x + x + 4},${piece.grainline[0].y + y + 4}`}
                fill="#0F766E"
              />
              <polygon
                points={`${piece.grainline[1].x + x},${piece.grainline[1].y + y + 6} ${piece.grainline[1].x + x - 4},${piece.grainline[1].y + y - 4} ${piece.grainline[1].x + x + 4},${piece.grainline[1].y + y - 4}`}
                fill="#0F766E"
              />

              {/* Darts */}
              {piece.darts.map((d) => (
                <polyline
                  key={d.id}
                  points={`${d.legA.x + x},${d.legA.y + y} ${d.apex.x + x},${d.apex.y + y} ${d.legB.x + x},${d.legB.y + y}`}
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              ))}

              {/* Notches */}
              {piece.notches.map((n) => (
                <circle
                  key={n.id}
                  cx={n.position.x + x}
                  cy={n.position.y + y}
                  r="4"
                  fill="#1E3A5F"
                />
              ))}

              {/* Label */}
              <text
                x={x + piece.widthMm / 2}
                y={y + piece.heightMm / 2 - 6}
                textAnchor="middle"
                fontSize="13"
                fontWeight="600"
                fill="#17191C"
              >
                {piece.code} · {piece.quantity}×
              </text>
              <text
                x={x + piece.widthMm / 2}
                y={y + piece.heightMm / 2 + 12}
                textAnchor="middle"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fill="#334155"
              >
                {(piece.widthMm / 10).toFixed(1)}×{(piece.heightMm / 10).toFixed(1)} cm
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Interactive 2D Fabric Nesting & Cutting Plan Viewer:
 * Displays EVERY disconnected recovered panel separately with true material color/texture,
 * marked defect regions, and exact nested pattern polygon placements.
 */
export function NestingLayoutCanvas({
  panels,
  materials,
  report,
}: {
  panels: RecoveredPanel[];
  materials: TextileMaterial[];
  report: NestingAndFeasibilityReport | null;
}) {
  const matMap = new Map(materials.map((m) => [m.id, m]));
  const consumedIds = new Set<string>();
  for (const p of panels) {
    if (p.isPieced && p.piecingApproved && p.sourcePanelIds) {
      for (const sid of p.sourcePanelIds) consumedIds.add(sid);
    }
  }
  const placedCountByPanel = new Map<string, number>();
  for (const pl of report?.placedInstances || []) {
    placedCountByPanel.set(pl.panelId, (placedCountByPanel.get(pl.panelId) || 0) + 1);
  }
  const activePanels = panels
    .filter((p) => !consumedIds.has(p.id))
    .sort((a, b) => (placedCountByPanel.get(b.id) || 0) - (placedCountByPanel.get(a.id) || 0));

  if (activePanels.length === 0) {
    return (
      <div className="cad-grid-bg border border-[#E2E0DA] p-8 text-center text-sm text-[#5B6068]">
        Nenhum painel recuperável disponível no inventário.
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="nesting-layout-canvas">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {activePanels.map((panel) => {
          const mat = matMap.get(panel.materialId);
          const placed = (report?.placedInstances || []).filter((pl) => pl.panelId === panel.id);
          const patId = mat ? `nest-tex-${mat.id.replace(/[^a-zA-Z0-9]/g, '')}` : '';
          const pad = 22;
          const vw = panel.usableWidthMm + pad * 2;
          const vh = panel.usableHeightMm + pad * 2;
          const panelPolyStr = panel.polygonMm.map((pt) => `${pt.x + pad},${pt.y + pad}`).join(' ');
          const shortPanelTitle = panel.name.replace(/\s*\([^)]*\)\s*$/, '');

          return (
            <div key={panel.id} className="bg-white border border-[#E2E0DA] p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#17191C] truncate" title={panel.name}>
                    {shortPanelTitle}
                  </h4>
                  <p className="text-xs text-[#5B6068] font-mono-tabular mt-0.5 truncate">
                    {(panel.usableWidthMm / 10).toFixed(1)} × {(panel.usableHeightMm / 10).toFixed(1)} cm · {mat?.colorNamePt || panel.materialId}
                  </p>
                </div>
                <span className={`text-xs font-mono-tabular whitespace-nowrap shrink-0 ${placed.length > 0 ? 'text-[#0F766E] font-medium' : 'text-[#5B6068]'}`}>
                  {placed.length} {placed.length === 1 ? 'molde' : 'moldes'}
                </span>
              </div>

              <div className="cad-grid-bg border border-[#E2E0DA] p-2 flex items-center justify-center">
                <svg
                  viewBox={`0 0 ${vw} ${vh}`}
                  className="w-full h-56"
                  role="img"
                  aria-label={`Plano de corte do painel ${panel.name}`}
                >
                  <defs>
                    {mat && mat.textureType === 'riscas' ? (
                      <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
                        <rect width="12" height="12" fill={mat.colorHex} />
                        <line x1="6" y1="0" x2="6" y2="12" stroke={mat.secondaryColorHex || '#E5E2D9'} strokeWidth="1.3" opacity="0.65" />
                      </pattern>
                    ) : mat ? (
                      <pattern id={patId} width="10" height="10" patternUnits="userSpaceOnUse">
                        <rect width="10" height="10" fill={mat.colorHex} />
                        <path d="M0 10 L10 0" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.09" />
                      </pattern>
                    ) : null}
                    <pattern id={`defect-hatch-${panel.id}`} width="12" height="12" patternUnits="userSpaceOnUse">
                      <rect width="12" height="12" fill="#FEE2E2" />
                      <line x1="0" y1="12" x2="12" y2="0" stroke="#B91C1C" strokeWidth="1.5" />
                    </pattern>
                  </defs>

                  {/* Actual recovered fabric panel */}
                  <polygon
                    points={panelPolyStr}
                    fill={patId ? `url(#${patId})` : '#E2E8F0'}
                    fillOpacity="0.88"
                    stroke="#17191C"
                    strokeWidth="2"
                  />

                  {/* Piecing seam line when panel is an approved pieced assembly */}
                  {panel.isPieced && (
                    <line
                      x1={pad + panel.usableWidthMm / 2}
                      y1={pad}
                      x2={pad + panel.usableWidthMm / 2}
                      y2={pad + panel.usableHeightMm}
                      stroke="#F59E0B"
                      strokeWidth="2.5"
                      strokeDasharray="10 6"
                    />
                  )}

                  {/* Excluded defect regions */}
                  {panel.defects.map((def) => (
                    <g key={def.id}>
                      <rect
                        x={def.x + pad}
                        y={def.y + pad}
                        width={def.width}
                        height={def.height}
                        fill={`url(#defect-hatch-${panel.id})`}
                        stroke="#B91C1C"
                        strokeWidth="2"
                      />
                      <text
                        x={def.x + pad + def.width / 2}
                        y={def.y + pad + def.height / 2 + 4}
                        textAnchor="middle"
                        fontSize="14"
                        fontWeight="bold"
                        fill="#991B1B"
                      >
                        DANO
                      </text>
                    </g>
                  ))}

                  {/* Nested pattern polygons */}
                  {placed.map((inst) => {
                    const cutStr = inst.placedPolygonMm.map((pt) => `${pt.x + pad},${pt.y + pad}`).join(' ');
                    const sewStr = inst.sewingPolygonMm.map((pt) => `${pt.x + pad},${pt.y + pad}`).join(' ');
                    const cx =
                      inst.placedPolygonMm.reduce((s, p) => s + p.x, 0) / inst.placedPolygonMm.length + pad;
                    const cy =
                      inst.placedPolygonMm.reduce((s, p) => s + p.y, 0) / inst.placedPolygonMm.length + pad;
                    return (
                      <g key={inst.instanceId}>
                        <polygon
                          points={cutStr}
                          fill="#FFFFFF"
                          fillOpacity="0.82"
                          stroke="#17191C"
                          strokeWidth="2.2"
                        />
                        <polygon
                          points={sewStr}
                          fill="none"
                          stroke="#1E3A5F"
                          strokeWidth="1.2"
                          strokeDasharray="5 4"
                        />
                        <line
                          x1={inst.grainlineMm[0].x + pad}
                          y1={inst.grainlineMm[0].y + pad}
                          x2={inst.grainlineMm[1].x + pad}
                          y2={inst.grainlineMm[1].y + pad}
                          stroke="#0F766E"
                          strokeWidth="1.5"
                        />
                        <text
                          x={cx}
                          y={cy - 4}
                          textAnchor="middle"
                          fontSize="16"
                          fontWeight="700"
                          fill="#17191C"
                        >
                          {inst.pieceCode}
                        </text>
                        <text
                          x={cx}
                          y={cy + 14}
                          textAnchor="middle"
                          fontSize="12"
                          fontFamily="IBM Plex Mono, monospace"
                          fill="#1E3A5F"
                        >
                          {inst.rotationDeg}°{inst.mirrored ? ' E' : ''}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex items-center justify-between text-xs text-[#5B6068]">
                <span>{panel.isPieced ? 'Emenda aprovada (com costura)' : panel.provenance === 'measured_panel' ? 'Medido (Modo B)' : 'Provisório (Modo A)'}</span>
                {panel.defects.length > 0 && (
                  <span className="text-[#B91C1C] font-medium">
                    {panel.defects.length} zona(s) danificada(s) excluída(s)
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Material-Preserving Technical Garment Flat Visualization (Section 14 & Test 19):
 * Strictly maps ONLY verified materials from the inventory onto the target silhouette geometry.
 * Never hallucinates unavailable fabric colors, textures, or prints.
 */
export function MaterialPreservingGarmentPreview({
  design,
  materials,
  reconstructionMode,
  hasCloseUpPhoto,
}: {
  design: DesignSpecification;
  materials: TextileMaterial[];
  reconstructionMode: ReconstructionMode;
  hasCloseUpPhoto: boolean;
}) {
  const primaryMat =
    materials.find((m) => m.id === design.materialAllocation.primaryMaterialId) || materials[0];
  const secondaryMat =
    (design.allowLiningAsVisibleAccent &&
      materials.find((m) => m.id === design.materialAllocation.liningMaterialId && m.allowVisibleReuse)) ||
    materials.find((m) => m.id === design.materialAllocation.secondaryMaterialId) ||
    primaryMat;

  if (!primaryMat) return null;

  const primaryPatId = `prev-${primaryMat.id.replace(/[^a-zA-Z0-9]/g, '')}`;
  const secondaryPatId = secondaryMat ? `prev-${secondaryMat.id.replace(/[^a-zA-Z0-9]/g, '')}` : primaryPatId;

  const cat = design.targetCategory;
  const isSkirt = cat === 'saia';
  const isTrousers = cat === 'calcas' || cat === 'calcas_ganga' || cat === 'calcoes';
  const isTwoPiece = cat === 'conjunto_duas_pecas';
  const isDress = cat === 'vestido' || cat === 'macacao';
  const hasSleeves = design.sleeveType !== 'sem_mangas' && design.sleeveType !== 'alcas';
  const flare = design.silhouette === 'evase' ? 28 : design.silhouette === 'ampla' ? 42 : design.silhouette === 'ajustada' ? -8 : 8;
  const hemY = design.length === 'curto' ? 245 : design.length === 'acima_joelho' ? 275 : design.length === 'midi' ? 325 : design.length === 'comprido' ? 355 : 295;

  return (
    <div className="bg-white border border-[#E2E0DA] p-5" data-testid="material-garment-preview">
      <div className="flex items-start justify-between gap-2 mb-3 pb-3 border-b border-[#E2E0DA]">
        <div>
          <p className="text-xs font-medium text-[#1E3A5F]">
            Visualização Técnica Fidelizada ao Inventário
          </p>
          <p className="text-xs text-[#5B6068] mt-0.5">
            {GARMENT_CATEGORY_LABELS[cat]} · {primaryMat.colorNamePt} ({primaryMat.textureType})
          </p>
        </div>
        <span className="text-xs text-[#B45309] font-medium whitespace-nowrap shrink-0">
          {reconstructionMode === 'mode_a_assembled' || !hasCloseUpPhoto ? 'Aproximada (Modo A)' : 'Mapeada ao Tecido'}
        </span>
      </div>

      <div className="cad-grid-bg border border-[#E2E0DA] flex items-center justify-center p-4">
        <svg viewBox="0 0 280 380" className="w-full max-w-[260px] h-72" role="img" aria-label={`Desenho técnico de ${design.title} com o material real ${primaryMat.name}`}>
          <defs>
            {[primaryMat, ...(secondaryMat && secondaryMat.id !== primaryMat.id ? [secondaryMat] : [])].map((m) => {
              const id = `prev-${m.id.replace(/[^a-zA-Z0-9]/g, '')}`;
              if (m.textureType === 'riscas') {
                return (
                  <pattern key={id} id={id} width="9" height="9" patternUnits="userSpaceOnUse">
                    <rect width="9" height="9" fill={m.colorHex} />
                    <line x1="4.5" y1="0" x2="4.5" y2="9" stroke={m.secondaryColorHex || '#E5E2D9'} strokeWidth="1" opacity="0.75" />
                  </pattern>
                );
              }
              return (
                <pattern key={id} id={id} width="8" height="8" patternUnits="userSpaceOnUse">
                  <rect width="8" height="8" fill={m.colorHex} />
                  <path d="M0 8 L8 0" stroke="#FFFFFF" strokeWidth="0.5" opacity={m.construction === 'cetim' ? '0.18' : '0.07'} />
                </pattern>
              );
            })}
          </defs>

          {isSkirt && (
            <g>
              {/* Waistband */}
              <rect x="88" y="62" width="104" height="20" fill={`url(#${secondaryPatId})`} stroke="#17191C" strokeWidth="1.6" />
              {/* Skirt body */}
              <polygon
                points={`88,82 192,82 ${206 + flare},${hemY} ${74 - flare},${hemY}`}
                fill={`url(#${primaryPatId})`}
                stroke="#17191C"
                strokeWidth="1.8"
              />
              {/* Center seam & darts */}
              <line x1="140" y1="82" x2="140" y2={hemY} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="4 3" />
              {design.hasDarts && (
                <>
                  <line x1="112" y1="82" x2="115" y2="132" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.2" />
                  <line x1="168" y1="82" x2="165" y2="132" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.2" />
                </>
              )}
            </g>
          )}

          {isTrousers && (
            <g>
              <rect x="86" y="48" width="108" height="20" fill={`url(#${primaryPatId})`} stroke="#17191C" strokeWidth="1.6" />
              <polygon
                points={`86,68 194,68 202,155 ${192 + flare * 0.4},${hemY} 148,${hemY} 140,165 132,${hemY} ${88 - flare * 0.4},${hemY} 78,155`}
                fill={`url(#${primaryPatId})`}
                stroke="#17191C"
                strokeWidth="1.8"
              />
              <line x1="140" y1="68" x2="140" y2="145" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.2" />
            </g>
          )}

          {!isSkirt && !isTrousers && (
            <g>
              {/* Sleeves */}
              {hasSleeves && (
                <>
                  <polygon
                    points={
                      design.sleeveType === 'manga_curta'
                        ? '86,62 52,118 74,132 94,104'
                        : '86,62 34,204 58,214 96,108'
                    }
                    fill={`url(#${primaryPatId})`}
                    stroke="#17191C"
                    strokeWidth="1.6"
                  />
                  <polygon
                    points={
                      design.sleeveType === 'manga_curta'
                        ? '194,62 228,118 206,132 186,104'
                        : '194,62 246,204 222,214 184,108'
                    }
                    fill={`url(#${primaryPatId})`}
                    stroke="#17191C"
                    strokeWidth="1.6"
                  />
                </>
              )}

              {/* Upper Bodice or Full Dress */}
              <polygon
                points={
                  isDress
                    ? `108,48 140,${design.neckline === 'em_v' ? 98 : 66} 172,48 194,64 184,118 178,170 ${196 + flare},${hemY} ${84 - flare},${hemY} 102,170 96,118 86,64`
                    : `108,48 140,${design.neckline === 'em_v' ? 98 : 66} 172,48 194,64 184,118 182,${isTwoPiece ? 172 : 218} 98,${isTwoPiece ? 172 : 218} 96,118 86,64`
                }
                fill={`url(#${primaryPatId})`}
                stroke="#17191C"
                strokeWidth="1.8"
              />

              {/* Collar accent */}
              {design.neckline === 'gola_camisa' && (
                <polygon
                  points="108,48 140,74 172,48 162,38 140,56 118,38"
                  fill={`url(#${secondaryPatId})`}
                  stroke="#17191C"
                  strokeWidth="1.4"
                />
              )}

              {/* Two-Piece Bottom Skirt */}
              {isTwoPiece && (
                <g>
                  <rect x="96" y="188" width="88" height="16" fill={`url(#${secondaryPatId})`} stroke="#17191C" strokeWidth="1.5" />
                  <polygon
                    points={`96,204 184,204 ${198 + flare},338 ${82 - flare},338`}
                    fill={`url(#${primaryPatId})`}
                    stroke="#17191C"
                    strokeWidth="1.8"
                  />
                </g>
              )}

              {/* Front buttons when selected */}
              {design.closure === 'botoes_frente' && (
                <g>
                  <line x1="140" y1={design.neckline === 'em_v' ? 98 : 66} x2="140" y2={isDress ? hemY : isTwoPiece ? 172 : 218} stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1" />
                  {[110, 134, 158, 182].map((by) =>
                    by < (isTwoPiece ? 168 : 212) ? (
                      <circle key={by} cx="140" cy={by} r="3" fill="#17191C" stroke="#FFFFFF" strokeWidth="0.8" />
                    ) : null
                  )}
                </g>
              )}

              {/* Darts */}
              {design.hasDarts && (
                <>
                  <line x1="118" y1="128" x2="116" y2="174" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" />
                  <line x1="162" y1="128" x2="164" y2="174" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" />
                </>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Provenance Swatch Strip — Strictly Inventory Colors Only */}
      <div className="mt-3 pt-3 border-t border-[#E2E0DA] flex flex-wrap items-center gap-3 text-xs text-[#4A4F57]">
        <div className="flex items-center gap-2">
          <span
            className="w-4 h-4 border border-[#17191C]/20 inline-block shrink-0"
            style={{ backgroundColor: primaryMat.colorHex }}
          />
          <span>Principal: {primaryMat.name}</span>
        </div>
        {secondaryMat && secondaryMat.id !== primaryMat.id && (
          <div className="flex items-center gap-2">
            <span
              className="w-4 h-4 border border-[#17191C]/20 inline-block shrink-0"
              style={{ backgroundColor: secondaryMat.colorHex }}
            />
            <span>Detalhes/Vistas: {secondaryMat.name}</span>
          </div>
        )}
      </div>
    </div>
  );
}
