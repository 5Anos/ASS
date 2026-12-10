import React, { useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Cloud,
  LogIn,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import type { GarmentCategory, TransformationProjectState } from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';
import {
  MANUFACTURING_STATUS_LABELS_PT,
  type ManufacturingRequest,
} from '../types/platform';
import { DEMO_ASSET_PATHS } from '../engines/visionAndRegistry';
import type { User } from '../lib/firebase';

const ALL_CATEGORIES = Object.keys(GARMENT_CATEGORY_LABELS) as GarmentCategory[];

interface Props {
  projects: TransformationProjectState[];
  activeProjectId: string;
  manufacturingRequests: ManufacturingRequest[];
  announcementPt: string;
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
  onCustomerAcceptQuote: (requestId: string) => void;
  onCustomerCancelRequest: (requestId: string) => void;
}

export function ProjectsDashboard({
  projects,
  activeProjectId,
  manufacturingRequests,
  announcementPt,
  user,
  authReady,
  onSignIn,
  onSignOut,
  onOpenProject,
  onCreateProject,
  onDeleteProject,
  onCustomerAcceptQuote,
  onCustomerCancelRequest,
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
      {announcementPt.trim() && (
        <div className="bg-white border border-[#E2E0DA] px-5 py-3 text-xs text-[#374151] flex items-center justify-between gap-4">
          <span>{announcementPt}</span>
        </div>
      )}

      {/* Editorial Two-Column Customer Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E0DA] p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-mono-tabular text-[#5B6068]">
              Transformação de Vestuário · Moldes à Medida · Ateliers Parceiros em Portugal
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#17191C] leading-[1.1]">
              Dê uma nova vida às roupas que já tem.
            </h1>
            <p className="text-sm sm:text-base text-[#4A4F57] leading-relaxed max-w-2xl">
              Carregue fotografias das suas peças, indique as suas medidas e escolha a nova peça que gostaria de criar. Verificamos o tecido realmente recuperável, geramos os moldes à escala real 1:1 e deixamos-lhe a escolha: fazer em casa ou encomendar a um atelier parceiro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenProject(activeProjectId, 1)}
              className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap"
            >
              Continuar Transformação
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[#D4D1C8] bg-[#FBFAF8] text-[#17191C] hover:border-[#1E3A5F] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Nova Transformação
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#E2E0DA] bg-[#EAE8E2] overflow-hidden min-h-[260px]">
          <img
            src={DEMO_ASSET_PATHS.atelierHero}
            alt="Mesa de atelier com tecidos de lã, tesoura de alfaiate e moldes de costura em papel"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Clean 4-step How It Works + Account Sync Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E0DA] p-5">
          <p className="text-xs text-[#5B6068]">Os Meus Projetos</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            {projects.length}
          </p>
          <p className="text-xs text-[#5B6068] mt-1">Com tecido e moldes guardados</p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-5">
          <p className="text-xs text-[#5B6068]">Moldes 1:1 para Casa</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            PDF · SVG
          </p>
          <p className="text-xs text-[#5B6068] mt-1">Prontos a imprimir em A4 ou A3</p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-5">
          <p className="text-xs text-[#5B6068]">Pedidos em Ateliers</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#1E3A5F] mt-1">
            {manufacturingRequests.length}
          </p>
          <p className="text-xs text-[#5B6068] mt-1">Orçamentos e confeção profissional</p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs text-[#5B6068]">Conta e Nuvem</p>
            <p className="text-sm font-semibold text-[#17191C] mt-1 truncate">
              {!authReady
                ? 'A verificar sessão...'
                : user
                ? user.displayName || user.email || 'Sessão ativa'
                : 'Modo local (sem sessão)'}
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
                Entrar com Google
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Inline New Project Form */}
      {showCreateForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#1E3A5F] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E0DA] pb-3">
            <h2 className="text-base font-semibold text-[#17191C]">
              Começar Nova Transformação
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
                placeholder="Ex.: Casaco de Lã → Vestido Curto"
                className="w-full h-10 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              />
            </div>
            <div>
              <label htmlFor="new-proj-src" className="block text-xs font-medium text-[#374151] mb-1">
                Peça que já tem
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
                Peça que quer criar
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
                Cor Principal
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
              Criar Projeto e Carregar Fotos
            </button>
          </div>
        </form>
      )}

      {/* Projects Grid */}
      <section className="space-y-4">
        <div className="flex items-end justify-between border-b border-[#E2E0DA] pb-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#17191C]">
              Os Meus Projetos de Transformação
            </h2>
            <p className="text-xs text-[#5B6068] mt-0.5">
              Retome qualquer projeto para ajustar medidas, descarregar moldes ou pedir orçamento a um atelier.
            </p>
          </div>
          {user && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#166534]">
              <Cloud className="w-3.5 h-3.5" />
              Sincronizado na conta
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {projects.map((proj) => {
            const coverPhoto = proj.photos[0]?.dataUrl;
            const outcome = proj.report?.simpleOutcome;
            const statusText = proj.report?.simpleOutcomeLabelPt || 'Em preparação';
            const statusColor =
              outcome === 'feasible'
                ? 'text-[#166534]'
                : outcome === 'feasible_with_modifications' || outcome === 'insufficient_information'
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
                      <span className="font-mono-tabular">
                        {proj.sizeMode === 'standard' ? `Tam. ${proj.standardSize}` : 'Por Medida'}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#17191C] truncate">
                      {proj.title}
                    </h3>
                    <p className={`text-xs font-medium ${statusColor}`}>{statusText}</p>
                    <p className="text-xs font-mono-tabular text-[#5B6068]">
                      {proj.sourceGarments.length} peça(s) · Aproveitamento {proj.report?.accounting.utilizationPercent ?? 0}%
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E0DA]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap"
                      >
                        Abrir Projeto
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id, 6)}
                        className="text-xs text-[#4A4F57] hover:text-[#17191C] underline whitespace-nowrap"
                      >
                        Moldes / Encomendar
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

      {/* Customer's Active Partner Atelier Orders */}
      {manufacturingRequests.length > 0 && (
        <section className="bg-white border border-[#E2E0DA] p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E0DA] pb-3">
            <Building2 className="w-4 h-4 text-[#1E3A5F]" />
            <h2 className="font-display text-2xl font-semibold text-[#17191C]">
              Os Meus Pedidos em Ateliers Parceiros
            </h2>
          </div>

          <div className="divide-y divide-[#E2E0DA]">
            {manufacturingRequests.map((req) => (
              <div key={req.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#17191C]">
                    {req.projectTitle} · <span className="text-[#1E3A5F]">{req.atelierName}</span>
                  </p>
                  <p className="text-xs text-[#4A4F57]">
                    Estado: <strong className="text-[#17191C]">{MANUFACTURING_STATUS_LABELS_PT[req.status]}</strong>
                    {req.quotationPriceEur !== null && (
                      <span className="font-mono-tabular text-[#166534] ml-2">
                        · Orçamento: {req.quotationPriceEur.toFixed(2)} € ({req.quotationLeadDays} dias úteis)
                      </span>
                    )}
                  </p>
                  {(req.quotationNotesPt || req.atelierResponseNotesPt) && (
                    <p className="text-xs text-[#5B6068]">
                      Mensagem do atelier: &ldquo;{req.quotationNotesPt || req.atelierResponseNotesPt}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {req.status === 'quoted' && (
                    <button
                      type="button"
                      onClick={() => onCustomerAcceptQuote(req.id)}
                      className="px-4 py-2 text-xs font-medium bg-[#166534] text-white hover:bg-[#14532D]"
                    >
                      Aceitar Orçamento
                    </button>
                  )}
                  {(req.status === 'pending_review' || req.status === 'quoted') && (
                    <button
                      type="button"
                      onClick={() => onCustomerCancelRequest(req.id)}
                      className="px-3 py-2 text-xs font-medium border border-[#D4D1C8] text-[#5B6068] hover:text-[#B91C1C]"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
