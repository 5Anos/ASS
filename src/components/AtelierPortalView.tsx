import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  MapPin,
  Plus,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { GarmentCategory } from '../types/garment';
import { GARMENT_CATEGORY_LABELS } from '../types/garment';
import {
  MANUFACTURING_STATUS_LABELS_PT,
  type ManufacturingRequest,
  type ManufacturingRequestStatus,
  type PartnerAtelier,
} from '../types/platform';
import { mmToCm } from '../engines/sizingAndGrading';
import { downloadTextFile } from '../engines/productionExport';

const SPECIALTY_OPTIONS: GarmentCategory[] = [
  'vestido',
  'saia',
  'blusa',
  'camisa',
  'top',
  'calcas',
  'calcoes',
  'casaco',
  'colete',
  'conjunto_duas_pecas',
  'macacao',
];

interface Props {
  partnerAteliers: PartnerAtelier[];
  manufacturingRequests: ManufacturingRequest[];
  allowAtelierRegistrations: boolean;
  currentUserUid: string | null;
  currentUserEmail: string | null;
  onSaveAtelierProfile: (atelier: PartnerAtelier) => Promise<void>;
  onSendQuotation: (
    requestId: string,
    quotationPriceEur: number,
    quotationLeadDays: number,
    notes: string
  ) => void;
  onUpdateRequestStatus: (
    requestId: string,
    nextStatus: ManufacturingRequestStatus,
    notes?: string
  ) => void;
}

export function AtelierPortalView({
  partnerAteliers,
  manufacturingRequests,
  allowAtelierRegistrations,
  currentUserUid,
  currentUserEmail,
  onSaveAtelierProfile,
  onSendQuotation,
  onUpdateRequestStatus,
}: Props) {
  const [subTab, setSubTab] = useState<'pedidos' | 'perfil'>('pedidos');
  const [activeAtelierId, setActiveAtelierId] = useState<string>(
    partnerAteliers[0]?.id || ''
  );
  const [selectedRequestId, setSelectedRequestId] = useState<string>('');

  // Quotation form state
  const [quotePrice, setQuotePrice] = useState<string>('95');
  const [quoteDays, setQuoteDays] = useState<string>('10');
  const [quoteNotes, setQuoteNotes] = useState<string>('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Register atelier form state
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('Lisboa');
  const [newRegion, setNewRegion] = useState('Lisboa');
  const [newAddress, setNewAddress] = useState('');
  const [newBio, setNewBio] = useState('');
  const [newSpecialties, setNewSpecialties] = useState<GarmentCategory[]>([
    'vestido',
    'saia',
    'casaco',
  ]);
  const [newServices, setNewServices] = useState(
    'Corte e confeção completa, Prova intermédia, Acabamento de alfaiataria'
  );
  const [newPriceFrom, setNewPriceFrom] = useState('65');
  const [newLeadDays, setNewLeadDays] = useState('10');
  const [newEmail, setNewEmail] = useState(currentUserEmail || '');
  const [newPhone, setNewPhone] = useState('');
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  const activeAtelier =
    partnerAteliers.find((a) => a.id === activeAtelierId) || partnerAteliers[0];

  const incomingRequests = activeAtelier
    ? manufacturingRequests.filter((r) => r.atelierId === activeAtelier.id)
    : [];

  const selectedRequest =
    incomingRequests.find((r) => r.id === selectedRequestId) || incomingRequests[0] || null;

  const handleQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    const priceNum = Number(quotePrice);
    const daysNum = Number(quoteDays);
    if (!Number.isFinite(priceNum) || priceNum <= 0 || !Number.isFinite(daysNum) || daysNum <= 0) {
      setActionFeedback('Introduza um valor em euros e um prazo em dias válidos.');
      return;
    }
    onSendQuotation(selectedRequest.id, priceNum, Math.round(daysNum), quoteNotes.trim());
    setQuoteNotes('');
    setActionFeedback(
      `Orçamento de ${priceNum.toFixed(2)} € (${Math.round(daysNum)} dias úteis) enviado ao cliente.`
    );
  };

  const toggleSpecialty = (cat: GarmentCategory) => {
    setNewSpecialties((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleRegisterAtelier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const now = new Date().toISOString();
    const atelier: PartnerAtelier = {
      id: `atelier-${Date.now()}`,
      ownerId: currentUserUid || `local-owner-${Date.now()}`,
      name: newName.trim(),
      city: newCity.trim() || 'Lisboa',
      region: newRegion.trim() || newCity.trim() || 'Portugal',
      addressPt: newAddress.trim() || newCity.trim() || 'Portugal',
      bioPt:
        newBio.trim() ||
        'Atelier parceiro especializado em transformação de vestuário e confeção por medida.',
      specialties: newSpecialties.length > 0 ? newSpecialties : ['vestido', 'saia'],
      servicesPt: newServices
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      typicalLeadDays: Math.max(1, Number(newLeadDays) || 10),
      indicativePriceFromEur: Math.max(10, Number(newPriceFrom) || 60),
      acceptingOrders: true,
      isVerified: false,
      isActive: true,
      contactEmail: newEmail.trim() || currentUserEmail || 'contacto@atelier.pt',
      phonePt: newPhone.trim() || '+351',
      updatedAt: now,
    };
    await onSaveAtelierProfile(atelier);
    setActiveAtelierId(atelier.id);
    setNewName('');
    setNewAddress('');
    setNewBio('');
    setProfileFeedback(
      'Atelier registado com sucesso! Ficou disponível para receber pedidos e aguarda verificação da administração.'
    );
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6" data-testid="atelier-portal-view">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E0DA] pb-4">
        <div>
          <p className="text-xs font-mono-tabular text-[#5B6068]">
            Área de Atelier Parceiro · Gestão de Orçamentos e Confeção
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
            Portal do Atelier Parceiro
          </h1>
          <p className="text-sm text-[#4A4F57] mt-1 max-w-2xl">
            Analise os pedidos recebidos com o dossier técnico completo, envie orçamentos transparentes ao cliente e acompanhe cada etapa da confeção.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('pedidos')}
            className={`px-4 py-2 text-xs font-medium border ${
              subTab === 'pedidos'
                ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                : 'bg-white text-[#17191C] border-[#D4D1C8]'
            }`}
          >
            Pedidos Recebidos ({incomingRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('perfil')}
            className={`px-4 py-2 text-xs font-medium border ${
              subTab === 'perfil'
                ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                : 'bg-white text-[#17191C] border-[#D4D1C8]'
            }`}
          >
            Perfil e Registo de Atelier
          </button>
        </div>
      </div>

      {/* Active Atelier Selector */}
      <div className="bg-white border border-[#E2E0DA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Building2 className="w-5 h-5 text-[#1E3A5F] shrink-0" />
          <div className="min-w-0">
            <label htmlFor="active-atelier-select" className="block text-[11px] text-[#5B6068]">
              Atelier ativo nesta sessão:
            </label>
            <select
              id="active-atelier-select"
              value={activeAtelier?.id || ''}
              onChange={(e) => {
                setActiveAtelierId(e.target.value);
                setSelectedRequestId('');
                setActionFeedback(null);
              }}
              className="mt-0.5 text-sm font-semibold text-[#17191C] bg-transparent border-b border-[#D4D1C8] pr-6 py-0.5"
            >
              {partnerAteliers.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.city}) — {manufacturingRequests.filter((r) => r.atelierId === a.id).length} pedido(s)
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeAtelier && (
          <div className="flex items-center gap-4 text-xs text-[#4A4F57]">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#5B6068]" />
              {activeAtelier.addressPt}
            </span>
            {activeAtelier.isVerified ? (
              <span className="inline-flex items-center gap-1 text-[#166534] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                Atelier Verificado
              </span>
            ) : (
              <span className="text-[#B45309] font-medium">Aguarda verificação</span>
            )}
          </div>
        )}
      </div>

      {/* TAB 1: Incoming Requests & Technical Pack */}
      {subTab === 'pedidos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Request List */}
          <div className="lg:col-span-4 bg-white border border-[#E2E0DA] divide-y divide-[#E2E0DA]">
            <div className="p-4 bg-[#FBFAF8]">
              <h2 className="text-sm font-semibold text-[#17191C]">
                Caixa de Pedidos ({incomingRequests.length})
              </h2>
            </div>

            {incomingRequests.length === 0 ? (
              <div className="p-6 text-xs text-[#5B6068] space-y-2">
                <p>Este atelier ainda não recebeu pedidos de orçamento.</p>
                <p>
                  Quando um cliente escolher este atelier no Passo 6 da transformação, o pedido e o dossier técnico completo aparecem imediatamente aqui.
                </p>
              </div>
            ) : (
              incomingRequests.map((req) => {
                const isSelected = selectedRequest?.id === req.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => {
                      setSelectedRequestId(req.id);
                      setActionFeedback(null);
                    }}
                    className={`w-full text-left p-4 space-y-1 transition-colors ${
                      isSelected ? 'bg-[#1E3A5F]/5' : 'hover:bg-[#FBFAF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#17191C] truncate">
                        {req.projectTitle}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#5B6068] shrink-0">
                        {req.id.slice(-6)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A4F57]">Cliente: {req.customerName}</p>
                    <p className="text-xs font-medium text-[#1E3A5F]">
                      {MANUFACTURING_STATUS_LABELS_PT[req.status]}
                    </p>
                    {req.quotationPriceEur !== null && (
                      <p className="text-[11px] font-mono-tabular text-[#166534]">
                        Orçamento: {req.quotationPriceEur.toFixed(2)} € · {req.quotationLeadDays} dias
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Selected Request Complete Technical Pack + Atelier Actions */}
          <div className="lg:col-span-8 space-y-5">
            {!selectedRequest ? (
              <div className="bg-white border border-[#E2E0DA] p-8 text-center text-sm text-[#5B6068]">
                Selecione um pedido na lista à esquerda para consultar o dossier técnico completo e responder ao cliente.
              </div>
            ) : (
              <>
                <div className="bg-white border border-[#E2E0DA] p-6 space-y-5" data-testid="atelier-request-detail">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E0DA] pb-4">
                    <div>
                      <p className="text-xs font-mono-tabular text-[#5B6068]">
                        Pedido {selectedRequest.id} · Estado: {MANUFACTURING_STATUS_LABELS_PT[selectedRequest.status]}
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-[#17191C] mt-0.5">
                        {selectedRequest.technicalPack.selectedDesign.title}
                      </h2>
                      <p className="text-xs text-[#4A4F57] mt-1">
                        Cliente: <strong>{selectedRequest.customerName}</strong>
                      </p>
                    </div>
                    {selectedRequest.technicalPack.patternSvgSnippet && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `moldes-${selectedRequest.id}.svg`,
                            selectedRequest.technicalPack.patternSvgSnippet || '',
                            'image/svg+xml'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Descarregar Moldes 1:1 (SVG)
                      </button>
                    )}
                  </div>

                  {selectedRequest.customerNotesPt && (
                    <div className="bg-[#FBFAF8] border border-[#E2E0DA] p-3 text-xs text-[#374151]">
                      <strong>Notas do cliente:</strong> {selectedRequest.customerNotesPt}
                    </div>
                  )}

                  {/* Technical Pack Summary Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="border border-[#E2E0DA] p-4 space-y-1.5">
                      <h3 className="font-semibold text-[#17191C]">Especificação e Medidas</h3>
                      <p className="text-[#4A4F57]">
                        Categoria: {GARMENT_CATEGORY_LABELS[selectedRequest.technicalPack.targetCategory]} ·{' '}
                        {selectedRequest.technicalPack.sizeMode === 'standard'
                          ? `Tam. ${selectedRequest.technicalPack.standardSize}`
                          : 'Por Medida'}{' '}
                        ({selectedRequest.technicalPack.fitPreference})
                      </p>
                      <p className="font-mono-tabular text-[#17191C]">
                        Busto {mmToCm(selectedRequest.technicalPack.confirmedMeasurementsMm.bust)} · Cintura{' '}
                        {mmToCm(selectedRequest.technicalPack.confirmedMeasurementsMm.waist)} · Anca{' '}
                        {mmToCm(selectedRequest.technicalPack.confirmedMeasurementsMm.fullHip)} · Ombros{' '}
                        {mmToCm(selectedRequest.technicalPack.confirmedMeasurementsMm.shoulderWidth)} cm
                      </p>
                      <p className="text-[#5B6068] pt-1">
                        Viabilidade: <strong>{selectedRequest.technicalPack.feasibilitySummaryPt}</strong>
                      </p>
                    </div>

                    <div className="border border-[#E2E0DA] p-4 space-y-1.5">
                      <h3 className="font-semibold text-[#17191C]">Inventário Têxtil e Encaixe</h3>
                      <p className="text-[#4A4F57]">
                        {selectedRequest.technicalPack.cuttingLayoutSummaryPt}
                      </p>
                      <ul className="space-y-1 pt-1">
                        {selectedRequest.technicalPack.materials.map((m) => (
                          <li key={m.id} className="flex items-center gap-2 text-[#374151]">
                            <span
                              className="w-3 h-3 border border-[#17191C]/20 shrink-0"
                              style={{ backgroundColor: m.colorHex }}
                            />
                            <span>
                              {m.name} ({m.colorNamePt}, {m.recoverableAreaM2.toFixed(2)} m²)
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Original Garment Photos */}
                  {selectedRequest.technicalPack.originalPhotos.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#17191C]">
                        Fotografias das Peças Originais
                      </h3>
                      <div className="flex flex-wrap gap-3">
                        {selectedRequest.technicalPack.originalPhotos.map((ph, idx) => (
                          <div key={idx} className="w-28 border border-[#E2E0DA] bg-[#FBFAF8] p-1.5">
                            {ph.dataUrl ? (
                              <img
                                src={ph.dataUrl}
                                alt={ph.label}
                                referrerPolicy="no-referrer"
                                className="w-full h-24 object-cover"
                              />
                            ) : (
                              <div className="w-full h-24 bg-[#EAE8E2] flex items-center justify-center text-[10px] text-[#5B6068]">
                                {ph.slot}
                              </div>
                            )}
                            <p className="text-[10px] text-[#5B6068] truncate mt-1">{ph.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pattern Pieces List */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#17191C]">
                      Peças de Molde ({selectedRequest.technicalPack.patternPieces.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {selectedRequest.technicalPack.patternPieces.map((p) => (
                        <div key={p.code} className="bg-[#FBFAF8] border border-[#E2E0DA] px-3 py-2 flex items-center justify-between">
                          <span className="font-medium text-[#17191C]">{p.name}</span>
                          <span className="font-mono-tabular text-[#5B6068]">
                            {p.quantity}× · {p.widthCm}×{p.heightCm} cm
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Atelier Workflow Actions */}
                <div className="bg-white border border-[#E2E0DA] p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-[#17191C]">
                    Ações do Atelier Parceiro
                  </h3>

                  {actionFeedback && (
                    <p className="text-xs text-[#166534] font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {actionFeedback}
                    </p>
                  )}

                  {selectedRequest.status === 'pending_review' && (
                    <form onSubmit={handleQuoteSubmit} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="q-price" className="block text-xs font-medium text-[#374151] mb-1">
                            Orçamento de confeção (€)
                          </label>
                          <input
                            id="q-price"
                            type="number"
                            step="1"
                            min="1"
                            required
                            value={quotePrice}
                            onChange={(e) => setQuotePrice(e.target.value)}
                            className="w-full h-9 px-3 text-sm font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                          />
                        </div>
                        <div>
                          <label htmlFor="q-days" className="block text-xs font-medium text-[#374151] mb-1">
                            Prazo estimado (dias úteis)
                          </label>
                          <input
                            id="q-days"
                            type="number"
                            step="1"
                            min="1"
                            required
                            value={quoteDays}
                            onChange={(e) => setQuoteDays(e.target.value)}
                            className="w-full h-9 px-3 text-sm font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="q-notes" className="block text-xs font-medium text-[#374151] mb-1">
                          Observações para o cliente (aviamentos, provas, entrega)
                        </label>
                        <textarea
                          id="q-notes"
                          rows={2}
                          value={quoteNotes}
                          onChange={(e) => setQuoteNotes(e.target.value)}
                          placeholder="Ex.: Inclui entretela, linha e uma prova presencial antes da bainha final."
                          className="w-full p-2.5 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Enviar Orçamento ao Cliente
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateRequestStatus(
                              selectedRequest.id,
                              'declined',
                              'Indisponibilidade de agenda neste momento.'
                            );
                            setActionFeedback('Pedido recusado e cliente notificado.');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-[#D4D1C8] text-[#B91C1C] hover:border-[#B91C1C]"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Recusar Pedido
                        </button>
                      </div>
                    </form>
                  )}

                  {selectedRequest.status === 'quoted' && (
                    <div className="space-y-3">
                      <p className="text-xs text-[#4A4F57]">
                        Orçamento enviado ({selectedRequest.quotationPriceEur?.toFixed(2)} € ·{' '}
                        {selectedRequest.quotationLeadDays} dias úteis). Aguarda confirmação do cliente.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateRequestStatus(
                            selectedRequest.id,
                            'declined',
                            'Orçamento retirado pelo atelier.'
                          );
                          setActionFeedback('Pedido recusado.');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#D4D1C8] text-[#B91C1C] hover:border-[#B91C1C]"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Recusar Pedido
                      </button>
                    </div>
                  )}

                  {selectedRequest.status === 'accepted' && (
                    <div className="space-y-3">
                      <p className="text-xs text-[#166534] font-medium">
                        O cliente aceitou o orçamento de {selectedRequest.quotationPriceEur?.toFixed(2)} €. Pode iniciar a confeção.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateRequestStatus(selectedRequest.id, 'in_production', 'Corte e confeção iniciados no atelier.');
                          setActionFeedback('Encomenda atualizada para Em confeção.');
                        }}
                        className="px-5 py-2.5 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
                      >
                        Iniciar Confeção
                      </button>
                    </div>
                  )}

                  {selectedRequest.status === 'in_production' && (
                    <div className="space-y-3">
                      <p className="text-xs text-[#4A4F57]">
                        Peça atualmente em confeção no atelier.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateRequestStatus(selectedRequest.id, 'ready_for_delivery', 'Peça finalizada e pronta para entrega.');
                          setActionFeedback('Encomenda marcada como Pronta para entrega.');
                        }}
                        className="px-5 py-2.5 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
                      >
                        Marcar como Pronto para Entrega
                      </button>
                    </div>
                  )}

                  {selectedRequest.status === 'ready_for_delivery' && (
                    <div className="space-y-3">
                      <p className="text-xs text-[#166534]">
                        Peça pronta para levantamento ou envio ao cliente.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateRequestStatus(selectedRequest.id, 'completed', 'Peça entregue ao cliente.');
                          setActionFeedback('Encomenda concluída com sucesso.');
                        }}
                        className="px-5 py-2.5 text-xs font-medium bg-[#166534] text-white hover:bg-[#14532D]"
                      >
                        Marcar Encomenda como Concluída
                      </button>
                    </div>
                  )}

                  {(selectedRequest.status === 'completed' ||
                    selectedRequest.status === 'declined' ||
                    selectedRequest.status === 'cancelled') && (
                    <p className="text-xs text-[#5B6068]">
                      Estado final registado: <strong>{MANUFACTURING_STATUS_LABELS_PT[selectedRequest.status]}</strong>.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Register / Manage Partner Atelier Profile */}
      {subTab === 'perfil' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E2E0DA] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#17191C]">
              Ateliers Parceiros Registados ({partnerAteliers.length})
            </h2>
            <div className="divide-y divide-[#E2E0DA] border-t border-b border-[#E2E0DA]">
              {partnerAteliers.map((a) => (
                <div key={a.id} className="py-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#17191C]">{a.name}</span>
                    <span className={a.isVerified ? 'text-[#166534]' : 'text-[#B45309]'}>
                      {a.isVerified ? 'Verificado' : 'Por verificar'}
                    </span>
                  </div>
                  <p className="text-[#5B6068]">
                    {a.addressPt} · Desde {a.indicativePriceFromEur} €
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E2E0DA] p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#17191C] border-b border-[#E2E0DA] pb-3">
              Registar Novo Atelier Parceiro
            </h2>
            {!allowAtelierRegistrations ? (
              <p className="text-xs text-[#B45309]">
                O registo de novos ateliers está temporariamente desativado pela administração.
              </p>
            ) : (
              <form onSubmit={handleRegisterAtelier} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="at-name" className="block text-xs font-medium text-[#374151] mb-1">
                      Nome do Atelier
                    </label>
                    <input
                      id="at-name"
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Ex.: Atelier Costura do Bairro"
                      className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="at-city" className="block text-xs font-medium text-[#374151] mb-1">
                      Cidade
                    </label>
                    <input
                      id="at-city"
                      type="text"
                      required
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="at-loc" className="block text-xs font-medium text-[#374151] mb-1">
                      Morada / Zona
                    </label>
                    <input
                      id="at-loc"
                      type="text"
                      value={newAddress}
                      onChange={(e) => setNewAddress(e.target.value)}
                      placeholder="Ex.: Rua de Campo de Ourique, Lisboa"
                      className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="at-reg" className="block text-xs font-medium text-[#374151] mb-1">
                      Região
                    </label>
                    <input
                      id="at-reg"
                      type="text"
                      value={newRegion}
                      onChange={(e) => setNewRegion(e.target.value)}
                      className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="at-price" className="block text-xs font-medium text-[#374151] mb-1">
                      Preço indicativo desde (€)
                    </label>
                    <input
                      id="at-price"
                      type="number"
                      min="10"
                      value={newPriceFrom}
                      onChange={(e) => setNewPriceFrom(e.target.value)}
                      className="w-full h-9 px-3 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="at-days" className="block text-xs font-medium text-[#374151] mb-1">
                      Prazo habitual (dias)
                    </label>
                    <input
                      id="at-days"
                      type="number"
                      min="1"
                      value={newLeadDays}
                      onChange={(e) => setNewLeadDays(e.target.value)}
                      className="w-full h-9 px-3 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="at-email" className="block text-xs font-medium text-[#374151] mb-1">
                      Email de contacto
                    </label>
                    <input
                      id="at-email"
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full h-9 px-3 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#374151]">
                    Especialidades do atelier
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALTY_OPTIONS.map((cat) => {
                      const active = newSpecialties.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleSpecialty(cat)}
                          className={`px-2.5 py-1 text-xs border ${
                            active
                              ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                              : 'bg-[#FBFAF8] text-[#17191C] border-[#D4D1C8]'
                          }`}
                        >
                          {GARMENT_CATEGORY_LABELS[cat]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="at-serv" className="block text-xs font-medium text-[#374151] mb-1">
                      Serviços prestados (separados por vírgula)
                    </label>
                    <input
                      id="at-serv"
                      type="text"
                      value={newServices}
                      onChange={(e) => setNewServices(e.target.value)}
                      className="w-full h-9 px-3 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                  <div>
                    <label htmlFor="at-phone" className="block text-xs font-medium text-[#374151] mb-1">
                      Telemóvel / Telefone
                    </label>
                    <input
                      id="at-phone"
                      type="text"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="+351 91..."
                      className="w-full h-9 px-3 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="at-desc" className="block text-xs font-medium text-[#374151] mb-1">
                    Apresentação do atelier
                  </label>
                  <textarea
                    id="at-desc"
                    rows={3}
                    value={newBio}
                    onChange={(e) => setNewBio(e.target.value)}
                    placeholder="Conte aos clientes a sua experiência em transformação e confeção por medida."
                    className="w-full p-2.5 text-xs bg-[#FBFAF8] border border-[#D4D1C8]"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Registar Atelier Parceiro
                </button>

                {profileFeedback && (
                  <p className="text-xs text-[#166534] font-medium">{profileFeedback}</p>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
