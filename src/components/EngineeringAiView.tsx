import React from 'react';
import { Shield, Lock } from 'lucide-react';
import type { OutcomeMaturityLevel, TransformationOutcomeRecord } from '../types/garment';
import {
  DATASET_AND_LICENCE_REGISTRY,
  IMPLEMENTATION_HONESTY_MATRIX,
  IMPLEMENTATION_STATUS_LABELS,
  PROPRIETARY_MODEL_REGISTRY,
} from '../engines/visionAndRegistry';
import type { PrivacyConsentSettings } from '../services/projectPersistence';

const MATURITY_LABELS: Record<OutcomeMaturityLevel, string> = {
  ai_generated_design: '1. Design gerado',
  mathematically_validated: '2. Validado matematicamente',
  user_approved: '3. Aprovado pelo utilizador',
  physically_manufactured: '4. Fisicamente confecionado',
  confirmed_successful_transformation: '5. Transformação confirmada com sucesso',
  failed_transformation: 'Transformação falhada (análise de erro)',
};

interface Props {
  outcomes: TransformationOutcomeRecord[];
  consent: PrivacyConsentSettings;
  onUpdateConsent: (next: PrivacyConsentSettings) => void;
  onPurgeAllLocalTrainingData: () => void;
}

export function EngineeringAiView({
  outcomes,
  consent,
  onUpdateConsent,
  onPurgeAllLocalTrainingData,
}: Props) {
  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="border-b border-[#E2E0DA] pb-4">
        <p className="text-xs font-mono-tabular text-[#5B6068]">
          Independência de Runtime · Zero APIs Externas de IA Generativa · Governação RGPD
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
          Engenharia, Modelos Próprios e Registo de Licenças
        </h1>
        <p className="text-sm text-[#4A4F57] mt-1 max-w-3xl">
          Transparência técnica total: estado honesto de implementação de cada subsistema, arquitetura dos 6 modelos especializados sob controlo da plataforma, conformidade jurídica de datasets e controlo de aprendizagem contínua.
        </p>
      </div>

      {/* 1. Honest Implementation Status Matrix (Section 52) */}
      <section className="bg-white border border-[#E2E0DA] overflow-x-auto">
        <div className="p-5 border-b border-[#E2E0DA]">
          <h2 className="text-sm font-semibold text-[#17191C]">
            1. Matriz de Honestidade de Implementação
          </h2>
          <p className="text-xs text-[#5B6068] mt-0.5">
            Nenhuma capacidade simulada ou dependente de GPU externa é apresentada como concluída sem evidência técnica.
          </p>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
              <th className="py-3 px-4 font-medium">Capacidade Técnica</th>
              <th className="py-3 px-4 font-medium">Estado Explícito</th>
              <th className="py-3 px-4 font-medium">Evidência / Requisito de Infraestrutura</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E0DA] text-xs">
            {IMPLEMENTATION_HONESTY_MATRIX.map((row, idx) => {
              const color =
                row.status === 'implementado_e_testado'
                  ? 'text-[#166534] font-semibold'
                  : row.status === 'implementado_sem_validacao_fisica' || row.status === 'parcialmente_implementado'
                  ? 'text-[#1E3A5F] font-medium'
                  : 'text-[#B45309] font-medium';
              return (
                <tr key={idx} className="hover:bg-[#FBFAF8]">
                  <td className="py-3 px-4 font-medium text-[#17191C]">{row.capabilityPt}</td>
                  <td className={`py-3 px-4 whitespace-nowrap ${color}`}>
                    {IMPLEMENTATION_STATUS_LABELS[row.status]}
                  </td>
                  <td className="py-3 px-4 text-[#4A4F57]">{row.evidencePt}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* 2. Specialized Model Architecture (Models A–F) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#17191C]">
            2. Arquitetura de Modelos Próprios (Modelos A a F)
          </h2>
          <p className="text-xs text-[#5B6068] mt-0.5">
            Os motores matemáticos determinísticos (geometria 2D, moldes, graduação e encaixe) operam de forma totalmente independente dos modelos de inferência.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PROPRIETARY_MODEL_REGISTRY.map((model) => (
            <div key={model.code} className="bg-white border border-[#E2E0DA] p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                  <span className="font-semibold text-[#1E3A5F]">{model.code}</span>
                  <span className="text-[#5B6068]">{model.version}</span>
                </div>
                <h3 className="text-sm font-semibold text-[#17191C]">{model.namePt}</h3>
                <p className="text-xs text-[#4A4F57] leading-relaxed">{model.scopePt}</p>
              </div>
              <div className="pt-3 border-t border-[#E2E0DA] space-y-1 text-[11px] text-[#5B6068]">
                <p><strong>Estado:</strong> {IMPLEMENTATION_STATUS_LABELS[model.status]}</p>
                <p><strong>Base:</strong> {model.foundationCandidates}</p>
                <p><strong>Licença:</strong> {model.licence}</p>
                <p><strong>Infraestrutura:</strong> {model.gpuRequirement}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. GDPR Privacy & Continuous Learning Governance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E2E0DA] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#1E3A5F]" />
            <h2 className="text-sm font-semibold text-[#17191C]">
              3. Privacidade RGPD e Consentimento de Treino
            </h2>
          </div>
          <p className="text-xs text-[#4A4F57] leading-relaxed">
            Por predefinição, fotografias e medidas corporais NUNCA são usadas para treino de modelos. Pode ativar ou revogar o consentimento explícito a qualquer momento.
          </p>

          <div className="space-y-3 pt-2 border-t border-[#E2E0DA] text-xs text-[#17191C]">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consent.trainingConsent}
                onChange={(e) =>
                  onUpdateConsent({ ...consent, trainingConsent: e.target.checked })
                }
                className="mt-0.5"
              />
              <span>Autorizo a inclusão de transformações fisicamente confirmadas no dataset de avaliação interna</span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consent.photoTrainingConsent}
                onChange={(e) =>
                  onUpdateConsent({ ...consent, photoTrainingConsent: e.target.checked })
                }
                className="mt-0.5"
              />
              <span>Autorizo utilização anonimizada de fotografias das peças (sem rostos nem metadados EXIF)</span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consent.measurementTrainingConsent}
                onChange={(e) =>
                  onUpdateConsent({ ...consent, measurementTrainingConsent: e.target.checked })
                }
                className="mt-0.5"
              />
              <span>Autorizo estatísticas agregadas de medidas e folgas de confeção</span>
            </label>

            <div className="pt-2">
              <label htmlFor="retention-days" className="block text-[#5B6068] mb-1">
                Período de Retenção de Dados (dias)
              </label>
              <select
                id="retention-days"
                value={consent.retentionDays}
                onChange={(e) =>
                  onUpdateConsent({ ...consent, retentionDays: Number(e.target.value) })
                }
                className="w-full h-9 px-2.5 font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                <option value={90}>90 dias</option>
                <option value={365}>365 dias (1 ano)</option>
                <option value={730}>730 dias (2 anos)</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E0DA]">
            <button
              type="button"
              onClick={onPurgeAllLocalTrainingData}
              className="text-xs font-medium text-[#B91C1C] hover:underline"
            >
              Revogar consentimento e eliminar registos de aprendizagem locais
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E0DA] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#17191C]">
              Registo de Transformações Validadas e Falhadas
            </h2>
            <span className="text-xs font-mono-tabular text-[#5B6068]">
              {outcomes.filter((o) => o.eligibleForTrustedDataset).length} elegível(is) para dataset
            </span>
          </div>

          {outcomes.length === 0 ? (
            <p className="text-xs text-[#5B6068] py-6">
              Ainda não foram registados resultados físicos de confeção. Conclua o Passo 15 num projeto para registar uma validação física ou falha de confeção.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E0DA] border-t border-b border-[#E2E0DA] text-xs">
              {outcomes.map((o) => (
                <div key={o.id} className="py-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#17191C]">{o.projectTitle}</span>
                    <span
                      className={
                        o.eligibleForTrustedDataset
                          ? 'text-[#166534] font-semibold'
                          : 'text-[#5B6068]'
                      }
                    >
                      {o.eligibleForTrustedDataset
                        ? 'Elegível para dataset validado'
                        : 'Excluído do treino (não confirmado / sem consentimento)'}
                    </span>
                  </div>
                  <p className="text-[#4A4F57]">
                    {MATURITY_LABELS[o.maturityLevel]} · Corte: {o.cuttingVerified ? 'OK' : 'Falha'} · Costura: {o.sewingVerified ? 'OK' : 'Falha'} · Caimento: {o.fitScore}/5
                  </p>
                  {o.notes && <p className="text-[#5B6068]">{o.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Dataset & Library Licence Registry (Section 40) */}
      <section className="bg-white border border-[#E2E0DA] overflow-x-auto">
        <div className="p-5 border-b border-[#E2E0DA] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#1E3A5F]" />
          <div>
            <h2 className="text-sm font-semibold text-[#17191C]">
              4. Registo de Licenças de Datasets, Bibliotecas e Modelos de Referência
            </h2>
            <p className="text-xs text-[#5B6068] mt-0.5">
              Datasets não-comerciais estão bloqueados para treino comercial; bibliotecas LGPL-3.0 não foram integradas sem auditoria.
            </p>
          </div>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
              <th className="py-3 px-4 font-medium">Recurso / Dataset</th>
              <th className="py-3 px-4 font-medium">Tipo</th>
              <th className="py-3 px-4 font-medium">Licença</th>
              <th className="py-3 px-4 font-medium">Treino Comercial</th>
              <th className="py-3 px-4 font-medium">Decisão Técnica da Plataforma</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E0DA] text-xs">
            {DATASET_AND_LICENCE_REGISTRY.map((entry) => (
              <tr key={entry.name} className="hover:bg-[#FBFAF8]">
                <td className="py-3 px-4 font-semibold text-[#17191C]">{entry.name}</td>
                <td className="py-3 px-4 text-[#5B6068]">{entry.category}</td>
                <td className="py-3 px-4 font-mono-tabular text-[#374151]">{entry.licence}</td>
                <td className="py-3 px-4">
                  <span
                    className={
                      entry.commercialTrainingAllowed === 'Permitido'
                        ? 'text-[#166534] font-semibold'
                        : entry.commercialTrainingAllowed === 'Requer Auditoria LGPL'
                        ? 'text-[#B45309] font-medium'
                        : 'text-[#B91C1C] font-medium'
                    }
                  >
                    {entry.commercialTrainingAllowed}
                  </span>
                </td>
                <td className="py-3 px-4 text-[#4A4F57]">{entry.usageDecisionPt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
