import React, { useState } from 'react';
import { Plus, Trash2, CheckCircle2 } from 'lucide-react';
import type {
  BodyMeasurementsMm,
  FitPreference,
  StandardSize,
} from '../types/garment';
import {
  BODY_MEASUREMENT_FIELDS,
  cmToMm,
  EUROPEAN_SIZE_CHART_V1,
  getStandardBodyMeasurementsMm,
  mmToCm,
} from '../engines/sizingAndGrading';
import type { SavedBodyProfile } from '../services/projectPersistence';

const SIZES = Object.keys(EUROPEAN_SIZE_CHART_V1.sizes) as Exclude<StandardSize, 'CUSTOM'>[];

interface Props {
  profiles: SavedBodyProfile[];
  onSaveProfile: (profile: SavedBodyProfile) => void;
  onDeleteProfile: (id: string) => void;
  onApplyProfileToProject: (profile: SavedBodyProfile) => void;
}

export function MeasurementsView({
  profiles,
  onSaveProfile,
  onDeleteProfile,
  onApplyProfileToProject,
}: Props) {
  const [name, setName] = useState('');
  const [baseSize, setBaseSize] = useState<Exclude<StandardSize, 'CUSTOM'>>('M');
  const [fitPreference, setFitPreference] = useState<FitPreference>('regular');
  const [draftMm, setDraftMm] = useState<BodyMeasurementsMm>(getStandardBodyMeasurementsMm('M'));
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  const handleLoadBase = (sz: Exclude<StandardSize, 'CUSTOM'>) => {
    setBaseSize(sz);
    setDraftMm(getStandardBodyMeasurementsMm(sz));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const profile: SavedBodyProfile = {
      id: `prof-${Date.now()}`,
      name: name.trim() || `Perfil Personalizado (${baseSize})`,
      sizeMode: 'made_to_measure',
      standardSize: 'CUSTOM',
      fitPreference,
      measurementsMm: { ...draftMm },
      updatedAt: new Date().toISOString(),
    };
    onSaveProfile(profile);
    setName('');
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="border-b border-[#E2E0DA] pb-4">
        <p className="text-xs font-mono-tabular text-[#5B6068]">
          Sistema Antropométrico · Referência ISO 8559-1 / 8559-2 / 8559-3
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#17191C] mt-1">
          Medidas Corporais e Tabelas Versionadas
        </h1>
        <p className="text-sm text-[#4A4F57] mt-1 max-w-3xl">
          Crie perfis antropométricos reutilizáveis para confeção Por Medida (armazenados em milímetros internamente) e consulte a tabela europeia versionada.
        </p>
      </div>

      {/* Saved Body Profiles */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E2E0DA] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#17191C]">Perfis Antropométricos Guardados</h2>
          {appliedMsg && (
            <p className="text-xs text-[#166534] font-medium flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {appliedMsg}
            </p>
          )}
          {profiles.length === 0 ? (
            <p className="text-xs text-[#5B6068] py-4">
              Ainda não guardou nenhum perfil corporal personalizado. Utilize o formulário ao lado para criar o primeiro perfil Por Medida.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E0DA] border-t border-b border-[#E2E0DA]">
              {profiles.map((prof) => (
                <div key={prof.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#17191C]">{prof.name}</p>
                    <p className="text-xs font-mono-tabular text-[#5B6068] mt-0.5">
                      Peito {mmToCm(prof.measurementsMm.bust)} · Cintura {mmToCm(prof.measurementsMm.waist)} · Anca {mmToCm(prof.measurementsMm.fullHip)} cm
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyProfileToProject(prof);
                        setAppliedMsg(`Perfil "${prof.name}" aplicado ao projeto ativo no Estúdio.`);
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-[#1E3A5F] text-[#1E3A5F] hover:bg-[#1E3A5F]/5"
                    >
                      Aplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(prof.id)}
                      aria-label={`Remover perfil ${prof.name}`}
                      className="p-1.5 text-[#5B6068] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create Custom Body Profile Form */}
        <form onSubmit={handleSave} className="lg:col-span-7 bg-white border border-[#E2E0DA] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E0DA] pb-3">
            <h2 className="text-sm font-semibold text-[#17191C]">Novo Perfil Por Medida (cm)</h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#5B6068]">Pré-preencher base:</span>
              <select
                aria-label="Tamanho base para pré-preenchimento"
                value={baseSize}
                onChange={(e) => handleLoadBase(e.target.value as Exclude<StandardSize, 'CUSTOM'>)}
                className="h-8 px-2 font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                {SIZES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-[#374151] mb-1">
                Nome do Perfil / Cliente
              </label>
              <input
                id="prof-name"
                type="text"
                placeholder="Ex.: Carla — Medidas 2026"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              />
            </div>
            <div>
              <label htmlFor="prof-fit" className="block text-xs font-medium text-[#374151] mb-1">
                Preferência de Caimento
              </label>
              <select
                id="prof-fit"
                value={fitPreference}
                onChange={(e) => setFitPreference(e.target.value as FitPreference)}
                className="w-full h-9 px-3 text-sm bg-[#FBFAF8] border border-[#D4D1C8]"
              >
                <option value="close">Justo</option>
                <option value="regular">Regular</option>
                <option value="relaxed">Solto</option>
                <option value="oversized">Amplo</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
            {BODY_MEASUREMENT_FIELDS.slice(0, 12).map((field) => (
              <div key={field.key}>
                <label htmlFor={`new-b-${field.key}`} className="block text-[11px] text-[#5B6068] mb-1">
                  {field.labelPt} (cm)
                </label>
                <input
                  id={`new-b-${field.key}`}
                  type="number"
                  step="0.5"
                  value={mmToCm(draftMm[field.key])}
                  onChange={(e) =>
                    setDraftMm((prev) => ({
                      ...prev,
                      [field.key]: cmToMm(Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-8 px-2 text-xs font-mono-tabular bg-[#FBFAF8] border border-[#D4D1C8]"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49]"
            >
              <Plus className="w-3.5 h-3.5" />
              Guardar Perfil Corporal
            </button>
          </div>
        </form>
      </section>

      {/* Versioned ISO 8559 Reference Chart */}
      <section className="bg-white border border-[#E2E0DA] overflow-x-auto">
        <div className="p-5 border-b border-[#E2E0DA]">
          <h2 className="text-sm font-semibold text-[#17191C]">
            Tabela Versionada de Tamanhos Europeus ({EUROPEAN_SIZE_CHART_V1.versionId})
          </h2>
          <p className="text-xs text-[#5B6068] mt-0.5">
            {EUROPEAN_SIZE_CHART_V1.referenceStandardNotePt} Valores apresentados em cm (armazenados em mm).
          </p>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E0DA] text-xs text-[#5B6068] bg-[#FBFAF8]">
              <th className="py-3 px-4 font-medium">Tamanho</th>
              <th className="py-3 px-4 font-medium text-right">Altura</th>
              <th className="py-3 px-4 font-medium text-right">Busto/Peito</th>
              <th className="py-3 px-4 font-medium text-right">Cintura</th>
              <th className="py-3 px-4 font-medium text-right">Anca</th>
              <th className="py-3 px-4 font-medium text-right">Ombros</th>
              <th className="py-3 px-4 font-medium text-right">Comp. Braço</th>
              <th className="py-3 px-4 font-medium text-right">Entreperna</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E0DA] text-xs font-mono-tabular">
            {SIZES.map((sz) => {
              const row = EUROPEAN_SIZE_CHART_V1.sizes[sz];
              return (
                <tr key={sz} className="hover:bg-[#FBFAF8]">
                  <td className="py-2.5 px-4 font-semibold text-[#17191C]">{sz}</td>
                  <td className="py-2.5 px-4 text-right">{mmToCm(row.height)} cm</td>
                  <td className="py-2.5 px-4 text-right">{mmToCm(row.bust)} cm</td>
                  <td className="py-2.5 px-4 text-right">{mmToCm(row.waist)} cm</td>
                  <td className="py-2.5 px-4 text-right">{mmToCm(row.fullHip)} cm</td>
                  <td className="py-2.5 px-4 text-right">{mmToCm(row.shoulderWidth)} cm</td>
                  <td className="py-2.5 px-4 text-right">{mmToCm(row.armLength)} cm</td>
                  <td className="py-2.5 px-4 text-right">{mmToCm(row.inseam)} cm</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
