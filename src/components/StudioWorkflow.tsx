import React from 'react';
import { ArrowLeft, ArrowRight, Save } from 'lucide-react';
import type {
  TransformationOutcomeRecord,
  TransformationProjectState,
} from '../types/garment';
import type { SavedBodyProfile } from '../services/projectPersistence';
import { StudioStepsDeconstruction } from './StudioStepsDeconstruction';
import { StudioStepsDesignProduction } from './StudioStepsDesignProduction';

const WORKFLOW_STEPS: { step: number; phase: string; label: string }[] = [
  { step: 1, phase: 'Entrada e Deconstrução', label: '01. Fotografar a peça' },
  { step: 2, phase: 'Entrada e Deconstrução', label: '02. Identificar peça original' },
  { step: 3, phase: 'Entrada e Deconstrução', label: '03. Medidas da peça original' },
  { step: 4, phase: 'Entrada e Deconstrução', label: '04. Tecidos e aviamentos' },
  { step: 5, phase: 'Entrada e Deconstrução', label: '05. Reconstruir digitalmente' },
  { step: 6, phase: 'Entrada e Deconstrução', label: '06. Tecido recuperável' },
  { step: 7, phase: 'Corpo e Design', label: '07. Novo tipo de peça' },
  { step: 8, phase: 'Corpo e Design', label: '08. Tamanho e medidas' },
  { step: 9, phase: 'Corpo e Design', label: '09. Estilo e detalhes' },
  { step: 10, phase: 'Corpo e Design', label: '10. Propostas de design' },
  { step: 11, phase: 'Engenharia e Validação', label: '11. Moldes técnicos 2D' },
  { step: 12, phase: 'Engenharia e Validação', label: '12. Encaixe nos tecidos' },
  { step: 13, phase: 'Engenharia e Validação', label: '13. Validar viabilidade' },
  { step: 14, phase: 'Produção', label: '14. Aprovar o modelo' },
  { step: 15, phase: 'Produção', label: '15. Corte e confeção' },
];

const PHASES = [
  'Entrada e Deconstrução',
  'Corpo e Design',
  'Engenharia e Validação',
  'Produção',
];

interface Props {
  project: TransformationProjectState;
  onSetStep: (step: number) => void;
  onUpdateProject: (updater: (prev: TransformationProjectState) => TransformationProjectState, recalculate?: boolean) => void;
  onReconstructPanels: () => void;
  onGenerateProposals: () => void;
  onSelectProposal: (designId: string) => void;
  onApproveProject: () => void;
  onSaveCloud: () => void;
  savingCloud: boolean;
  saveFeedbackPt: string | null;
  onRecordOutcome: (record: Omit<TransformationOutcomeRecord, 'id' | 'recordedAt' | 'eligibleForTrustedDataset'>) => void;
  trainingConsentGlobal: boolean;
  bodyProfiles: SavedBodyProfile[];
  onApplyBodyProfile: (profile: SavedBodyProfile) => void;
}

export function StudioWorkflow({
  project,
  onSetStep,
  onUpdateProject,
  onReconstructPanels,
  onGenerateProposals,
  onSelectProposal,
  onApproveProject,
  onSaveCloud,
  savingCloud,
  saveFeedbackPt,
  onRecordOutcome,
  trainingConsentGlobal,
  bodyProfiles,
  onApplyBodyProfile,
}: Props) {
  const step = project.currentStep;
  const feasibility = project.report;
  const statusColor =
    feasibility?.status === 'fully_feasible'
      ? 'text-[#166534]'
      : feasibility?.status === 'feasible_with_modification' ||
        feasibility?.status === 'insufficient_information'
      ? 'text-[#B45309]'
      : 'text-[#B91C1C]';

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Contextual Workspace Toolbar (below main header, single-elevation) */}
      <div className="bg-white border border-[#E2E0DA] px-5 py-3.5 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6068]">
            <span>Estúdio de Transformação</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono-tabular">
              {project.reconstructionMode === 'mode_b_disassembled' ? 'Modo B (Desmontado)' : 'Modo A (Provisório)'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">Tamanho {project.standardSize}</span>
          </div>
          <h1 className="text-base font-semibold text-[#17191C] truncate mt-0.5">
            {project.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          {feasibility && (
            <div className="text-right text-xs">
              <p className={`font-semibold ${statusColor}`} data-testid="studio-toolbar-status">
                {feasibility.statusLabelPt}
              </p>
              <p className="font-mono-tabular text-[#5B6068]">
                Aproveitamento {feasibility.accounting.utilizationPercent}% · {feasibility.placedInstances.length}/
                {feasibility.placedInstances.length + feasibility.unplacedInstances.length} moldes
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onSaveCloud}
            disabled={savingCloud}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#D4D1C8] bg-[#FBFAF8] text-[#17191C] hover:border-[#1E3A5F] whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingCloud ? 'A guardar...' : 'Guardar Projeto'}</span>
          </button>
        </div>
      </div>

      {saveFeedbackPt && (
        <p className="text-xs text-[#166534] mb-4 font-medium" role="status">
          {saveFeedbackPt}
        </p>
      )}

      {/* Mobile Step Selector */}
      <div className="lg:hidden mb-5">
        <label htmlFor="mobile-step-select" className="block text-xs font-medium text-[#5B6068] mb-1">
          Passo do Fluxo de Trabalho
        </label>
        <select
          id="mobile-step-select"
          value={step}
          onChange={(e) => onSetStep(Number(e.target.value))}
          className="w-full h-10 px-3 text-sm bg-white border border-[#D4D1C8]"
        >
          {WORKFLOW_STEPS.map((s) => (
            <option key={s.step} value={s.step}>
              {s.label} — {s.phase}
            </option>
          ))}
        </select>
      </div>

      {/* Main Split: 260px Step Rail + Content Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        <aside
          aria-label="Passos de transformação de vestuário"
          className="hidden lg:block bg-white border border-[#E2E0DA] p-4 sticky top-20"
        >
          <div className="space-y-5">
            {PHASES.map((phase) => (
              <div key={phase}>
                <p className="text-[11px] font-semibold text-[#5B6068] px-2 pb-1.5 border-b border-[#E2E0DA] mb-1.5">
                  {phase}
                </p>
                <nav className="space-y-0.5">
                  {WORKFLOW_STEPS.filter((s) => s.phase === phase).map((item) => {
                    const active = step === item.step;
                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => onSetStep(item.step)}
                        aria-current={active ? 'step' : undefined}
                        className={`w-full text-left px-2.5 py-2 text-xs transition-colors flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#1E3A5F] text-white font-semibold'
                            : 'text-[#374151] hover:bg-[#F6F5F2]'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>
        </aside>

        <section className="min-w-0 space-y-6">
          {step <= 6 ? (
            <StudioStepsDeconstruction
              project={project}
              step={step}
              onUpdateProject={onUpdateProject}
              onReconstructPanels={onReconstructPanels}
            />
          ) : (
            <StudioStepsDesignProduction
              project={project}
              step={step}
              onUpdateProject={onUpdateProject}
              onGenerateProposals={onGenerateProposals}
              onSelectProposal={onSelectProposal}
              onApproveProject={onApproveProject}
              onRecordOutcome={onRecordOutcome}
              trainingConsentGlobal={trainingConsentGlobal}
              bodyProfiles={bodyProfiles}
              onApplyBodyProfile={onApplyBodyProfile}
            />
          )}

          {/* Step Footer Navigation */}
          <div className="pt-5 border-t border-[#E2E0DA] flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={step <= 1}
              onClick={() => onSetStep(Math.max(1, step - 1))}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border transition-colors whitespace-nowrap ${
                step <= 1
                  ? 'border-[#E2E0DA] text-[#A1A5AC] cursor-not-allowed'
                  : 'border-[#D4D1C8] bg-white text-[#17191C] hover:border-[#1E3A5F]'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              Passo Anterior
            </button>

            <span className="text-xs font-mono-tabular text-[#5B6068]">
              Passo {step} / 15
            </span>

            <button
              type="button"
              disabled={step >= 15}
              onClick={() => onSetStep(Math.min(15, step + 1))}
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                step >= 15
                  ? 'bg-[#E2E0DA] text-[#787C82] cursor-not-allowed'
                  : 'bg-[#1E3A5F] text-white hover:bg-[#162C49]'
              }`}
            >
              Passo Seguinte
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
