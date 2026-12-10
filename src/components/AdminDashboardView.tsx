import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  Lock,
  LogIn,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { TransformationProjectState } from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';
import {
  MANUFACTURING_STATUS_LABELS_PT,
  type CustomerSummaryRecord,
  type ManufacturingRequest,
  type ManufacturingRequestStatus,
  type PartnerAtelier,
  type PlatformSettings,
} from '../types/platform';

type AdminTab = 'clientes' | 'ateliers' | 'projetos' | 'pedidos' | 'definicoes';

interface Props {
  isAdmin: boolean;
  adminEmail: string;
  onSignIn: () => void;
  customers: CustomerSummaryRecord[];
  partnerAteliers: PartnerAtelier[];
  projects: TransformationProjectState[];
  manufacturingRequests: ManufacturingRequest[];
  platformSettings: PlatformSettings;
  onUpdateAtelier: (atelier: PartnerAtelier, isAdminAction?: boolean) => Promise<void>;
  onUpdateRequestStatus: (
    requestId: string,
    nextStatus: ManufacturingRequestStatus,
    notes?: string
  ) => void;
  onSaveSettings: (settings: PlatformSettings) => Promise<void>;
}

export function AdminDashboardView({
  isAdmin,
  adminEmail,
  onSignIn,
  customers,
  partnerAteliers,
  projects,
  manufacturingRequests,
  platformSettings,
  onUpdateAtelier,
  onUpdateRequestStatus,
  onSaveSettings,
}: Props) {
  const [tab, setTab] = useState<AdminTab>('ateliers');
  const [draftSettings, setDraftSettings] = useState<PlatformSettings>(platformSettings);
  const [settingsSaved, setSettingsSaved] = useState(false);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16" data-testid="admin-access-gate">
        <div className="bg-white border border-[#E2E0DA] p-8 text-center space-y-4">
          <Lock className="w-8 h-8 text-[#1E3A5F] mx-auto" />
          <h1 className="font-display text-2xl font-semibold text-[#17191C]">
            Área Reservada à Administração
          </h1>
          <p className="text-sm text-[#4A4F57]">
            O acesso à gestão de clientes, ateliers parceiros, projetos, encomendas e definições da plataforma está restrito à conta de administração ({adminEmail}).
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
          >
            <LogIn className="w-4 h-4" />
            Entrar com Conta de Administração Google
          </button>
        </div>
      </div>
    );
  }

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings({
      ...draftSettings,
      updatedAt: new Date().toISOString(),
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6" data-testid="admin-dashboard-view">
      {/* Header */}
      <div className="border-b border-[#E2E0DA] pb-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-tabular text-[#5B6068]">
            Administração Atelier ReForma · Conta autenticada: {adminEmail}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Painel de Administração
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'ateliers', label: 'Ateliers', icon: Building2 },
              { id: 'pedidos', label: 'Pedidos e Encomendas', icon: ClipboardList },
              { id: 'projetos', label: 'Projetos', icon: FolderKanban },
              { id: 'clientes', label: 'Clientes', icon: Users },
              { id: 'definicoes', label: 'Definições', icon: Settings },
            ] as { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border ${
                  tab === item.id
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'bg-white text-[#17191C] border-[#D4D1C8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E0DA] p-4">
          <p className="text-xs text-[#5B6068]">Ateliers Parceiros</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            {partnerAteliers.length}
          </p>
          <p className="text-xs text-[#166534] mt-0.5">
            {partnerAteliers.filter((a) => a.isVerified).length} verificados
          </p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-4">
          <p className="text-xs text-[#5B6068]">Pedidos de Confeção</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#1E3A5F] mt-1">
            {manufacturingRequests.length}
          </p>
          <p className="text-xs text-[#5B6068] mt-0.5">
            {manufacturingRequests.filter((r) => r.status === 'pending_review').length} por analisar
          </p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-4">
          <p className="text-xs text-[#5B6068]">Projetos de Transformação</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            {projects.length}
          </p>
        </div>
        <div className="bg-white border border-[#E2E0DA] p-4">
          <p className="text-xs text-[#5B6068]">Clientes Registados</p>
          <p className="text-2xl font-semibold font-mono-tabular text-[#17191C] mt-1">
            {customers.length}
          </p>
        </div>
      </div>

      {/* Tab: Partner Ateliers */}
      {tab === 'ateliers' && (
        <section className="bg-white border border-[#E2E0DA] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
                <th className="py-3 px-4 font-medium">Atelier</th>
                <th className="py-3 px-4 font-medium">Localização</th>
                <th className="py-3 px-4 font-medium">Verificação</th>
                <th className="py-3 px-4 font-medium">Estado</th>
                <th className="py-3 px-4 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E0DA] text-xs">
              {partnerAteliers.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#17191C]">{a.name}</p>
                    <p className="text-[11px] text-[#5B6068]">{a.contactEmail}</p>
                  </td>
                  <td className="py-3 px-4 text-[#4A4F57]">{a.addressPt}</td>
                  <td className="py-3 px-4">
                    {a.isVerified ? (
                      <span className="inline-flex items-center gap-1 text-[#166534] font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verificado
                      </span>
                    ) : (
                      <span className="text-[#B45309]">Pendente</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={a.isActive ? 'text-[#166534]' : 'text-[#B91C1C]'}>
                      {a.isActive ? 'Ativo' : 'Suspenso'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateAtelier(
                          {
                            ...a,
                            isVerified: !a.isVerified,
                            updatedAt: new Date().toISOString(),
                          },
                          true
                        )
                      }
                      className="px-3 py-1.5 border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5"
                    >
                      {a.isVerified ? 'Remover verificação' : 'Verificar'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateAtelier(
                          {
                            ...a,
                            isActive: !a.isActive,
                            updatedAt: new Date().toISOString(),
                          },
                          true
                        )
                      }
                      className="px-3 py-1.5 border border-[#D4D1C8] text-[#4A4F57] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                    >
                      {a.isActive ? 'Suspender' : 'Reativar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Tab: Manufacturing Requests & Orders */}
      {tab === 'pedidos' && (
        <section className="bg-white border border-[#E2E0DA] overflow-x-auto">
          {manufacturingRequests.length === 0 ? (
            <p className="p-6 text-xs text-[#5B6068]">Ainda não existem pedidos de confeção registados.</p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
                  <th className="py-3 px-4 font-medium">Projeto / Peça</th>
                  <th className="py-3 px-4 font-medium">Cliente</th>
                  <th className="py-3 px-4 font-medium">Atelier</th>
                  <th className="py-3 px-4 font-medium">Orçamento</th>
                  <th className="py-3 px-4 font-medium">Estado</th>
                  <th className="py-3 px-4 font-medium text-right">Moderação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0DA] text-xs">
                {manufacturingRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="py-3 px-4 font-medium text-[#17191C]">{req.projectTitle}</td>
                    <td className="py-3 px-4 text-[#4A4F57]">{req.customerName}</td>
                    <td className="py-3 px-4 text-[#4A4F57]">{req.atelierName}</td>
                    <td className="py-3 px-4 font-mono-tabular">
                      {req.quotationPriceEur !== null
                        ? `${req.quotationPriceEur.toFixed(2)} € (${req.quotationLeadDays}d)`
                        : 'Sem orçamento'}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#1E3A5F]">
                      {MANUFACTURING_STATUS_LABELS_PT[req.status]}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {req.status !== 'completed' && req.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateRequestStatus(req.id, 'cancelled', 'Cancelado pela administração.')
                          }
                          className="px-2.5 py-1 border border-[#D4D1C8] text-[#B91C1C] hover:border-[#B91C1C]"
                        >
                          Cancelar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Tab: Transformation Projects */}
      {tab === 'projetos' && (
        <section className="bg-white border border-[#E2E0DA] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
                <th className="py-3 px-4 font-medium">Projeto</th>
                <th className="py-3 px-4 font-medium">Transformação</th>
                <th className="py-3 px-4 font-medium">Viabilidade</th>
                <th className="py-3 px-4 font-medium text-right">Aproveitamento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E0DA] text-xs">
              {projects.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-medium text-[#17191C]">{p.title}</td>
                  <td className="py-3 px-4 text-[#4A4F57]">
                    {GARMENT_CATEGORY_LABELS[p.sourceGarments[0]?.category || 'outro']} →{' '}
                    {GARMENT_CATEGORY_LABELS[p.targetCategory]}
                  </td>
                  <td className="py-3 px-4">{p.report?.simpleOutcomeLabelPt || '—'}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    {p.report?.accounting.utilizationPercent ?? 0}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Tab: Customers */}
      {tab === 'clientes' && (
        <section className="bg-white border border-[#E2E0DA] overflow-x-auto">
          {customers.length === 0 ? (
            <p className="p-6 text-xs text-[#5B6068]">
              Sem registos adicionais de clientes na nuvem para além da sessão atual.
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
                  <th className="py-3 px-4 font-medium">Nome</th>
                  <th className="py-3 px-4 font-medium">Perfil</th>
                  <th className="py-3 px-4 font-medium text-right">Atualizado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0DA] text-xs">
                {customers.map((c) => (
                  <tr key={c.uid}>
                    <td className="py-3 px-4 font-medium text-[#17191C]">{c.displayName}</td>
                    <td className="py-3 px-4 font-mono-tabular">
                      {c.accountIntent === 'atelier' ? 'Atelier' : 'Cliente'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#5B6068]">
                      {c.updatedAt.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Tab: Platform Settings */}
      {tab === 'definicoes' && (
        <form onSubmit={handleSaveSettingsSubmit} className="bg-white border border-[#E2E0DA] p-6 space-y-4 max-w-2xl">
          <h2 className="text-sm font-semibold text-[#17191C] border-b border-[#E2E0DA] pb-3">
            Definições Gerais da Plataforma
          </h2>
          <div>
            <label htmlFor="set-ann" className="block text-xs font-medium text-[#374151] mb-1">
              Aviso informativo na página inicial (deixe vazio para ocultar)
            </label>
            <input
              id="set-ann"
              type="text"
              value={draftSettings.announcementBannerPt}
              onChange={(e) =>
                setDraftSettings((prev) => ({ ...prev, announcementBannerPt: e.target.value }))
              }
              placeholder="Ex.: Novos ateliers parceiros disponíveis no Porto e em Braga."
              className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
            />
          </div>
          <div>
            <label htmlFor="set-email" className="block text-xs font-medium text-[#374151] mb-1">
              Email de apoio ao cliente
            </label>
            <input
              id="set-email"
              type="email"
              value={draftSettings.supportEmail}
              onChange={(e) =>
                setDraftSettings((prev) => ({ ...prev, supportEmail: e.target.value }))
              }
              className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
            />
          </div>
          <div>
            <label htmlFor="set-lead" className="block text-xs font-medium text-[#374151] mb-1">
              Nota padrão sobre prazos de confeção
            </label>
            <input
              id="set-lead"
              type="text"
              value={draftSettings.defaultLeadTimeNotePt}
              onChange={(e) =>
                setDraftSettings((prev) => ({ ...prev, defaultLeadTimeNotePt: e.target.value }))
              }
              className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#17191C]">
            <input
              type="checkbox"
              checked={draftSettings.allowNewAtelierRegistrations}
              onChange={(e) =>
                setDraftSettings((prev) => ({
                  ...prev,
                  allowNewAtelierRegistrations: e.target.checked,
                }))
              }
            />
            Permitir registo de novos ateliers parceiros na plataforma
          </label>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
            >
              Guardar Definições
            </button>
            {settingsSaved && (
              <span className="inline-flex items-center gap-1 text-xs text-[#166534] font-medium">
                <CheckCircle2 className="w-4 h-4" />
                Definições guardadas com sucesso.
              </span>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
