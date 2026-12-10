import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  Printer,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  ClosureType,
  FitPreference,
  GarmentCategory,
  GarmentLength,
  GarmentSilhouette,
  NecklineType,
  OutcomeMaturityLevel,
  SleeveType,
  StandardSize,
  TransformationOutcomeRecord,
  TransformationProjectState,
} from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';
import {
  calculateEaseMm,
  cmToMm,
  getRelevantBodyFields,
  getStandardBodyMeasurementsMm,
  mmToCm,
} from '../engines/sizingAndGrading';
import { generateMaterialAwareProposals } from '../engines/creativeIntelligence';
import {
  buildCuttingLayoutSvgString,
  buildPatternDxfString,
  buildPatternSvgString,
  buildProjectDossierJsonString,
  exportTiledPatternPdf,
  triggerTextDownload,
} from '../engines/productionExport';
import { polygonPerimeterMm } from '../engines/geometry';
import type { SavedBodyProfile } from '../services/projectPersistence';
import {
  MaterialPreservingGarmentPreview,
  NestingLayoutCanvas,
  PatternBlueprintViewer,
} from './CadVisualizers';

interface Props {
  project: TransformationProjectState;
  step: number;
  onUpdateProject: (updater: (prev: TransformationProjectState) => TransformationProjectState, recalculate?: boolean) => void;
  onGenerateProposals: () => void;
  onSelectProposal: (designId: string) => void;
  onApproveProject: () => void;
  onRecordOutcome: (record: Omit<TransformationOutcomeRecord, 'id' | 'recordedAt' | 'eligibleForTrustedDataset'>) => void;
  trainingConsentGlobal: boolean;
  bodyProfiles: SavedBodyProfile[];
  onApplyBodyProfile: (profile: SavedBodyProfile) => void;
}

const TARGET_CATEGORIES = Object.keys(GARMENT_CATEGORY_LABELS) as GarmentCategory[];
const STANDARD_SIZES: Exclude<StandardSize, 'CUSTOM'>[] = [
  'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL',
];

const FIT_LABELS: Record<FitPreference, { label: string; desc: string }> = {
  negative: { label: 'Negativa (Malhas)', desc: 'Apenas para malhas elásticas' },
  close: { label: 'Justa', desc: 'Contorno próximo ao corpo' },
  regular: { label: 'Regular', desc: 'Equilíbrio clássico de alfaiataria' },
  relaxed: { label: 'Solta', desc: 'Maior liberdade de movimentos' },
  oversized: { label: 'Ampla (Oversized)', desc: 'Volume arquitetural generoso' },
};

export function StudioStepsDesignProduction({
  project,
  step,
  onUpdateProject,
  onGenerateProposals,
  onSelectProposal,
  onApproveProject,
  onRecordOutcome,
  trainingConsentGlobal,
  bodyProfiles,
  onApplyBodyProfile,
}: Props) {
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(
    project.patterns[0]?.id || null
  );
  const [outcomeMaturity, setOutcomeMaturity] = useState<OutcomeMaturityLevel>('physically_manufactured');
  const [outcomeCuttingOk, setOutcomeCuttingOk] = useState(true);
  const [outcomeSewingOk, setOutcomeSewingOk] = useState(true);
  const [outcomeFitScore, setOutcomeFitScore] = useState(5);
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [outcomeSavedMsg, setOutcomeSavedMsg] = useState<string | null>(null);

  const selectedDesign =
    project.designOptions.find((d) => d.id === project.selectedDesignId) ||
    project.designOptions[0];
  const primaryMat = project.materials.find((m) => !m.isLining) || project.materials[0];
  const hasCloseUp = project.photos.some((p) => p.slot === 'tecido_closeup');

  // --- STEP 7: ESCOLHER O NOVO TIPO DE PEÇA ---
  if (step === 7) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 07 de 15 · Seleção Livre da Peça Alvo</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Escolher o Novo Tipo de Peça
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1">
            Sem restrições a combinações pré-definidas: transforme qualquer peça original em qualquer categoria alvo, sempre sujeita à viabilidade real do tecido disponível.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {TARGET_CATEGORIES.map((cat) => {
            const active = project.targetCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({ ...prev, targetCategory: cat }), true)
                }
                className={`p-4 text-left border transition-colors ${
                  active
                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                    : 'border-[#E2E0DA] bg-white text-[#17191C] hover:border-[#1E3A5F]/50'
                }`}
              >
                <p className="text-sm font-semibold">{GARMENT_CATEGORY_LABELS[cat]}</p>
                <p className={`text-xs mt-1 ${active ? 'text-white/80' : 'text-[#5B6068]'}`}>
                  {cat === 'conjunto_duas_pecas'
                    ? 'Valida top + saia completos'
                    : 'Moldes paramétricos dedicados'}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // --- STEP 8: ESCOLHER O TAMANHO OU MEDIDAS PERSONALIZADAS ---
  if (step === 8) {
    const relevantFields = getRelevantBodyFields(project.targetCategory);
    const ease = primaryMat
      ? calculateEaseMm({
          targetCategory: project.targetCategory,
          fit: project.fitPreference,
          fabricConstruction: primaryMat.construction,
          stretchPercent: primaryMat.stretchPercent,
        })
      : null;

    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 08 de 15 · Antropometria, Tamanhos e Folgas (Ease)</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Tamanho ou Medidas Personalizadas
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1">
            Cada mudança de tamanho recalcula de raiz a graduação diferencial, a compatibilidade das costuras e o encaixe real nos tecidos. O sistema nunca reduz silenciosamente o tamanho pedido.
          </p>
        </div>

        {/* Standard vs Made-to-Measure Switch */}
        <div className="bg-white border border-[#E2E0DA] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex border border-[#D4D1C8] bg-[#FBFAF8] p-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    sizeMode: 'standard',
                    standardSize: prev.standardSize === 'CUSTOM' ? 'M' : prev.standardSize,
                    bodyMeasurementsMm: getStandardBodyMeasurementsMm(
                      prev.standardSize === 'CUSTOM' ? 'M' : prev.standardSize
                    ),
                  }), true)
                }
                className={`px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  project.sizeMode === 'standard'
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#4A4F57] hover:text-[#17191C]'
                }`}
              >
                Tabela Europeia (ISO 8559)
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    sizeMode: 'made_to_measure',
                    standardSize: 'CUSTOM',
                  }), true)
                }
                className={`px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  project.sizeMode === 'made_to_measure'
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#4A4F57] hover:text-[#17191C]'
                }`}
              >
                Modo Por Medida (Personalizado)
              </button>
            </div>
            <span className="text-xs font-mono-tabular text-[#5B6068]">
              Tabela PT-EU-ANTHRO-2026.1 · Unidades UI: cm / Interno: mm
            </span>
          </div>

          {bodyProfiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#E2E0DA] text-xs">
              <span className="font-medium text-[#374151]">Carregar perfil guardado:</span>
              {bodyProfiles.map((prof) => (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => onApplyBodyProfile(prof)}
                  className="px-3 py-1 border border-[#1E3A5F]/40 bg-[#FBFAF8] text-[#1E3A5F] hover:bg-[#1E3A5F]/5"
                >
                  {prof.name}
                </button>
              ))}
            </div>
          )}

          {project.sizeMode === 'standard' && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#374151]">Selecionar Tamanho (recalcula viabilidade imediatamente):</p>
              <div className="flex flex-wrap gap-2">
                {STANDARD_SIZES.map((sz) => {
                  const active = project.standardSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          sizeMode: 'standard',
                          standardSize: sz,
                          bodyMeasurementsMm: getStandardBodyMeasurementsMm(sz),
                        }), true)
                      }
                      className={`h-10 min-w-[54px] px-3 text-sm font-mono-tabular font-medium border transition-colors ${
                        active
                          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                          : 'border-[#D4D1C8] bg-[#FBFAF8] text-[#17191C] hover:border-[#1E3A5F]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fit / Ease Selector */}
          <div className="space-y-2 pt-3 border-t border-[#E2E0DA]">
            <p className="text-xs font-medium text-[#374151]">Caimento e Folga (Ease):</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(Object.keys(FIT_LABELS) as FitPreference[]).map((fit) => {
                const active = project.fitPreference === fit;
                return (
                  <button
                    key={fit}
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({ ...prev, fitPreference: fit }), true)
                    }
                    className={`p-2.5 text-left border transition-colors ${
                      active
                        ? 'border-[#1E3A5F] bg-[#1E3A5F]/[0.06] text-[#17191C]'
                        : 'border-[#E2E0DA] bg-[#FBFAF8] text-[#4A4F57]'
                    }`}
                  >
                    <p className="text-xs font-semibold">{FIT_LABELS[fit].label}</p>
                    <p className="text-[11px] text-[#5B6068] mt-0.5">{FIT_LABELS[fit].desc}</p>
                  </button>
                );
              })}
            </div>
            {ease && (
              <p className="text-xs font-mono-tabular text-[#1E3A5F] pt-1">
                Folga calculada — Busto: {ease.bustEaseMm >= 0 ? '+' : ''}{(ease.bustEaseMm / 10).toFixed(1)} cm · Cintura: {ease.waistEaseMm >= 0 ? '+' : ''}{(ease.waistEaseMm / 10).toFixed(1)} cm · Anca: {ease.hipEaseMm >= 0 ? '+' : ''}{(ease.hipEaseMm / 10).toFixed(1)} cm · {ease.rationalePt}
              </p>
            )}
          </div>
        </div>

        {/* Category-Relevant Anthropometric Inputs */}
        <div className="bg-white border border-[#E2E0DA] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#17191C]">
            Medidas Corporais Relevantes para {GARMENT_CATEGORY_LABELS[project.targetCategory]} (cm)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {relevantFields.map((field) => {
              const valMm = project.bodyMeasurementsMm[field.key];
              return (
                <div key={field.key} className="space-y-1">
                  <label htmlFor={`body-${field.key}`} className="block text-xs font-medium text-[#17191C]">
                    {field.labelPt} (cm)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`body-${field.key}`}
                      type="number"
                      step="0.5"
                      min="10"
                      max="240"
                      value={mmToCm(valMm)}
                      onChange={(e) => {
                        const cm = Number(e.target.value);
                        if (Number.isNaN(cm) || cm <= 0) return;
                        onUpdateProject((prev) => ({
                          ...prev,
                          sizeMode: 'made_to_measure',
                          standardSize: 'CUSTOM',
                          bodyMeasurementsMm: {
                            ...prev.bodyMeasurementsMm,
                            [field.key]: cmToMm(cm),
                          },
                        }), true);
                      }}
                      className="w-full h-9 px-3 text-sm font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                    <span className="text-xs font-mono-tabular text-[#5B6068] whitespace-nowrap">{valMm} mm</span>
                  </div>
                  <p className="text-[11px] text-[#5B6068]">{field.guidePt}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- STEP 9: ESCOLHER O ESTILO E OS DETALHES ---
  if (step === 9 && selectedDesign) {
    const updateSelectedSpec = (patch: Partial<typeof selectedDesign>) => {
      onUpdateProject((prev) => ({
        ...prev,
        designOptions: prev.designOptions.map((d) =>
          d.id === selectedDesign.id ? { ...d, ...patch } : d
        ),
      }), true);
    };

    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 09 de 15 · Inteligência Criativa em Português Europeu</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Escolher o Estilo e os Detalhes
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1">
            Descreva livremente o modelo pretendido em Português Europeu ou ajuste os parâmetros estruturais. O motor interpreta a descrição localmente sem APIs externas.
          </p>
        </div>

        <div className="bg-white border border-[#E2E0DA] p-5 space-y-4">
          <label htmlFor="design-prompt-pt" className="block text-sm font-semibold text-[#17191C]">
            Descrição Livre do Modelo Desejado (Português Europeu)
          </label>
          <textarea
            id="design-prompt-pt"
            rows={3}
            value={project.designPromptPt}
            onChange={(e) =>
              onUpdateProject((prev) => ({ ...prev, designPromptPt: e.target.value }))
            }
            placeholder="Ex.: Vestido midi evasé sem mangas com decote em V, pinças na cintura, bolsos laterais embutidos e fecho invisível atrás."
            className="w-full p-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8] text-[#17191C]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5B6068]">
              Restrição ativa: serão usados apenas os {project.materials.length} material(is) reais do inventário.
            </p>
            <button
              type="button"
              onClick={onGenerateProposals}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Interpretar e Gerar 3 Propostas
            </button>
          </div>
        </div>

        {/* Direct Technical Spec Controls */}
        <div className="bg-white border border-[#E2E0DA] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#17191C]">Parâmetros Técnicos do Modelo Ativo</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label htmlFor="spec-sil" className="block text-[#5B6068] mb-1">Silhueta</label>
              <select
                id="spec-sil"
                value={selectedDesign.silhouette}
                onChange={(e) => updateSelectedSpec({ silhouette: e.target.value as GarmentSilhouette })}
                className="w-full h-9 px-2.5 bg-[#FBFAF8] border border-[#D4D1C8] text-sm"
              >
                <option value="reta">Reta</option>
                <option value="evase">Evasé (Linha A)</option>
                <option value="ajustada">Ajustada / Lápis</option>
                <option value="estruturada">Estruturada de Alfaiataria</option>
                <option value="ampla">Ampla</option>
                <option value="envelope">Envelope</option>
              </select>
            </div>
            <div>
              <label htmlFor="spec-len" className="block text-[#5B6068] mb-1">Comprimento</label>
              <select
                id="spec-len"
                value={selectedDesign.length}
                onChange={(e) => updateSelectedSpec({ length: e.target.value as GarmentLength })}
                className="w-full h-9 px-2.5 bg-[#FBFAF8] border border-[#D4D1C8] text-sm"
              >
                <option value="curto">Curto</option>
                <option value="acima_joelho">Acima do Joelho</option>
                <option value="joelho">Pelo Joelho</option>
                <option value="midi">Midi</option>
                <option value="comprido">Comprido / Maxi</option>
              </select>
            </div>
            <div>
              <label htmlFor="spec-neck" className="block text-[#5B6068] mb-1">Decote / Gola</label>
              <select
                id="spec-neck"
                value={selectedDesign.neckline}
                onChange={(e) => updateSelectedSpec({ neckline: e.target.value as NecklineType })}
                className="w-full h-9 px-2.5 bg-[#FBFAF8] border border-[#D4D1C8] text-sm"
              >
                <option value="redondo">Decote Redondo</option>
                <option value="em_v">Decote em V</option>
                <option value="quadrado">Decote Quadrado</option>
                <option value="barco">Decote Barco</option>
                <option value="gola_camisa">Gola de Camisa</option>
                <option value="sem_gola">Sem Gola / Cós</option>
              </select>
            </div>
            <div>
              <label htmlFor="spec-sleeve" className="block text-[#5B6068] mb-1">Tipo de Manga</label>
              <select
                id="spec-sleeve"
                value={selectedDesign.sleeveType}
                onChange={(e) => updateSelectedSpec({ sleeveType: e.target.value as SleeveType })}
                className="w-full h-9 px-2.5 bg-[#FBFAF8] border border-[#D4D1C8] text-sm"
              >
                <option value="sem_mangas">Sem Mangas</option>
                <option value="alcas">Alças</option>
                <option value="manga_curta">Manga Curta</option>
                <option value="manga_tres_quartos">Manga 3/4</option>
                <option value="manga_comprida">Manga Comprida</option>
              </select>
            </div>
            <div>
              <label htmlFor="spec-closure" className="block text-[#5B6068] mb-1">Sistema de Fecho</label>
              <select
                id="spec-closure"
                value={selectedDesign.closure}
                onChange={(e) => updateSelectedSpec({ closure: e.target.value as ClosureType })}
                className="w-full h-9 px-2.5 bg-[#FBFAF8] border border-[#D4D1C8] text-sm"
              >
                <option value="fecho_invisivel">Fecho Éclair Invisível</option>
                <option value="botoes_frente">Abotoamento Frontal</option>
                <option value="elastico">Elástico</option>
                <option value="colchetes">Colchetes</option>
                <option value="aberto">Aberto</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-[#E2E0DA] text-xs text-[#374151]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedDesign.hasPockets}
                onChange={(e) => updateSelectedSpec({ hasPockets: e.target.checked })}
              />
              Incluir bolsos laterais embutidos
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedDesign.hasDarts}
                onChange={(e) => updateSelectedSpec({ hasDarts: e.target.checked })}
              />
              Incluir pinças de modelação
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedDesign.hasPleats}
                onChange={(e) => updateSelectedSpec({ hasPleats: e.target.checked })}
              />
              Incluir pregas
            </label>
          </div>
        </div>
      </div>
    );
  }

  // --- STEP 10: GERAR PROPOSTAS DE DESIGN ---
  if (step === 10) {
    const evaluated = generateMaterialAwareProposals({
      promptPt: project.designPromptPt,
      targetCategory: project.targetCategory,
      fitPreference: project.fitPreference,
      bodyMeasurementsMm: project.bodyMeasurementsMm,
      materials: project.materials,
      panels: project.panels,
      sourceGarments: project.sourceGarments,
      photos: project.photos,
      reconstructionMode: project.reconstructionMode,
    });

    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 10 de 15 · Alternativas Pré-Validadas pelo Motor de Engenharia</p>
            <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
              Propostas de Design Restritas ao Material
            </h2>
            <p className="text-sm text-[#4A4F57] mt-1">
              Cada proposta é testada matematicamente contra os painéis disponíveis antes de ser recomendada. A criatividade nunca sobrepõe a realidade física.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateProposals}
            className="px-4 py-2 text-xs font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5 whitespace-nowrap"
          >
            Atualizar Propostas
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {evaluated.map(({ spec, patternCount, preliminaryReport }) => {
            const active = project.selectedDesignId === spec.id;
            const statusColor =
              preliminaryReport.status === 'fully_feasible'
                ? 'text-[#166534]'
                : preliminaryReport.status === 'feasible_with_modification'
                ? 'text-[#B45309]'
                : 'text-[#B91C1C]';

            return (
              <div
                key={spec.id}
                className={`bg-white border p-5 flex flex-col justify-between gap-4 ${
                  active ? 'border-[#1E3A5F] ring-1 ring-[#1E3A5F]' : 'border-[#E2E0DA]'
                }`}
              >
                <div className="space-y-3">
                  <div>
                    <p className={`text-xs font-semibold ${statusColor}`}>
                      {preliminaryReport.statusLabelPt}
                    </p>
                    <h3 className="text-base font-semibold text-[#17191C] mt-1">{spec.title}</h3>
                    <p className="text-xs text-[#4A4F57] mt-1 leading-relaxed">
                      {spec.designRationalePt}
                    </p>
                  </div>

                  <MaterialPreservingGarmentPreview
                    design={spec}
                    materials={project.materials}
                    reconstructionMode={project.reconstructionMode}
                    hasCloseUpPhoto={hasCloseUp}
                  />

                  <div className="text-xs font-mono-tabular text-[#4A4F57] space-y-1 pt-2 border-t border-[#E2E0DA]">
                    <p>Componentes a cortar: {patternCount} peças</p>
                    <p>Aproveitamento estimado: {preliminaryReport.accounting.utilizationPercent}%</p>
                    <p>
                      Encaixe preliminar: {preliminaryReport.placedInstances.length}/
                      {preliminaryReport.placedInstances.length + preliminaryReport.unplacedInstances.length} moldes
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectProposal(spec.id)}
                  className={`w-full py-2.5 px-4 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#1E3A5F] text-white'
                      : 'border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5'
                  }`}
                >
                  {active ? 'Proposta Selecionada' : 'Selecionar Esta Proposta'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- STEP 11: GERAR OS MOLDES TÉCNICOS ---
  if (step === 11) {
    const activePiece = project.patterns.find((p) => p.id === selectedPieceId) || project.patterns[0];
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular text-[#5B6068]">
              Passo 11 de 15 · Moldes Paramétricos 2D · Versão v{project.patternVersion} · Tamanho {project.standardSize}
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
              Moldes Técnicos e Graduação
            </h2>
            <p className="text-sm text-[#4A4F57] mt-1">
              Cada molde separa linha de costura e linha de corte, inclui fio direito, piques, pinças e verificação matemática das costuras emparelhadas.
            </p>
          </div>
          {activePiece && (
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="sa-edit" className="text-[#5B6068]">Margem de costura ({activePiece.code}):</label>
              <select
                id="sa-edit"
                value={activePiece.seamAllowanceMm}
                onChange={(e) => {
                  const newSa = Number(e.target.value);
                  onUpdateProject((prev) => ({
                    ...prev,
                    patternVersion: prev.patternVersion + 1,
                    seamAllowanceOverrides: {
                      ...(prev.seamAllowanceOverrides || {}),
                      [activePiece.id]: newSa,
                    },
                  }), true);
                }}
                className="h-8 px-2 font-mono-tabular bg-white border border-[#D4D1C8]"
              >
                <option value={10}>10 mm</option>
                <option value={12}>12 mm</option>
                <option value={15}>15 mm</option>
                <option value={20}>20 mm</option>
              </select>
            </div>
          )}
        </div>

        <PatternBlueprintViewer
          patterns={project.patterns}
          materials={project.materials}
          selectedPieceId={activePiece?.id || null}
          onSelectPiece={setSelectedPieceId}
        />

        {activePiece && (
          <div className="bg-white border border-[#E2E0DA] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E0DA] pb-2.5">
              <h3 className="text-sm font-semibold text-[#17191C]">
                Ficha Técnica do Molde Selecionado · {activePiece.code} — {activePiece.name}
              </h3>
              <span className="text-xs font-mono-tabular text-[#1E3A5F]">
                Área: {(activePiece.areaMm2 / 100).toFixed(0)} cm² · Perímetro corte: {(polygonPerimeterMm(activePiece.cuttingPolygonMm) / 10).toFixed(1)} cm
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#4A4F57]">
              <div>
                <p className="text-[#5B6068]">Orientação / Fio Direito</p>
                <p className="font-medium text-[#17191C] mt-0.5">
                  {activePiece.allowRotation180
                    ? 'Fio vertical (rotação 0° / 180° permitida)'
                    : 'Sentido único obrigatório (bloqueado a 0°)'}
                </p>
              </div>
              <div>
                <p className="text-[#5B6068]">Piques e Pinças</p>
                <p className="font-mono-tabular font-medium text-[#17191C] mt-0.5">
                  {activePiece.notches.length} pique(s) · {activePiece.darts.length} pinça(s)
                </p>
              </div>
              <div>
                <p className="text-[#5B6068]">Notas de Montagem</p>
                <p className="text-[#17191C] mt-0.5 leading-relaxed">{activePiece.joiningNotesPt}</p>
              </div>
            </div>
          </div>
        )}

        {/* Pattern Component Specifications Table */}
        <div className="bg-white border border-[#E2E0DA] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
                <th className="py-3 px-4 font-medium">Código</th>
                <th className="py-3 px-4 font-medium">Componente</th>
                <th className="py-3 px-4 font-medium">Material Atribuído</th>
                <th className="py-3 px-4 font-medium text-right">Qtd / Espelho</th>
                <th className="py-3 px-4 font-medium text-right">Dimensões Corte</th>
                <th className="py-3 px-4 font-medium text-right">Margem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E0DA] text-xs">
              {project.patterns.map((p) => {
                const mat = project.materials.find((m) => m.id === p.assignedMaterialId);
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedPieceId(p.id)}
                    className={`cursor-pointer ${
                      activePiece?.id === p.id ? 'bg-[#1E3A5F]/[0.05]' : 'hover:bg-[#FBFAF8]'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-[#17191C]">{p.code}</td>
                    <td className="py-3 px-4 font-medium text-[#17191C]">{p.name}</td>
                    <td className="py-3 px-4 text-[#4A4F57]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-3 h-3 border border-black/20 inline-block"
                          style={{ backgroundColor: mat?.colorHex || '#ccc' }}
                        />
                        {mat?.name || p.assignedMaterialId}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      {p.quantity}× {p.mirrorPair ? '(Par espelhado)' : ''}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      {(p.widthMm / 10).toFixed(1)} × {(p.heightMm / 10).toFixed(1)} cm
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">{p.seamAllowanceMm} mm</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Seam Compatibility Verification Table */}
        {project.report && project.report.seamChecks.length > 0 && (
          <div className="bg-white border border-[#E2E0DA] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#17191C]">
              Validação Matemática de Compatibilidade de Costuras
            </h3>
            <div className="divide-y divide-[#E2E0DA] border-t border-[#E2E0DA]">
              {project.report.seamChecks.map((sc) => (
                <div key={sc.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-medium text-[#17191C]">{sc.label}</p>
                    <p className="text-[#5B6068]">{sc.pieceAName} ↔ {sc.pieceBName}</p>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <p className={sc.passed ? 'text-[#166534] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                      {sc.passed ? 'Compatível' : 'Desajuste'} · Δ {sc.differenceMm} mm (máx. {sc.toleranceMm} mm)
                    </p>
                    <p className="text-[#5B6068]">
                      {(sc.lengthAMm / 10).toFixed(1)} cm vs {(sc.lengthBMm / 10).toFixed(1)} cm
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- STEP 12: CALCULAR O ENCAIXE NOS TECIDOS DISPONÍVEIS ---
  if (step === 12) {
    const acc = project.report?.accounting;
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 12 de 15 · Encaixe Poligonal 2D em Painéis Desconectados</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Encaixe nos Tecidos Disponíveis
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1">
            Cada molde é posicionado geometricamente dentro de um painel recuperável real, respeitando sentido do fio, pelo, padrão direcional, zonas danificadas e folga de tesoura (4 mm).
          </p>
        </div>

        {acc && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-[#E2E0DA] p-5">
            <div>
              <p className="text-xs text-[#5B6068]">Área Bruta / Recuperável</p>
              <p className="text-lg font-semibold font-mono-tabular text-[#17191C] mt-1">
                {(acc.grossAreaMm2 / 1_000_000).toFixed(2)} / {(acc.recoverableAreaMm2 / 1_000_000).toFixed(2)} m²
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5B6068]">Área Atribuída aos Moldes</p>
              <p className="text-lg font-semibold font-mono-tabular text-[#1E3A5F] mt-1">
                {(acc.assignedPatternAreaMm2 / 1_000_000).toFixed(2)} m²
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5B6068]">Desperdício de Corte</p>
              <p className="text-lg font-semibold font-mono-tabular text-[#B45309] mt-1">
                {(acc.cuttingWasteMm2 / 1_000_000).toFixed(2)} m²
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5B6068]">Aproveitamento Global</p>
              <p className="text-lg font-semibold font-mono-tabular text-[#166534] mt-1">
                {acc.utilizationPercent}%
              </p>
            </div>
          </div>
        )}

        <NestingLayoutCanvas
          panels={project.panels}
          materials={project.materials}
          report={project.report}
        />

        {project.report && project.report.unplacedInstances.length > 0 && (
          <div className="bg-white border border-[#B91C1C]/40 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#B91C1C] flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              Moldes que NÃO Couberam nos Painéis Disponíveis ({project.report.unplacedInstances.length})
            </h3>
            <div className="divide-y divide-[#E2E0DA] text-xs">
              {project.report.unplacedInstances.map((u) => (
                <div key={u.instanceId} className="py-2.5 flex flex-wrap justify-between gap-2">
                  <span className="font-semibold text-[#17191C]">
                    {u.pieceCode} — {u.pieceName} ({(u.widthMm / 10).toFixed(1)} × {(u.heightMm / 10).toFixed(1)} cm)
                  </span>
                  <span className="text-[#B91C1C]">{u.reasonPt}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- STEP 13: VALIDAR A VIABILIDADE ---
  if (step === 13 && project.report) {
    const r = project.report;
    const isOk = r.status === 'fully_feasible';
    const isWarn = r.status === 'feasible_with_modification' || r.status === 'insufficient_information';

    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 13 de 15 · Relatório de Engenharia e Validação Construtiva</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Validação de Viabilidade
          </h2>
        </div>

        <div className="bg-white border border-[#E2E0DA] p-6 space-y-4">
          <div className="flex items-start gap-3">
            {isOk ? (
              <CheckCircle2 className="w-6 h-6 text-[#166534] shrink-0 mt-0.5" />
            ) : isWarn ? (
              <AlertTriangle className="w-6 h-6 text-[#B45309] shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-xs font-mono-tabular text-[#5B6068]">Classificação Técnica Oficial</p>
              <h3
                className={`text-xl font-semibold mt-0.5 ${
                  isOk ? 'text-[#166534]' : isWarn ? 'text-[#B45309]' : 'text-[#B91C1C]'
                }`}
                data-testid="feasibility-verdict"
              >
                {r.statusLabelPt}
              </h3>
              <p className="text-sm text-[#4A4F57] mt-1.5 leading-relaxed">{r.summaryPt}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E2E0DA] text-xs">
            <div>
              <p className="text-[#5B6068]">Conservação Material</p>
              <p className={`font-semibold mt-1 ${r.materialConservationValid ? 'text-[#166534]' : 'text-[#B91C1C]'}`}>
                {r.materialConservationValid ? 'Cumprida (zero tecido inventado)' : 'Violação detetada'}
              </p>
            </div>
            <div>
              <p className="text-[#5B6068]">Compatibilidade de Costuras</p>
              <p className={`font-semibold mt-1 ${r.allSeamsCompatible ? 'text-[#166534]' : 'text-[#B91C1C]'}`}>
                {r.allSeamsCompatible ? `${r.seamChecks.length} ligações validadas` : 'Requer correção de molde'}
              </p>
            </div>
            <div>
              <p className="text-[#5B6068]">Moldes Posicionados</p>
              <p className="font-semibold font-mono-tabular mt-1 text-[#17191C]">
                {r.placedInstances.length} de {r.placedInstances.length + r.unplacedInstances.length}
              </p>
            </div>
          </div>

          {r.blockingComponentsPt.length > 0 && (
            <div className="pt-4 border-t border-[#E2E0DA] space-y-1.5">
              <p className="text-xs font-semibold text-[#B91C1C]">Componentes que impedem o fabrico no tamanho atual ({project.standardSize}):</p>
              <ul className="text-xs text-[#4A4F57] pl-5 list-disc space-y-1">
                {r.blockingComponentsPt.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {r.recommendedActionsPt.length > 0 && (
            <div className="pt-4 border-t border-[#E2E0DA] space-y-1.5">
              <p className="text-xs font-semibold text-[#1E3A5F]">Ações Técnicas Recomendadas:</p>
              <ul className="text-xs text-[#4A4F57] pl-5 list-disc space-y-1">
                {r.recommendedActionsPt.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {r.uncertaintyWarningsPt.length > 0 && (
            <div className="pt-4 border-t border-[#E2E0DA] space-y-1.5">
              <p className="text-xs font-semibold text-[#B45309]">Avisos de Incerteza Física:</p>
              <ul className="text-xs text-[#4A4F57] pl-5 list-disc space-y-1">
                {r.uncertaintyWarningsPt.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- STEP 14: APROVAR O MODELO ---
  if (step === 14 && selectedDesign) {
    const canApprove = project.report?.status === 'fully_feasible';
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2E0DA] pb-4">
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 14 de 15 · Revisão Final e Aprovação do Modelo</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Aprovar o Modelo Técnico
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1">
            Revise a correspondência entre os materiais reais do inventário, os moldes validados e a lista de aviamentos antes de aprovar para corte.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <MaterialPreservingGarmentPreview
            design={selectedDesign}
            materials={project.materials}
            reconstructionMode={project.reconstructionMode}
            hasCloseUpPhoto={hasCloseUp}
          />

          <div className="bg-white border border-[#E2E0DA] p-6 space-y-4">
            <h3 className="text-base font-semibold text-[#17191C]">{selectedDesign.title}</h3>
            <dl className="divide-y divide-[#E2E0DA] text-xs">
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#5B6068]">Categoria Alvo</dt>
                <dd className="font-medium text-[#17191C]">{GARMENT_CATEGORY_LABELS[selectedDesign.targetCategory]}</dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#5B6068]">Tamanho / Modo</dt>
                <dd className="font-mono-tabular font-medium text-[#17191C]">
                  {project.sizeMode === 'made_to_measure' ? 'Por Medida (Personalizado)' : `Tamanho ${project.standardSize}`}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#5B6068]">Estado de Viabilidade</dt>
                <dd className={`font-semibold ${canApprove ? 'text-[#166534]' : 'text-[#B91C1C]'}`}>
                  {project.report?.statusLabelPt}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#5B6068]">Aproveitamento Têxtil</dt>
                <dd className="font-mono-tabular font-medium text-[#17191C]">
                  {project.report?.accounting.utilizationPercent ?? 0}%
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-[#5B6068]">Aviamentos Adicionais a Adquirir</dt>
                <dd className="font-mono-tabular font-medium text-[#17191C]">
                  {project.accessories.filter((a) => a.origin === 'additional_required').length} item(ns)
                </dd>
              </div>
            </dl>

            {!canApprove && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-3">
                A aprovação final está bloqueada enquanto o projeto não atingir viabilidade total. Regresse aos Passos 6, 8 ou 10 para ajustar o design, aprovar uma emenda ou adicionar outra peça de origem.
              </p>
            )}

            <button
              type="button"
              disabled={!canApprove}
              onClick={onApproveProject}
              className={`w-full py-3 px-4 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                canApprove
                  ? 'bg-[#1E3A5F] text-white hover:bg-[#162C49]'
                  : 'bg-[#E2E0DA] text-[#787C82] cursor-not-allowed'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              {project.status === 'approved' || project.status === 'manufactured'
                ? 'Modelo Aprovado — Avançar para Plano de Corte'
                : 'Aprovar Modelo para Corte e Confeção'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- STEP 15: PLANO DE CORTE, INSTRUÇÕES DE CONFEÇÃO E EXPORTAÇÃO ---
  const handleExportSvg = () => {
    const svg = buildPatternSvgString(project.title, project.patterns, project.materials);
    triggerTextDownload(`${project.id}-moldes-1-1.svg`, svg, 'image/svg+xml;charset=utf-8');
  };

  const handleExportDxf = () => {
    const dxf = buildPatternDxfString(project.patterns);
    triggerTextDownload(`${project.id}-moldes-cad.dxf`, dxf, 'application/dxf;charset=utf-8');
  };

  const handleExportCuttingLayoutSvg = () => {
    const svg = buildCuttingLayoutSvgString({
      projectTitle: project.title,
      panels: project.panels,
      materials: project.materials,
      report: project.report,
    });
    triggerTextDownload(`${project.id}-plano-corte-1-1.svg`, svg, 'image/svg+xml;charset=utf-8');
  };

  const handleExportDossierJson = () => {
    const json = buildProjectDossierJsonString(project);
    triggerTextDownload(`${project.id}-dossie-tecnico.json`, json, 'application/json;charset=utf-8');
  };

  const handleOutcomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRecordOutcome({
      projectId: project.id,
      projectTitle: project.title,
      maturityLevel: outcomeMaturity,
      cuttingVerified: outcomeCuttingOk,
      sewingVerified: outcomeSewingOk,
      fitScore: outcomeFitScore,
      notes: outcomeNotes.trim() || 'Registo de verificação física em atelier.',
      consentForTraining: trainingConsentGlobal,
    });
    setOutcomeSavedMsg(
      trainingConsentGlobal && outcomeMaturity === 'confirmed_successful_transformation' && outcomeCuttingOk && outcomeSewingOk
        ? 'Resultado físico guardado e marcado como elegível para dataset validado (com consentimento RGPD ativo).'
        : 'Resultado físico guardado no histórico. Não entrará no dataset de treino enquanto não for fisicamente confirmado e consentido.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E0DA] pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-tabular text-[#5B6068]">Passo 15 de 15 · Dossiê Técnico de Produção e Confeção</p>
          <h2 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Plano de Corte e Instruções de Confeção
          </h2>
          <p className="text-sm text-[#4A4F57] mt-1">
            Exporte os moldes técnicos à escala real 1:1 (com quadrado de calibração de 10 × 10 cm) e siga a sequência construtiva passo a passo.
          </p>
        </div>
      </div>

      {/* Real CAD & Tiled PDF Export Bar */}
      <div className="bg-white border border-[#E2E0DA] p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#17191C]">Exportação de Moldes, Plano de Corte e Dossiê (Escala 1:1 · mm)</h3>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Exportar Moldes SVG 1:1
          </button>
          <button
            type="button"
            onClick={handleExportCuttingLayoutSvg}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Plano de Corte SVG 1:1
          </button>
          <button
            type="button"
            onClick={handleExportDxf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5 whitespace-nowrap"
          >
            <FileCode2 className="w-4 h-4" />
            Exportar DXF (CAD R12)
          </button>
          <button
            type="button"
            onClick={() => exportTiledPatternPdf({ projectTitle: project.title, patterns: project.patterns, format: 'a4' })}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#D4D1C8] text-[#17191C] hover:border-[#1E3A5F] whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            PDF Mosaico A4 (Imprimir)
          </button>
          <button
            type="button"
            onClick={() => exportTiledPatternPdf({ projectTitle: project.title, patterns: project.patterns, format: 'a3' })}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#D4D1C8] text-[#17191C] hover:border-[#1E3A5F] whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            PDF Mosaico A3 (Imprimir)
          </button>
          <button
            type="button"
            onClick={handleExportDossierJson}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#D4D1C8] text-[#5B6068] hover:border-[#1E3A5F] hover:text-[#17191C] whitespace-nowrap"
          >
            <FileCode2 className="w-4 h-4" />
            Dossiê Técnico (JSON)
          </button>
        </div>
      </div>

      {/* Technical Sewing Instructions */}
      <div className="bg-white border border-[#E2E0DA] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#17191C]">Sequência Técnica de Confeção</h3>
        <ol className="divide-y divide-[#E2E0DA]">
          {project.sewingInstructions.map((inst) => (
            <li key={inst.stepNumber} className="py-3.5 flex gap-4">
              <span className="font-mono-tabular text-xs font-semibold text-[#1E3A5F] pt-0.5 shrink-0">
                {String(inst.stepNumber).padStart(2, '0')}.
              </span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-semibold text-[#17191C]">{inst.titlePt}</h4>
                  {inst.seamAllowanceMm > 0 && (
                    <span className="text-xs font-mono-tabular text-[#5B6068]">
                      · Margem: {inst.seamAllowanceMm} mm
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#4A4F57] leading-relaxed">{inst.detailsPt}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Hardware & Consumables Production List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E0DA] p-5 space-y-2">
          <h3 className="text-sm font-semibold text-[#17191C]">Aviamentos do Projeto</h3>
          <div className="divide-y divide-[#E2E0DA] text-xs">
            {project.accessories.map((a) => (
              <div key={a.id} className="py-2 flex justify-between gap-2">
                <span>
                  <strong className="font-mono-tabular">{a.quantity}×</strong> {a.name}
                </span>
                <span className={a.origin === 'recovered' ? 'text-[#166534]' : 'text-[#B45309] font-medium'}>
                  {a.origin === 'recovered' ? 'Recuperado' : 'A adquirir'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E0DA] p-5 space-y-2">
          <h3 className="text-sm font-semibold text-[#17191C]">Consumíveis de Costura</h3>
          <div className="divide-y divide-[#E2E0DA] text-xs">
            {project.consumables.map((c) => (
              <div key={c.id} className="py-2 flex justify-between gap-2">
                <span>{c.name} ({c.specification})</span>
                <span className="font-mono-tabular text-[#5B6068]">{c.estimatedQuantity}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Physical Manufacturing Outcome Verification (Continuous Learning — Section 39) */}
      <form onSubmit={handleOutcomeSubmit} className="bg-white border border-[#E2E0DA] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#17191C]">
            Registo de Validação Física (Aprendizagem Contínua)
          </h3>
          <p className="text-xs text-[#5B6068] mt-0.5">
            Apenas transformações fisicamente cortadas, confecionadas, confirmadas com sucesso e com consentimento RGPD podem alimentar futuros datasets de treino.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label htmlFor="outcome-maturity" className="block text-[#5B6068] mb-1">Estado Real de Maturidade</label>
            <select
              id="outcome-maturity"
              value={outcomeMaturity}
              onChange={(e) => setOutcomeMaturity(e.target.value as OutcomeMaturityLevel)}
              className="w-full h-9 px-2.5 bg-[#FBFAF8] border border-[#D4D1C8]"
            >
              <option value="physically_manufactured">4. Peça Fisicamente Confecionada</option>
              <option value="confirmed_successful_transformation">5. Transformação Bem-Sucedida Confirmada</option>
              <option value="failed_transformation">Transformação Falhada (Registo de Erro)</option>
            </select>
          </div>
          <div>
            <label htmlFor="outcome-score" className="block text-[#5B6068] mb-1">Avaliação de Caimento (1–5)</label>
            <input
              id="outcome-score"
              type="number"
              min="1"
              max="5"
              value={outcomeFitScore}
              onChange={(e) => setOutcomeFitScore(Number(e.target.value) || 3)}
              className="w-full h-9 px-3 font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
            />
          </div>
          <div className="flex flex-col justify-center gap-2 pt-3">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={outcomeCuttingOk}
                onChange={(e) => setOutcomeCuttingOk(e.target.checked)}
              />
              Corte físico validado sem falta de tecido
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={outcomeSewingOk}
                onChange={(e) => setOutcomeSewingOk(e.target.checked)}
              />
              Costuras e montagem validadas fisicamente
            </label>
          </div>
        </div>

        <div>
          <label htmlFor="outcome-notes" className="block text-xs text-[#5B6068] mb-1">Notas Técnicas de Confeção / Ajustes</label>
          <input
            id="outcome-notes"
            type="text"
            value={outcomeNotes}
            onChange={(e) => setOutcomeNotes(e.target.value)}
            placeholder="Ex.: Encaixe exato no tecido real; ligeiro ajuste de 5 mm na bainha."
            className="w-full h-9 px-3 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#5B6068]">
            Consentimento RGPD de treino atual: <strong>{trainingConsentGlobal ? 'Autorizado' : 'Desativado (privado)'}</strong>
          </p>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
          >
            Registar Validação Física
          </button>
        </div>

        {outcomeSavedMsg && (
          <p className="text-xs text-[#166534] font-medium pt-1">{outcomeSavedMsg}</p>
        )}
      </form>
    </div>
  );
}
