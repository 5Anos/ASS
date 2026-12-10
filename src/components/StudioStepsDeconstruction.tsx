import React, { useState } from 'react';
import { Camera, Plus, Scissors, Trash2, Upload, AlertTriangle, CheckCircle2, Layers } from 'lucide-react';
import type {
  FabricConstruction,
  GarmentCategory,
  GarmentPhoto,
  HardwareAccessory,
  PhotoViewSlot,
  ReconstructionMode,
  RectMm,
  SourceGarment,
  TexturePatternType,
  TextileMaterial,
  TransformationProjectState,
} from '../types/garment';
import { GARMENT_CATEGORY_LABELS, PHOTO_SLOT_LABELS } from '../types/garment';
import {
  analyzeReconstructionUncertainty,
  computePanelRecoveryMetrics,
  createPiecedPanel,
} from '../engines/deconstruction';
import { cmToMm, getSourceMeasurementFields, mmToCm } from '../engines/sizingAndGrading';
import { analyzeGarmentPhotoInBrowser } from '../engines/visionAndRegistry';
import { rectToPolygon } from '../engines/geometry';

interface Props {
  project: TransformationProjectState;
  step: number;
  onUpdateProject: (updater: (prev: TransformationProjectState) => TransformationProjectState, recalculate?: boolean) => void;
  onReconstructPanels: () => void;
}

const ALL_CATEGORIES = Object.keys(GARMENT_CATEGORY_LABELS) as GarmentCategory[];
const ALL_SLOTS = Object.keys(PHOTO_SLOT_LABELS) as PhotoViewSlot[];

export function StudioStepsDeconstruction({
  project,
  step,
  onUpdateProject,
  onReconstructPanels,
}: Props) {
  const [selectedSlot, setSelectedSlot] = useState<PhotoViewSlot>('frente');
  const [selectedPhotoGarmentId, setSelectedPhotoGarmentId] = useState<string>(
    project.sourceGarments[0]?.id || 'sg-1'
  );
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);

  // Local form state for adding material / accessory / defect / piecing
  const [newMatName, setNewMatName] = useState('');
  const [newMatColorHex, setNewMatColorHex] = useState('#2E4057');
  const [newMatColorName, setNewMatColorName] = useState('Azul Ardósia');
  const [newMatTexture, setNewMatTexture] = useState<TexturePatternType>('liso');
  const [newMatConstruction, setNewMatConstruction] = useState<FabricConstruction>('tecido_plano');
  const [newMatIsLining, setNewMatIsLining] = useState(false);

  const [newAccName, setNewAccName] = useState('');
  const [newAccOrigin, setNewAccOrigin] = useState<'recovered' | 'additional_required'>('recovered');
  const [newAccQty, setNewAccQty] = useState(1);

  const [defectPanelId, setDefectPanelId] = useState(project.panels[0]?.id || '');
  const [defectLabel, setDefectLabel] = useState('Zona desgastada');
  const [defectSeverity, setDefectSeverity] = useState<RectMm['severity']>('desgaste');
  const [defectXcm, setDefectXcm] = useState(2.5);
  const [defectYcm, setDefectYcm] = useState(2.5);
  const [defectWcm, setDefectWcm] = useState(8);
  const [defectHcm, setDefectHcm] = useState(8);

  const [pieceAId, setPieceAId] = useState(project.panels[0]?.id || '');
  const [pieceBId, setPieceBId] = useState(project.panels[1]?.id || '');
  const [piecingOrientation, setPiecingOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [piecingSeamMm, setPiecingSeamMm] = useState(15);
  const [piecingError, setPiecingError] = useState<string | null>(null);

  const uncertainty = analyzeReconstructionUncertainty({
    mode: project.reconstructionMode,
    photos: project.photos,
    sourceGarments: project.sourceGarments,
    materials: project.materials,
  });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalyzingPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const analysis = await analyzeGarmentPhotoInBrowser(dataUrl);
      const assignedGarmentId =
        project.sourceGarments.find((g) => g.id === selectedPhotoGarmentId)?.id ||
        project.sourceGarments[0]?.id ||
        'sg-1';
      const newPhoto: GarmentPhoto = {
        id: `ph-${Date.now()}`,
        sourceGarmentId: assignedGarmentId,
        slot: selectedSlot,
        label: PHOTO_SLOT_LABELS[selectedSlot].title,
        dataUrl,
        hasCalibrationRuler: false,
        hasColorCard: false,
        uploadedAt: new Date().toISOString(),
        analysis,
      };
      onUpdateProject((prev) => ({
        ...prev,
        photos: [...prev.photos, newPhoto],
      }), true);
      setAnalyzingPhoto(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // --- STEP 1: FOTOGRAFAR A PEÇA ---
  if (step === 1) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 01 de 15 · Entrada Fotográfica Guiada</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Fotografar a Peça Original
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1 max-w-3xl">
            Carregue ou capture fotografias em posição plana com régua de centímetros visível. Uma única fotografia não basta para reconstruir costuras internas, forros ou danos ocultos.
          </p>
        </div>

        {/* Guided Capture Bar */}
        <div className="bg-white border border-[#E2E0DA] p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="md:col-span-2 space-y-3">
              {project.sourceGarments.length > 1 && (
                <div>
                  <label htmlFor="photo-garment-select" className="block text-xs font-medium text-[#374151] mb-1">
                    Peça de Origem Associada
                  </label>
                  <select
                    id="photo-garment-select"
                    value={selectedPhotoGarmentId}
                    onChange={(e) => setSelectedPhotoGarmentId(e.target.value)}
                    className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8] text-[#17191C]"
                  >
                    {project.sourceGarments.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label} ({GARMENT_CATEGORY_LABELS[g.category]})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="photo-slot-select" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Ângulo / Vista a Registar
                </label>
                <select
                  id="photo-slot-select"
                  value={selectedSlot}
                  onChange={(e) => setSelectedSlot(e.target.value as PhotoViewSlot)}
                  className="w-full h-10 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8] text-[#17191C]"
                >
                  {ALL_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {PHOTO_SLOT_LABELS[slot].title} {PHOTO_SLOT_LABELS[slot].requiredInModeA ? '(Obrigatória no Modo A)' : ''}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#5B6068] mt-1.5">{PHOTO_SLOT_LABELS[selectedSlot].guide}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] cursor-pointer transition-colors whitespace-nowrap">
                <Upload className="w-4 h-4" />
                <span>{analyzingPhoto ? 'A analisar...' : 'Carregar Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                  aria-label="Carregar fotografia da peça"
                />
              </label>
              <label className="inline-flex items-center justify-center gap-2 h-10 px-3 text-sm font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5 cursor-pointer transition-colors whitespace-nowrap">
                <Camera className="w-4 h-4" />
                <span>Câmara</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                  aria-label="Capturar fotografia com a câmara"
                />
              </label>
            </div>
          </div>

          {uncertainty.missingRequiredViewsPt.length > 0 && (
            <div className="pt-3 border-t border-[#E2E0DA] space-y-1.5">
              <p className="text-xs font-semibold text-[#B45309] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Vistas em falta para reduzir incerteza física:
              </p>
              <ul className="text-xs text-[#4A4F57] space-y-1 pl-5 list-disc">
                {uncertainty.missingRequiredViewsPt.map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Captured Photographs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {project.photos.map((photo) => (
            <div key={photo.id} className="bg-white border border-[#E2E0DA] overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#EAE8E2] relative overflow-hidden">
                {photo.dataUrl ? (
                  <img
                    src={photo.dataUrl}
                    alt={photo.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#5B6068]">
                    Pré-visualização indisponível
                  </div>
                )}
              </div>
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#17191C]">{photo.label}</h3>
                      <p className="text-xs text-[#5B6068] mt-0.5">
                        Vista: {PHOTO_SLOT_LABELS[photo.slot].title} · Proveniência:{' '}
                        {photo.analysis?.provenance === 'confirmed_physical' ? 'Confirmada' : 'Provisória (visual)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          photos: prev.photos.filter((p) => p.id !== photo.id),
                        }), true)
                      }
                      aria-label={`Remover fotografia ${photo.label}`}
                      className="p-1.5 text-[#5B6068] hover:text-[#B91C1C] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {photo.analysis && (
                    <div className="mt-3 pt-3 border-t border-[#E2E0DA] space-y-1.5 text-xs text-[#4A4F57]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-medium text-[#17191C]">Paleta extraída (local):</span>
                        {photo.analysis.dominantColors.map((c, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1.5 font-mono-tabular">
                            <span
                              className="w-3 h-3 border border-black/20 inline-block"
                              style={{ backgroundColor: c.hex }}
                            />
                            {c.namePt} ({Math.round(c.ratio * 100)}%)
                          </span>
                        ))}
                      </div>
                      <p className="font-mono-tabular text-[#5B6068]">
                        Textura detetada: {photo.analysis.detectedTexture} · Contraste riscas: {photo.analysis.stripeContrastRatio} · Confiança: {Math.round(photo.analysis.confidence * 100)}%
                      </p>
                      {photo.analysis.dominantColors[0] && (
                        <button
                          type="button"
                          onClick={() => {
                            const primaryColor = photo.analysis!.dominantColors[0];
                            const secondaryColor = photo.analysis!.dominantColors[1];
                            const targetIsLining = photo.slot === 'interior';
                            onUpdateProject((prev) => ({
                              ...prev,
                              materials: prev.materials.map((m) =>
                                m.sourceGarmentId === photo.sourceGarmentId && m.isLining === targetIsLining
                                  ? {
                                      ...m,
                                      colorHex: primaryColor.hex,
                                      colorNamePt: primaryColor.namePt,
                                      secondaryColorHex: secondaryColor?.hex || m.secondaryColorHex,
                                      textureType: photo.analysis!.detectedTexture,
                                      isDirectionalPrint: photo.analysis!.detectedTexture === 'riscas',
                                    }
                                  : m
                              ),
                            }), true);
                          }}
                          className="mt-1 text-[11px] font-medium text-[#1E3A5F] hover:underline"
                        >
                          Aplicar cor e textura extraídas ao {photo.slot === 'interior' ? 'forro' : 'tecido principal'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#E2E0DA] text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#374151]">
                    <input
                      type="checkbox"
                      checked={photo.hasCalibrationRuler}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          photos: prev.photos.map((p) =>
                            p.id === photo.id ? { ...p, hasCalibrationRuler: e.target.checked } : p
                          ),
                        }), true)
                      }
                    />
                    Régua de calibração visível
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#374151]">
                    <input
                      type="checkbox"
                      checked={photo.hasColorCard}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          photos: prev.photos.map((p) =>
                            p.id === photo.id ? { ...p, hasColorCard: e.target.checked } : p
                          ),
                        }), true)
                      }
                    />
                    Cartão de cor incluído
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- STEP 2: IDENTIFICAR A PEÇA ORIGINAL ---
  if (step === 2) {
    const addSecondSourceGarment = () => {
      const nextIdx = project.sourceGarments.length + 1;
      const newGarmentId = `sg-extra-${Date.now()}`;
      const newMatId = `MAT-00${project.materials.length + 1}`;
      const newGarment: SourceGarment = {
        id: newGarmentId,
        label: `Peça de Origem ${nextIdx} (Adicional)`,
        category: 'calcas',
        condition: 'bom',
        measurementsMm: {
          totalLength: 1020,
          waistWidth: 420,
          hipWidth: 530,
          thighWidth: 320,
          hemWidth: 210,
        },
        measurementsConfirmed: false,
        notes: 'Peça adicional aprovada explicitamente pelo utilizador.',
      };
      const newMat: TextileMaterial = {
        id: newMatId,
        sourceGarmentId: newGarmentId,
        sourceGarmentLabel: newGarment.label,
        originalComponent: 'Tecido principal da peça adicional',
        name: `Tecido da Peça ${nextIdx}`,
        colorHex: '#2F3542',
        colorNamePt: 'Cinzento Antracite',
        textureType: 'liso',
        construction: 'tecido_plano',
        composition: 'A confirmar pelo utilizador',
        compositionConfirmed: false,
        weightGsm: 220,
        thicknessMm: 0.8,
        stretchPercent: 0,
        stretchDirection: 'nenhuma',
        drape: 'medio',
        grainDirection: 'vertical',
        hasNap: false,
        isDirectionalPrint: false,
        printRepeatMm: 0,
        isLining: false,
        allowVisibleReuse: true,
        confidence: 0.75,
      };
      onUpdateProject((prev) => ({
        ...prev,
        sourceGarments: [...prev.sourceGarments, newGarment],
        materials: [...prev.materials, newMat],
      }), false);
    };

    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 02 de 15 · Identificação Universal e Modo de Reconstrução</p>
            <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
              Identificar a Peça Original
            </h2>
            <p className="text-sm text-[#4A4F57] mt-1">
              Selecione a categoria real de cada peça de origem (pode combinar múltiplas peças num único projeto) e escolha o modo físico de reconstrução.
            </p>
          </div>
          <button
            type="button"
            onClick={addSecondSourceGarment}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Adicionar Outra Peça de Origem
          </button>
        </div>

        {/* Reconstruction Mode Selector */}
        <div className="bg-white border border-[#E2E0DA] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#17191C]">Modo de Reconstrução Geométrica</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                {
                  id: 'mode_a_assembled' as ReconstructionMode,
                  title: 'Modo A — Peça Ainda Montada',
                  desc: 'Estima painéis a partir de fotografias e medidas externas. Classifica todas as dimensões como provisórias e aplica margem de segurança de 18 mm por bordo.',
                },
                {
                  id: 'mode_b_disassembled' as ReconstructionMode,
                  title: 'Modo B — Peça Fisicamente Desmontada',
                  desc: 'Maior precisão geométrica: os painéis já foram descosidos e medidos individualmente (perda reduzida para 5 mm de acerto).',
                },
              ]
            ).map((opt) => {
              const active = project.reconstructionMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({ ...prev, reconstructionMode: opt.id }), true)
                  }
                  className={`text-left p-4 border transition-colors ${
                    active
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.04]'
                      : 'border-[#E2E0DA] bg-[#FBFAF8] hover:border-[#B5B2A8]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#17191C]">{opt.title}</p>
                  <p className="text-xs text-[#4A4F57] mt-1 leading-relaxed">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Source Garments List */}
        <div className="space-y-4">
          {project.sourceGarments.map((sg, idx) => (
            <div key={sg.id} className="bg-white border border-[#E2E0DA] p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-[#17191C]">
                  Peça de Origem {idx + 1}
                </h3>
                {project.sourceGarments.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        sourceGarments: prev.sourceGarments.filter((g) => g.id !== sg.id),
                        materials: prev.materials.filter((m) => m.sourceGarmentId !== sg.id),
                        panels: prev.panels.filter((p) => p.sourceGarmentId !== sg.id),
                      }), true)
                    }
                    className="text-xs text-[#B91C1C] hover:underline"
                  >
                    Remover peça adicional
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor={`sg-label-${sg.id}`} className="block text-xs font-medium text-[#374151] mb-1">
                    Designação da Peça
                  </label>
                  <input
                    id={`sg-label-${sg.id}`}
                    type="text"
                    value={sg.label}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        sourceGarments: prev.sourceGarments.map((g) =>
                          g.id === sg.id ? { ...g, label: e.target.value } : g
                        ),
                      }))
                    }
                    className="w-full h-10 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
                  />
                </div>
                <div>
                  <label htmlFor={`sg-cat-${sg.id}`} className="block text-xs font-medium text-[#374151] mb-1">
                    Categoria Original
                  </label>
                  <select
                    id={`sg-cat-${sg.id}`}
                    value={sg.category}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        sourceGarments: prev.sourceGarments.map((g) =>
                          g.id === sg.id ? { ...g, category: e.target.value as GarmentCategory } : g
                        ),
                      }))
                    }
                    className="w-full h-10 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
                  >
                    {ALL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {GARMENT_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`sg-cond-${sg.id}`} className="block text-xs font-medium text-[#374151] mb-1">
                    Estado Físico
                  </label>
                  <select
                    id={`sg-cond-${sg.id}`}
                    value={sg.condition}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        sourceGarments: prev.sourceGarments.map((g) =>
                          g.id === sg.id ? { ...g, condition: e.target.value as SourceGarment['condition'] } : g
                        ),
                      }))
                    }
                    className="w-full h-10 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
                  >
                    <option value="excelente">Excelente (sem desgaste)</option>
                    <option value="bom">Bom (desgaste mínimo)</option>
                    <option value="desgaste_moderado">Desgaste moderado (excluir zonas)</option>
                    <option value="danificado">Danificado (manchas / rasgões)</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- STEP 3: CONFIRMAR AS MEDIDAS DA PEÇA ORIGINAL ---
  if (step === 3) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 03 de 15 · Levantamento Métrico da Peça Original</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Confirmar as Medidas da Peça Original
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1">
            Introduza as medidas planas em centímetros (cm). O motor geométrico converte automaticamente para milímetros (mm) com rigor exato.
          </p>
        </div>

        {project.sourceGarments.map((sg) => {
          const fields = getSourceMeasurementFields(sg.category);
          return (
            <div key={sg.id} className="bg-white border border-[#E2E0DA] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E0DA] pb-3">
                <div>
                  <h3 className="text-base font-semibold text-[#17191C]">{sg.label}</h3>
                  <p className="text-xs text-[#5B6068]">
                    Categoria: {GARMENT_CATEGORY_LABELS[sg.category]} · Questionário adaptado à peça
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#17191C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sg.measurementsConfirmed}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        sourceGarments: prev.sourceGarments.map((g) =>
                          g.id === sg.id ? { ...g, measurementsConfirmed: e.target.checked } : g
                        ),
                      }), true)
                    }
                  />
                  Confirmo fisicamente estas medidas com fita métrica
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {fields.map((field) => {
                  const currentMm = sg.measurementsMm[field.key] ?? cmToMm(field.defaultCm);
                  return (
                    <div key={field.key} className="space-y-1">
                      <label htmlFor={`m-${sg.id}-${field.key}`} className="block text-xs font-medium text-[#17191C]">
                        {field.labelPt} (cm)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`m-${sg.id}-${field.key}`}
                          type="number"
                          step="0.5"
                          min="0"
                          max="250"
                          value={mmToCm(currentMm)}
                          onChange={(e) => {
                            const cm = Number(e.target.value);
                            if (Number.isNaN(cm)) return;
                            onUpdateProject((prev) => ({
                              ...prev,
                              sourceGarments: prev.sourceGarments.map((g) =>
                                g.id === sg.id
                                  ? {
                                      ...g,
                                      measurementsMm: {
                                        ...g.measurementsMm,
                                        [field.key]: cmToMm(cm),
                                      },
                                    }
                                  : g
                              ),
                            }));
                          }}
                          className="w-full h-9 px-3 text-sm font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                        />
                        <span className="text-xs font-mono-tabular text-[#5B6068] whitespace-nowrap">
                          {currentMm} mm
                        </span>
                      </div>
                      <p className="text-[11px] text-[#5B6068]">{field.guidePt}</p>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onReconstructPanels}
                  className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors"
                >
                  Recalcular Painéis com Estas Medidas
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // --- STEP 4: IDENTIFICAR OS TECIDOS, MATERIAIS E AVIAMENTOS ---
  if (step === 4) {
    const handleAddMaterial = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newMatName.trim()) return;
      const sg = project.sourceGarments[0];
      const nextId = `MAT-${String(project.materials.length + 1).padStart(3, '0')}`;
      const mat: TextileMaterial = {
        id: nextId,
        sourceGarmentId: sg.id,
        sourceGarmentLabel: sg.label,
        originalComponent: newMatIsLining ? 'Forro / Interior' : 'Tecido exterior registado',
        name: newMatName.trim(),
        colorHex: newMatColorHex,
        colorNamePt: newMatColorName.trim() || 'Cor Registada',
        textureType: newMatTexture,
        construction: newMatConstruction,
        composition: 'A confirmar',
        compositionConfirmed: false,
        weightGsm: newMatIsLining ? 110 : 230,
        thicknessMm: newMatIsLining ? 0.35 : 0.9,
        stretchPercent: newMatConstruction === 'malha' ? 25 : 0,
        stretchDirection: newMatConstruction === 'malha' ? 'horizontal' : 'nenhuma',
        drape: newMatIsLining ? 'fluido' : 'medio',
        grainDirection: 'vertical',
        hasNap: false,
        isDirectionalPrint: newMatTexture === 'riscas' || newMatTexture === 'floral',
        printRepeatMm: newMatTexture === 'riscas' ? 14 : 0,
        isLining: newMatIsLining,
        allowVisibleReuse: !newMatIsLining,
        confidence: 0.9,
      };
      onUpdateProject((prev) => ({
        ...prev,
        materials: [...prev.materials, mat],
      }), true);
      setNewMatName('');
    };

    const handleAddAccessory = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newAccName.trim()) return;
      const acc: HardwareAccessory = {
        id: `acc-${Date.now()}`,
        name: newAccName.trim(),
        type: 'botao',
        origin: newAccOrigin,
        sourceGarmentId: newAccOrigin === 'recovered' ? project.sourceGarments[0]?.id : undefined,
        quantity: Math.max(1, newAccQty),
        colorName: 'Conforme peça',
        reusable: newAccOrigin === 'recovered',
      };
      onUpdateProject((prev) => ({
        ...prev,
        accessories: [...prev.accessories, acc],
      }));
      setNewAccName('');
    };

    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 04 de 15 · Inventário de Conservação Absoluta</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Tecidos, Materiais e Aviamentos
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1 max-w-3xl">
            Regra central: cada tecido mantém identidade, cor e textura independentes. O sistema nunca inventa cores, estampados ou tecidos fora deste inventário.
          </p>
        </div>

        {/* Material Inventory Table */}
        <div className="space-y-4">
          {project.materials.map((mat) => (
            <div key={mat.id} className="bg-white border border-[#E2E0DA] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className="w-11 h-11 border border-[#17191C]/20 shrink-0"
                    style={{ backgroundColor: mat.colorHex }}
                    aria-label={`Amostra cromática ${mat.colorNamePt}`}
                  />
                  <div>
                    <p className="text-xs font-mono-tabular text-[#5B6068]">
                      {mat.id} · Origem: {mat.sourceGarmentLabel} · {mat.originalComponent}
                    </p>
                    <h3 className="text-base font-semibold text-[#17191C]">{mat.name}</h3>
                    <p className="text-xs text-[#4A4F57] mt-0.5">
                      Cor real: {mat.colorNamePt} ({mat.colorHex}) · Padrão: {mat.textureType} · Estrutura: {mat.construction}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-[#1E3A5F]">
                  {mat.isLining ? 'Forro / Interior' : 'Tecido Exterior'}
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-[#E2E0DA] text-xs">
                <div>
                  <label htmlFor={`comp-${mat.id}`} className="block text-[#5B6068] mb-1">
                    Composição Fibrosa
                  </label>
                  <input
                    id={`comp-${mat.id}`}
                    type="text"
                    value={mat.composition}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        materials: prev.materials.map((m) =>
                          m.id === mat.id ? { ...m, composition: e.target.value } : m
                        ),
                      }))
                    }
                    className="w-full h-8 px-2 bg-[#FBFAF8] border border-[#D4D1C8]"
                  />
                </div>
                <div>
                  <label htmlFor={`stretch-${mat.id}`} className="block text-[#5B6068] mb-1">
                    Elasticidade (%)
                  </label>
                  <input
                    id={`stretch-${mat.id}`}
                    type="number"
                    min="0"
                    max="80"
                    value={mat.stretchPercent}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        materials: prev.materials.map((m) =>
                          m.id === mat.id ? { ...m, stretchPercent: Number(e.target.value) || 0 } : m
                        ),
                      }), true)
                    }
                    className="w-full h-8 px-2 font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                  />
                </div>
                <div>
                  <label htmlFor={`repeat-${mat.id}`} className="block text-[#5B6068] mb-1">
                    Repetição Padrão (mm)
                  </label>
                  <input
                    id={`repeat-${mat.id}`}
                    type="number"
                    min="0"
                    max="200"
                    value={mat.printRepeatMm}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        materials: prev.materials.map((m) =>
                          m.id === mat.id ? { ...m, printRepeatMm: Number(e.target.value) || 0 } : m
                        ),
                      }), true)
                    }
                    className="w-full h-8 px-2 font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                  />
                </div>
                <div>
                  <label htmlFor={`tex-${mat.id}`} className="block text-[#5B6068] mb-1">
                    Textura / Padrão Real
                  </label>
                  <select
                    id={`tex-${mat.id}`}
                    value={mat.textureType}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        materials: prev.materials.map((m) =>
                          m.id === mat.id ? { ...m, textureType: e.target.value as TexturePatternType } : m
                        ),
                      }), true)
                    }
                    className="w-full h-8 px-2 bg-[#FBFAF8] border border-[#D4D1C8]"
                  >
                    <option value="liso">Liso</option>
                    <option value="riscas">Riscas</option>
                    <option value="xadrez">Xadrez</option>
                    <option value="floral">Floral</option>
                    <option value="espinha">Espinha</option>
                    <option value="texturado">Texturado</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-[#374151]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mat.compositionConfirmed}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        materials: prev.materials.map((m) =>
                          m.id === mat.id ? { ...m, compositionConfirmed: e.target.checked } : m
                        ),
                      }), true)
                    }
                  />
                  Composição confirmada fisicamente
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mat.hasNap}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        materials: prev.materials.map((m) =>
                          m.id === mat.id ? { ...m, hasNap: e.target.checked } : m
                        ),
                      }), true)
                    }
                  />
                  Tem pelo / sentido único (bloqueia rotação 180°)
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mat.isDirectionalPrint}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        materials: prev.materials.map((m) =>
                          m.id === mat.id ? { ...m, isDirectionalPrint: e.target.checked } : m
                        ),
                      }), true)
                    }
                  />
                  Padrão direcional
                </label>
                {mat.isLining && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-[#1E3A5F]">
                    <input
                      type="checkbox"
                      checked={mat.allowVisibleReuse}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          materials: prev.materials.map((m) =>
                            m.id === mat.id ? { ...m, allowVisibleReuse: e.target.checked } : m
                          ),
                        }), true)
                      }
                    />
                    Autorizar reutilização deste forro em zonas visíveis
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add Material from existing source garment */}
        <form onSubmit={handleAddMaterial} className="bg-white border border-[#E2E0DA] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#17191C]">
            Registar Outro Material Identificado na Peça Original
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="lg:col-span-2">
              <label htmlFor="new-mat-name" className="block text-xs text-[#5B6068] mb-1">Nome do Tecido</label>
              <input
                id="new-mat-name"
                type="text"
                placeholder="Ex.: Forro de bolsos preto"
                value={newMatName}
                onChange={(e) => setNewMatName(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              />
            </div>
            <div>
              <label htmlFor="new-mat-color" className="block text-xs text-[#5B6068] mb-1">Cor Real</label>
              <div className="flex items-center gap-2">
                <input
                  id="new-mat-color"
                  type="color"
                  value={newMatColorHex}
                  onChange={(e) => setNewMatColorHex(e.target.value)}
                  className="w-9 h-9 border border-[#D4D1C8] p-0.5 bg-white"
                />
                <input
                  type="text"
                  aria-label="Nome da cor em português"
                  value={newMatColorName}
                  onChange={(e) => setNewMatColorName(e.target.value)}
                  className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="new-mat-tex" className="block text-xs text-[#5B6068] mb-1">Padrão</label>
              <select
                id="new-mat-tex"
                value={newMatTexture}
                onChange={(e) => setNewMatTexture(e.target.value as TexturePatternType)}
                className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                <option value="liso">Liso</option>
                <option value="riscas">Riscas</option>
                <option value="xadrez">Xadrez</option>
                <option value="floral">Floral</option>
                <option value="texturado">Texturado</option>
              </select>
            </div>
            <button
              type="submit"
              className="h-9 px-4 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] whitespace-nowrap"
            >
              Adicionar Material
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#4A4F57] cursor-pointer">
            <input
              type="checkbox"
              checked={newMatIsLining}
              onChange={(e) => setNewMatIsLining(e.target.checked)}
            />
            Trata-se de um forro ou tecido interior
          </label>
        </form>

        {/* Hardware & Accessories (Strictly Separated: Recovered vs Additional Required) */}
        <div className="bg-white border border-[#E2E0DA] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#17191C]">
            Aviamentos e Ferragens (Distinção Obrigatória)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-xs font-semibold text-[#166534] mb-2">
                A. Recuperados da Peça Original
              </h4>
              <div className="divide-y divide-[#E2E0DA] border-t border-b border-[#E2E0DA]">
                {project.accessories.filter((a) => a.origin === 'recovered').map((acc) => (
                  <div key={acc.id} className="py-2 flex items-center justify-between text-xs">
                    <span>
                      <strong className="font-mono-tabular">{acc.quantity}×</strong> {acc.name} · {acc.colorName}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          accessories: prev.accessories.filter((x) => x.id !== acc.id),
                        }))
                      }
                      aria-label={`Remover aviamento ${acc.name}`}
                      className="text-[#5B6068] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#B45309] mb-2">
                B. Adicionais a Adquirir / Fornecer
              </h4>
              <div className="divide-y divide-[#E2E0DA] border-t border-b border-[#E2E0DA]">
                {project.accessories.filter((a) => a.origin === 'additional_required').map((acc) => (
                  <div key={acc.id} className="py-2 flex items-center justify-between text-xs">
                    <span>
                      <strong className="font-mono-tabular">{acc.quantity}×</strong> {acc.name} · {acc.colorName}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          accessories: prev.accessories.filter((x) => x.id !== acc.id),
                        }))
                      }
                      aria-label={`Remover aviamento ${acc.name}`}
                      className="text-[#5B6068] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={handleAddAccessory} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 items-end">
            <div className="sm:col-span-2">
              <label htmlFor="acc-name" className="block text-xs text-[#5B6068] mb-1">Novo Aviamento Não-Têxtil</label>
              <input
                id="acc-name"
                type="text"
                placeholder="Ex.: Fecho éclair invisível 25 cm"
                value={newAccName}
                onChange={(e) => setNewAccName(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              />
            </div>
            <div>
              <label htmlFor="acc-origin" className="block text-xs text-[#5B6068] mb-1">Origem</label>
              <select
                id="acc-origin"
                value={newAccOrigin}
                onChange={(e) => setNewAccOrigin(e.target.value as 'recovered' | 'additional_required')}
                className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                <option value="recovered">Recuperado da peça</option>
                <option value="additional_required">Adicional a adquirir</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                aria-label="Quantidade de aviamentos"
                min="1"
                max="50"
                value={newAccQty}
                onChange={(e) => setNewAccQty(Number(e.target.value) || 1)}
                className="w-16 h-9 px-2 text-sm font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
              />
              <button
                type="submit"
                className="flex-1 h-9 px-3 text-xs font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5 whitespace-nowrap"
              >
                Registar
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // --- STEP 5: RECONSTRUIR DIGITALMENTE A PEÇA ---
  if (step === 5) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 05 de 15 · Deconstrução Digital de Componentes</p>
            <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
              Reconstrução Digital da Peça
            </h2>
            <p className="text-sm text-[#4A4F57] mt-1">
              Cada componente original é reconstruído como um painel independente com margens de perda por descosimento. Pode corrigir manualmente qualquer dimensão após medição real.
            </p>
          </div>
          <button
            type="button"
            onClick={onReconstructPanels}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] whitespace-nowrap shrink-0"
          >
            <Layers className="w-4 h-4" />
            Reconstruir Painéis
          </button>
        </div>

        {uncertainty.warningsPt.length > 0 && (
          <div className="bg-white border border-[#E2E0DA] p-4 space-y-1.5">
            <p className="text-xs font-semibold text-[#B45309] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Avisos de Incerteza Física e Proveniência
            </p>
            <ul className="text-xs text-[#4A4F57] space-y-1 pl-5 list-disc">
              {uncertainty.warningsPt.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="bg-white border border-[#E2E0DA] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
                <th className="py-3 px-4 font-medium">Painel Reconstruído</th>
                <th className="py-3 px-4 font-medium">Material</th>
                <th className="py-3 px-4 font-medium text-right">Largura Útil (cm)</th>
                <th className="py-3 px-4 font-medium text-right">Altura Útil (cm)</th>
                <th className="py-3 px-4 font-medium text-right">Perda/Bordo</th>
                <th className="py-3 px-4 font-medium">Proveniência</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E0DA] text-sm">
              {project.panels.map((panel) => {
                const mat = project.materials.find((m) => m.id === panel.materialId);
                return (
                  <tr key={panel.id} className="hover:bg-[#FBFAF8]">
                    <td className="py-3 px-4 font-medium text-[#17191C]">{panel.name}</td>
                    <td className="py-3 px-4 text-xs text-[#4A4F57]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-3 h-3 border border-black/20 inline-block shrink-0"
                          style={{ backgroundColor: mat?.colorHex || '#ccc' }}
                        />
                        {mat?.name || panel.materialId}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-right">
                      <input
                        type="number"
                        step="0.5"
                        aria-label={`Largura útil em cm do painel ${panel.name}`}
                        value={mmToCm(panel.usableWidthMm)}
                        onChange={(e) => {
                          const newW = Math.max(40, cmToMm(Number(e.target.value) || 4));
                          onUpdateProject((prev) => ({
                            ...prev,
                            panels: prev.panels.map((p) =>
                              p.id === panel.id
                                ? {
                                    ...p,
                                    usableWidthMm: newW,
                                    grossWidthMm: newW + p.disassemblyLossMm * 2,
                                    polygonMm: rectToPolygon(0, 0, newW, p.usableHeightMm),
                                    manuallyAdjusted: true,
                                    provenance: 'measured_panel',
                                  }
                                : p
                            ),
                          }), true);
                        }}
                        className="w-20 h-8 px-2 text-right font-mono-tabular text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                      />
                    </td>
                    <td className="py-2 px-4 text-right">
                      <input
                        type="number"
                        step="0.5"
                        aria-label={`Altura útil em cm do painel ${panel.name}`}
                        value={mmToCm(panel.usableHeightMm)}
                        onChange={(e) => {
                          const newH = Math.max(40, cmToMm(Number(e.target.value) || 4));
                          onUpdateProject((prev) => ({
                            ...prev,
                            panels: prev.panels.map((p) =>
                              p.id === panel.id
                                ? {
                                    ...p,
                                    usableHeightMm: newH,
                                    grossHeightMm: newH + p.disassemblyLossMm * 2,
                                    polygonMm: rectToPolygon(0, 0, p.usableWidthMm, newH),
                                    manuallyAdjusted: true,
                                    provenance: 'measured_panel',
                                  }
                                : p
                            ),
                          }), true);
                        }}
                        className="w-20 h-8 px-2 text-right font-mono-tabular text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs text-[#5B6068]">
                      {panel.disassemblyLossMm} mm
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={panel.provenance === 'measured_panel' ? 'text-[#166534] font-medium' : 'text-[#B45309]'}>
                        {panel.provenance === 'measured_panel' ? 'Confirmado / Medido' : 'Provisório (Modo A)'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // --- STEP 6: IDENTIFICAR O TECIDO EFETIVAMENTE RECUPERÁVEL (Defeitos + Emendas) ---
  const handleAddDefect = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = defectPanelId || project.panels[0]?.id;
    if (!targetId) return;
    const def: RectMm = {
      id: `def-${Date.now()}`,
      label: defectLabel.trim() || 'Dano marcado',
      x: Math.max(0, cmToMm(defectXcm)),
      y: Math.max(0, cmToMm(defectYcm)),
      width: Math.max(20, cmToMm(defectWcm)),
      height: Math.max(20, cmToMm(defectHcm)),
      severity: defectSeverity,
    };
    onUpdateProject((prev) => ({
      ...prev,
      panels: prev.panels.map((p) =>
        p.id === targetId ? { ...p, defects: [...p.defects, def] } : p
      ),
    }), true);
  };

  const handleCreatePiecing = (e: React.FormEvent) => {
    e.preventDefault();
    setPiecingError(null);
    const panelA = project.panels.find((p) => p.id === pieceAId);
    const panelB = project.panels.find((p) => p.id === pieceBId);
    if (!panelA || !panelB) {
      setPiecingError('Selecione dois painéis existentes.');
      return;
    }
    const result = createPiecedPanel(panelA, panelB, piecingSeamMm, piecingOrientation);
    if (result.errorPt || !result.panel) {
      setPiecingError(result.errorPt || 'Não foi possível criar a emenda.');
      return;
    }
    const created = result.panel;
    onUpdateProject((prev) => ({
      ...prev,
      panels: [...prev.panels, created],
    }), true);
  };

  const totalNetAreaM2 =
    project.panels.reduce((sum, p) => sum + computePanelRecoveryMetrics(p).netRecoverableAreaMm2, 0) /
    1_000_000;
  const totalDefectAreaCm2 =
    project.panels.reduce((sum, p) => sum + computePanelRecoveryMetrics(p).defectAreaMm2, 0) / 100;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E0DA] pb-4">
        <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 06 de 15 · Área Líquida, Exclusão de Danos e Emendas</p>
        <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
          Tecido Efetivamente Recuperável
        </h2>
        <p className="text-sm text-[#4A4F57] mt-1">
          Os painéis permanecem geometricamente separados. Marque zonas danificadas para exclusão obrigatória ou crie emendas (piecing) com costura explícita entre painéis do mesmo tecido.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-[#E2E0DA] p-5">
        <div>
          <p className="text-xs text-[#5B6068]">Painéis Recuperáveis Ativos</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            {project.panels.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5B6068]">Área Líquida Recuperável</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#1E3A5F] mt-1">
            {totalNetAreaM2.toFixed(2)} m²
          </p>
        </div>
        <div>
          <p className="text-xs text-[#5B6068]">Zonas Danificadas Excluídas</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#B91C1C] mt-1">
            {totalDefectAreaCm2.toFixed(0)} cm²
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Defect Exclusion Tool */}
        <form onSubmit={handleAddDefect} className="bg-white border border-[#E2E0DA] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#17191C]">
            Marcar Zona Danificada a Excluir
          </h3>
          <div className="space-y-3">
            <div>
              <label htmlFor="def-panel" className="block text-xs text-[#5B6068] mb-1">Painel Afetado</label>
              <select
                id="def-panel"
                value={defectPanelId}
                onChange={(e) => setDefectPanelId(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                {project.panels.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="def-label" className="block text-xs text-[#5B6068] mb-1">Descrição</label>
                <input
                  id="def-label"
                  type="text"
                  value={defectLabel}
                  onChange={(e) => setDefectLabel(e.target.value)}
                  className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
              <div>
                <label htmlFor="def-sev" className="block text-xs text-[#5B6068] mb-1">Tipo de Dano</label>
                <select
                  id="def-sev"
                  value={defectSeverity}
                  onChange={(e) => setDefectSeverity(e.target.value as RectMm['severity'])}
                  className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                >
                  <option value="desgaste">Desgaste / Fricção</option>
                  <option value="mancha">Mancha Permanente</option>
                  <option value="rasgao">Rasgão</option>
                  <option value="furo">Furo / Queimadura</option>
                  <option value="costura_densa">Costura / Bolso Denso</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="def-x" className="block text-xs text-[#5B6068] mb-1">Pos. X (cm)</label>
                <input
                  id="def-x"
                  type="number"
                  step="0.5"
                  min="0"
                  max="120"
                  value={defectXcm}
                  onChange={(e) => setDefectXcm(Number(e.target.value) || 0)}
                  className="w-full h-9 px-2 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
              <div>
                <label htmlFor="def-y" className="block text-xs text-[#5B6068] mb-1">Pos. Y (cm)</label>
                <input
                  id="def-y"
                  type="number"
                  step="0.5"
                  min="0"
                  max="150"
                  value={defectYcm}
                  onChange={(e) => setDefectYcm(Number(e.target.value) || 0)}
                  className="w-full h-9 px-2 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
              <div>
                <label htmlFor="def-w" className="block text-xs text-[#5B6068] mb-1">Largura (cm)</label>
                <input
                  id="def-w"
                  type="number"
                  min="2"
                  max="50"
                  value={defectWcm}
                  onChange={(e) => setDefectWcm(Number(e.target.value) || 4)}
                  className="w-full h-9 px-2 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
              <div>
                <label htmlFor="def-h" className="block text-xs text-[#5B6068] mb-1">Altura (cm)</label>
                <input
                  id="def-h"
                  type="number"
                  min="2"
                  max="50"
                  value={defectHcm}
                  onChange={(e) => setDefectHcm(Number(e.target.value) || 4)}
                  className="w-full h-9 px-2 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#B91C1C] text-white hover:bg-[#991B1B]"
            >
              Excluir Zona Danificada
            </button>
          </div>

          <div className="pt-3 border-t border-[#E2E0DA] space-y-1.5">
            {project.panels.flatMap((p) =>
              p.defects.map((d) => (
                <div key={d.id} className="flex items-center justify-between text-xs text-[#4A4F57]">
                  <span>
                    <strong className="text-[#B91C1C]">{d.label}</strong> em {p.name} ({mmToCm(d.width)}×{mmToCm(d.height)} cm)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        panels: prev.panels.map((pan) =>
                          pan.id === p.id
                            ? { ...pan, defects: pan.defects.filter((x) => x.id !== d.id) }
                            : pan
                        ),
                      }), true)
                    }
                    className="text-[#5B6068] hover:text-[#17191C] underline"
                  >
                    Remover
                  </button>
                </div>
              ))
            )}
          </div>
        </form>

        {/* Validated Piecing (Emendas) Tool */}
        <form onSubmit={handleCreatePiecing} className="bg-white border border-[#E2E0DA] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#17191C] flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#1E3A5F]" />
            Emenda Estrutural Aprovada (Piecing)
          </h3>
          <p className="text-xs text-[#4A4F57]">
            Una dois painéis do mesmo material com costura de 15 mm (descontada automaticamente) para obter largura suficiente para moldes maiores.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="piecing-a" className="block text-xs text-[#5B6068] mb-1">Painel A</label>
              <select
                id="piecing-a"
                value={pieceAId}
                onChange={(e) => setPieceAId(e.target.value)}
                className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                {project.panels.filter((p) => !p.isPieced).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="piecing-b" className="block text-xs text-[#5B6068] mb-1">Painel B</label>
              <select
                id="piecing-b"
                value={pieceBId}
                onChange={(e) => setPieceBId(e.target.value)}
                className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                {project.panels.filter((p) => !p.isPieced).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="piecing-orient" className="block text-xs text-[#5B6068] mb-1">Sentido da Emenda</label>
              <select
                id="piecing-orient"
                value={piecingOrientation}
                onChange={(e) => setPiecingOrientation(e.target.value as 'horizontal' | 'vertical')}
                className="w-full h-9 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                <option value="horizontal">Unir em largura (lado a lado)</option>
                <option value="vertical">Unir em altura (comprimento)</option>
              </select>
            </div>
            <div>
              <label htmlFor="piecing-sa" className="block text-xs text-[#5B6068] mb-1">Margem de Costura (mm)</label>
              <select
                id="piecing-sa"
                value={piecingSeamMm}
                onChange={(e) => setPiecingSeamMm(Number(e.target.value))}
                className="w-full h-9 px-2 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                <option value={10}>10 mm</option>
                <option value={15}>15 mm (padrão)</option>
                <option value={20}>20 mm (reforçada)</option>
              </select>
            </div>
          </div>
          {piecingError && (
            <p className="text-xs text-[#B91C1C] font-medium">{piecingError}</p>
          )}
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
          >
            Aprovar e Criar Emenda (Costura {piecingSeamMm} mm)
          </button>

          {project.panels.some((p) => p.isPieced) && (
            <div className="pt-3 border-t border-[#E2E0DA] space-y-1.5">
              {project.panels
                .filter((p) => p.isPieced)
                .map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs text-[#166534]">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {p.name} ({mmToCm(p.usableWidthMm)} × {mmToCm(p.usableHeightMm)} cm úteis)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          panels: prev.panels.filter((x) => x.id !== p.id),
                        }), true)
                      }
                      className="text-[#5B6068] hover:text-[#B91C1C] underline"
                    >
                      Desfazer
                    </button>
                  </div>
                ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
