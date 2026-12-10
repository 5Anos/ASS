import React, { useState } from 'react';
import { ArrowUpRight, Cloud, LogIn, LogOut, Plus, Trash2 } from 'lucide-react';
import type { GarmentCategory, TransformationProjectState } from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';
import { DEMO_ASSET_PATHS } from '../engines/visionAndRegistry';
import type { User } from '../lib/firebase';

const ALL_CATEGORIES = Object.keys(GARMENT_CATEGORY_LABELS) as GarmentCategory[];

interface Props {
  projects: TransformationProjectState[];
  activeProjectId: string;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenProject: (projectId: string, jumpToStep?: number) => void;
  onCreateProject: (params: {
    title: string;
    sourceCategory: GarmentCategory;
    targetCategory: GarmentCategory;
    primaryColorName: string;
    primaryColorHex: string;
  }) => void;
  onDeleteProject: (projectId: string) => void;
}

export function ProjectsDashboard({
  projects,
  activeProjectId,
  user,
  authReady,
  onSignIn,
  onSignOut,
  onOpenProject,
  onCreateProject,
  onDeleteProject,
}: Props) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [sourceCat, setSourceCat] = useState<GarmentCategory>('casaco');
  const [targetCat, setTargetCat] = useState<GarmentCategory>('vestido');
  const [colorName, setColorName] = useState('Azul-Marinho');
  const [colorHex, setColorHex] = useState('#1D2D4A');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle =
      title.trim() ||
      `${GARMENT_CATEGORY_LABELS[sourceCat]} → ${GARMENT_CATEGORY_LABELS[targetCat]}`;
    onCreateProject({
      title: resolvedTitle,
      sourceCategory: sourceCat,
      targetCategory: targetCat,
      primaryColorName: colorName.trim() || 'Cor Original',
      primaryColorHex: colorHex,
    });
    setTitle('');
    setShowCreateForm(false);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Editorial Two-Column Studio Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E0DA] p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-mono-tabular text-[#5B6068]">
              Engenharia de Reconstrução Têxtil · Moldes Paramétricos 2D · Encaixe Real
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#17191C] leading-[1.1]">
              Transforme peças existentes em novos modelos fisicamente exequíveis.
            </h1>
            <p className="text-sm sm:text-base text-[#4A4F57] leading-relaxed max-w-2xl">
              Deconstrua qualquer peça original em painéis recuperáveis reais, preserve rigorosamente as cores e texturas fornecidas, gere moldes técnicos graduados em milímetros e comprove matematicamente que cada molde cabe nos tecidos disponíveis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenProject(activeProjectId)}
              className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap"
            >
              Continuar no Estúdio
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[#D4D1C8] bg-[#FBFAF8] text-[#17191C] hover:border-[#1E3A5F] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Iniciar Nova Transformação
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#E2E0DA] bg-[#EAE8E2] overflow-hidden min-h-[260px]">
          <img
            src={DEMO_ASSET_PATHS.atelierHero}
            alt="Mesa técnica de modelação e alfaiataria do Atelier ReForma com moldes em papel kraft, tesoura e tecidos de lã"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Full-width 4-column Engineering Principles & Workspace Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E0DA] p-5">
          <p className="text-xs text-[#5B6068]">Projetos Ativos</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            {projects.length}
          </p>
          <p className="text-xs text-[#5B6068] mt-1">Com conservação material verificada</p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-5">
          <p className="text-xs text-[#5B6068]">Categorias Suportadas</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            {ALL_CATEGORIES.length} × {ALL_CATEGORIES.length}
          </p>
          <p className="text-xs text-[#5B6068] mt-1">Origem e destino independentes</p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-5">
          <p className="text-xs text-[#5B6068]">Precisão Geométrica</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#1E3A5F] mt-1">
            1:1 mm
          </p>
          <p className="text-xs text-[#5B6068] mt-1">Exportação SVG, DXF e PDF A4/A3</p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs text-[#5B6068]">Sincronização Firebase</p>
            <p className="text-sm font-semibold text-[#17191C] mt-1 truncate">
              {!authReady
                ? 'A verificar sessão...'
                : user
                ? user.displayName || user.email || 'Sessão ativa'
                : 'Sessão local de atelier'}
            </p>
          </div>
          <div className="mt-2">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6068] hover:text-[#17191C]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Terminar sessão
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                <LogIn className="w-3.5 h-3.5" />
                Iniciar sessão Google (Cloud)
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Inline New Project Creation Form */}
      {showCreateForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#1E3A5F] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E0DA] pb-3">
            <h2 className="text-base font-semibold text-[#17191C]">
              Configurar Nova Transformação
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs text-[#5B6068] hover:text-[#17191C]"
            >
              Cancelar
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <div className="lg:col-span-2">
              <label htmlFor="new-proj-title" className="block text-xs font-medium text-[#374151] mb-1">
                Nome do Projeto
              </label>
              <input
                id="new-proj-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Sobretudo de Lã → Colete e Saia"
                className="w-full h-10 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              />
            </div>
            <div>
              <label htmlFor="new-proj-src" className="block text-xs font-medium text-[#374151] mb-1">
                Peça Original
              </label>
              <select
                id="new-proj-src"
                value={sourceCat}
                onChange={(e) => setSourceCat(e.target.value as GarmentCategory)}
                className="w-full h-10 px-2.5 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{GARMENT_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-proj-tgt" className="block text-xs font-medium text-[#374151] mb-1">
                Nova Peça Alvo
              </label>
              <select
                id="new-proj-tgt"
                value={targetCat}
                onChange={(e) => setTargetCat(e.target.value as GarmentCategory)}
                className="w-full h-10 px-2.5 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                {ALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{GARMENT_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-proj-col" className="block text-xs font-medium text-[#374151] mb-1">
                Cor Real Principal
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="new-proj-col"
                  type="color"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="w-10 h-10 border border-[#D4D1C8] p-0.5 bg-white shrink-0"
                />
                <input
                  type="text"
                  aria-label="Nome da cor principal"
                  value={colorName}
                  onChange={(e) => setColorName(e.target.value)}
                  className="w-full h-10 px-2 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
            >
              Criar e Abrir no Estúdio
            </button>
          </div>
        </form>
      )}

      {/* Projects List Table */}
      <section className="space-y-4">
        <div className="flex items-end justify-between border-b border-[#E2E0DA] pb-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#17191C]">
              Projetos de Transformação
            </h2>
            <p className="text-xs text-[#5B6068] mt-0.5">
              Cada projeto preserva fotografias originais, inventário de materiais, moldes versionados e relatório de viabilidade.
            </p>
          </div>
          {user && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#166534]">
              <Cloud className="w-3.5 h-3.5" />
              Ligado ao Firestore
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {projects.map((proj) => {
            const coverPhoto = proj.photos[0]?.dataUrl;
            const status = proj.report?.status;
            const statusText = proj.report?.statusLabelPt || 'Em preparação';
            const statusColor =
              status === 'fully_feasible'
                ? 'text-[#166534]'
                : status === 'feasible_with_modification' || status === 'insufficient_information'
                ? 'text-[#B45309]'
                : 'text-[#B91C1C]';

            return (
              <article key={proj.id} className="bg-white border border-[#E2E0DA] flex flex-col sm:flex-row overflow-hidden">
                <div className="sm:w-44 h-44 sm:h-auto bg-[#EAE8E2] shrink-0 overflow-hidden">
                  {coverPhoto ? (
                    <img
                      src={coverPhoto}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-xs text-white font-medium p-4 text-center"
                      style={{ backgroundColor: proj.materials[0]?.colorHex || '#1E3A5F' }}
                    >
                      {proj.materials[0]?.colorNamePt || 'Sem fotografia'}
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-[#5B6068]">
                      <span>{GARMENT_CATEGORY_LABELS[proj.sourceGarments[0]?.category || 'outro']}</span>
                      <span aria-hidden="true">→</span>
                      <span className="font-medium text-[#17191C]">{GARMENT_CATEGORY_LABELS[proj.targetCategory]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">Tam. {proj.standardSize}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#17191C] truncate">
                      {proj.title}
                    </h3>
                    <p className={`text-xs font-medium ${statusColor}`}>{statusText}</p>
                    <p className="text-xs font-mono-tabular text-[#5B6068]">
                      {proj.materials.length} material(is) · {proj.panels.length} painéis · Aproveitamento{' '}
                      {proj.report?.accounting.utilizationPercent ?? 0}%
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E0DA]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap"
                      >
                        Abrir Estúdio
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id, 12)}
                        className="text-xs text-[#4A4F57] hover:text-[#17191C] underline whitespace-nowrap"
                      >
                        Ver Encaixe 2D
                      </button>
                    </div>
                    {projects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj.id)}
                        aria-label={`Eliminar projeto ${proj.title}`}
                        className="p-1 text-[#5B6068] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
