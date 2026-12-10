import React, { useEffect, useState } from 'react';
import type {
  GarmentCategory,
  TransformationOutcomeRecord,
  TransformationProjectState,
} from './types/garment';
import { GARMENT_CATEGORY_LABELS } from './types/garment';
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
  type User,
} from './lib/firebase';
import { buildInitialDemoProjects } from './engines/visionAndRegistry';
import { reconstructPanelsFromSourceGarments } from './engines/deconstruction';
import { generateMaterialAwareProposals } from './engines/creativeIntelligence';
import { generateParametricPatterns } from './engines/patternDrafting';
import { runNestingAndFeasibility } from './engines/nesting';
import { generateSewingInstructions } from './engines/productionExport';
import { getStandardBodyMeasurementsMm } from './engines/sizingAndGrading';
import {
  deleteProjectFromFirestore,
  loadLocalBodyProfiles,
  loadLocalConsent,
  loadLocalOutcomes,
  loadLocalProjects,
  saveBodyProfileToFirestore,
  saveLocalBodyProfiles,
  saveLocalConsent,
  saveLocalOutcomes,
  saveLocalProjects,
  saveOutcomeToFirestore,
  saveProjectToFirestore,
  syncUserProfileToFirestore,
  type PrivacyConsentSettings,
  type SavedBodyProfile,
} from './services/projectPersistence';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProjectsDashboard } from './components/ProjectsDashboard';
import { StudioWorkflow } from './components/StudioWorkflow';
import { MeasurementsView } from './components/MeasurementsView';
import { EngineeringAiView } from './components/EngineeringAiView';

type AppTab = 'projetos' | 'estudio' | 'medidas' | 'engenharia';

function recalculateProjectEngineering(
  project: TransformationProjectState,
  regenerateDesignProposals = false
): TransformationProjectState {
  let designOptions = project.designOptions;
  let selectedDesignId = project.selectedDesignId;

  if (regenerateDesignProposals || designOptions.length === 0) {
    const proposals = generateMaterialAwareProposals({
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
    designOptions = proposals.map((p) => p.spec);
    if (!designOptions.some((d) => d.id === selectedDesignId)) {
      selectedDesignId = designOptions[0]?.id || '';
    }
  } else {
    // Keep target category & fit synchronized on the active spec
    designOptions = designOptions.map((d) =>
      d.id === selectedDesignId
        ? { ...d, targetCategory: project.targetCategory, fit: project.fitPreference }
        : d
    );
  }

  const activeDesign =
    designOptions.find((d) => d.id === selectedDesignId) || designOptions[0];
  if (!activeDesign) return project;

  const patterns = generateParametricPatterns({
    design: activeDesign,
    bodyMeasurementsMm: project.bodyMeasurementsMm,
    materials: project.materials,
    seamAllowanceOverrides: project.seamAllowanceOverrides,
  });

  const report = runNestingAndFeasibility({
    patterns,
    panels: project.panels,
    materials: project.materials,
    sourceGarments: project.sourceGarments,
    photos: project.photos,
    reconstructionMode: project.reconstructionMode,
  });

  const sewingInstructions = generateSewingInstructions({
    design: activeDesign,
    patterns,
    panels: project.panels,
    materials: project.materials,
    accessories: project.accessories,
    report,
  });

  return {
    ...project,
    designOptions,
    selectedDesignId: activeDesign.id,
    patterns,
    report,
    sewingInstructions,
    updatedAt: new Date().toISOString(),
  };
}

function AppShell() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'estudio' : 'projetos';
  });

  const [projects, setProjects] = useState<TransformationProjectState[]>(() => {
    return loadLocalProjects() || buildInitialDemoProjects();
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const initial = loadLocalProjects() || buildInitialDemoProjects();
    return initial[0]?.id || '';
  });

  const [bodyProfiles, setBodyProfiles] = useState<SavedBodyProfile[]>(() => loadLocalBodyProfiles());
  const [outcomes, setOutcomes] = useState<TransformationOutcomeRecord[]>(() => loadLocalOutcomes());
  const [consent, setConsent] = useState<PrivacyConsentSettings>(() => loadLocalConsent());

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);
  const [saveFeedbackPt, setSaveFeedbackPt] = useState<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        syncUserProfileToFirestore(firebaseUser, loadLocalConsent()).catch(() => {
          // Non-blocking initial sync
        });
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    saveLocalProjects(projects);
  }, [projects]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0];

  const handleUpdateActiveProject = (
    updater: (prev: TransformationProjectState) => TransformationProjectState,
    recalculate = false
  ) => {
    setProjects((prevList) =>
      prevList.map((proj) => {
        if (proj.id !== activeProject.id) return proj;
        const updated = updater(proj);
        return recalculate ? recalculateProjectEngineering(updated, false) : updated;
      })
    );
  };

  const handleReconstructPanels = () => {
    handleUpdateActiveProject((prev) => {
      const panels = reconstructPanelsFromSourceGarments(
        prev.sourceGarments,
        prev.materials,
        prev.reconstructionMode
      );
      return { ...prev, panels };
    }, true);
  };

  const handleGenerateProposals = () => {
    setProjects((prevList) =>
      prevList.map((proj) =>
        proj.id === activeProject.id
          ? recalculateProjectEngineering({ ...proj, currentStep: 10 }, true)
          : proj
      )
    );
  };

  const handleSelectProposal = (designId: string) => {
    handleUpdateActiveProject(
      (prev) => ({
        ...prev,
        selectedDesignId: designId,
        patternVersion: prev.patternVersion + 1,
      }),
      true
    );
  };

  const handleApproveProject = () => {
    handleUpdateActiveProject((prev) => ({
      ...prev,
      status: 'approved',
      approvedAt: new Date().toISOString(),
      currentStep: 15,
    }));
  };

  const handleCreateProject = (params: {
    title: string;
    sourceCategory: GarmentCategory;
    targetCategory: GarmentCategory;
    primaryColorName: string;
    primaryColorHex: string;
  }) => {
    const id = `proj-${Date.now()}`;
    const sgId = `sg-${Date.now()}`;
    const matId = 'MAT-001';
    const sg = {
      id: sgId,
      label: `${GARMENT_CATEGORY_LABELS[params.sourceCategory]} Original`,
      category: params.sourceCategory,
      condition: 'bom' as const,
      measurementsMm: {
        totalLength: 780,
        chestWidth: 560,
        waistWidth: 480,
        hipWidth: 540,
        shoulderWidth: 450,
        sleeveLength: 620,
        sleeveCircumference: 205,
        thighWidth: 320,
        hemWidth: 220,
      },
      measurementsConfirmed: false,
      notes: '',
    };
    const mat = {
      id: matId,
      sourceGarmentId: sgId,
      sourceGarmentLabel: sg.label,
      originalComponent: 'Tecido principal',
      name: `Tecido Principal (${params.primaryColorName})`,
      colorHex: params.primaryColorHex,
      colorNamePt: params.primaryColorName,
      textureType: 'liso' as const,
      construction: 'tecido_plano' as const,
      composition: 'A confirmar',
      compositionConfirmed: false,
      weightGsm: 240,
      thicknessMm: 0.9,
      stretchPercent: 0,
      stretchDirection: 'nenhuma' as const,
      drape: 'medio' as const,
      grainDirection: 'vertical' as const,
      hasNap: false,
      isDirectionalPrint: false,
      printRepeatMm: 0,
      isLining: false,
      allowVisibleReuse: true,
      confidence: 0.85,
    };
    const panels = reconstructPanelsFromSourceGarments([sg], [mat], 'mode_b_disassembled');
    const bodyM = getStandardBodyMeasurementsMm('M');
    const promptPt = `${GARMENT_CATEGORY_LABELS[params.targetCategory]} reto com acabamento limpo aproveitando apenas o tecido original.`;

    const baseProject: TransformationProjectState = {
      id,
      title: params.title,
      status: 'draft',
      currentStep: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      reconstructionMode: 'mode_b_disassembled',
      sourceGarments: [sg],
      photos: [],
      materials: [mat],
      accessories: [],
      consumables: [
        {
          id: `con-${Date.now()}`,
          name: 'Linha de costura nº 100',
          category: 'linha',
          specification: `Cor compatível com ${params.primaryColorName}`,
          estimatedQuantity: '1 bobine',
        },
      ],
      panels,
      targetCategory: params.targetCategory,
      sizeMode: 'standard',
      standardSize: 'M',
      fitPreference: 'regular',
      bodyMeasurementsMm: bodyM,
      designPromptPt: promptPt,
      designOptions: [],
      selectedDesignId: '',
      patternVersion: 1,
      patterns: [],
      report: null,
      sewingInstructions: [],
    };

    const evaluated = recalculateProjectEngineering(baseProject, true);
    setProjects((prev) => [evaluated, ...prev]);
    setActiveProjectId(evaluated.id);
    setActiveTab('estudio');
  };

  const handleDeleteProject = async (projectId: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== projectId);
      if (activeProjectId === projectId && next[0]) {
        setActiveProjectId(next[0].id);
      }
      return next;
    });
    if (user) {
      try {
        await deleteProjectFromFirestore(projectId);
      } catch {
        // Already logged via handleFirestoreError
      }
    }
  };

  const handleSaveCloud = async () => {
    setSavingCloud(true);
    setSaveFeedbackPt(null);
    saveLocalProjects(projects);
    try {
      if (user) {
        await saveProjectToFirestore(activeProject);
        setSaveFeedbackPt('Projeto guardado localmente e sincronizado no Cloud Firestore.');
      } else {
        setSaveFeedbackPt('Projeto guardado na sessão local. Inicie sessão Google em Projetos para sincronizar na nuvem.');
      }
    } catch {
      setSaveFeedbackPt('Guardado localmente. Erro de permissão ao sincronizar na nuvem.');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Erro no início de sessão Google:', err);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleSaveBodyProfile = async (profile: SavedBodyProfile) => {
    const next = [profile, ...bodyProfiles];
    setBodyProfiles(next);
    saveLocalBodyProfiles(next);
    if (user) {
      try {
        await saveBodyProfileToFirestore(profile);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  };

  const handleDeleteBodyProfile = (id: string) => {
    const next = bodyProfiles.filter((p) => p.id !== id);
    setBodyProfiles(next);
    saveLocalBodyProfiles(next);
  };

  const handleApplyBodyProfile = (profile: SavedBodyProfile) => {
    handleUpdateActiveProject(
      (prev) => ({
        ...prev,
        sizeMode: 'made_to_measure',
        standardSize: 'CUSTOM',
        fitPreference: profile.fitPreference,
        bodyMeasurementsMm: { ...profile.measurementsMm },
      }),
      true
    );
  };

  const handleRecordOutcome = async (
    raw: Omit<TransformationOutcomeRecord, 'id' | 'recordedAt' | 'eligibleForTrustedDataset'>
  ) => {
    const eligible =
      raw.maturityLevel === 'confirmed_successful_transformation' &&
      raw.cuttingVerified &&
      raw.sewingVerified &&
      raw.consentForTraining;

    const record: TransformationOutcomeRecord = {
      ...raw,
      id: `out-${Date.now()}`,
      recordedAt: new Date().toISOString(),
      eligibleForTrustedDataset: eligible,
    };

    const next = [record, ...outcomes];
    setOutcomes(next);
    saveLocalOutcomes(next);

    if (raw.maturityLevel === 'confirmed_successful_transformation' || raw.maturityLevel === 'physically_manufactured') {
      handleUpdateActiveProject((prev) => ({ ...prev, status: 'manufactured' }));
    }

    if (user) {
      try {
        await saveProjectToFirestore(activeProject);
        await saveOutcomeToFirestore(record);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  };

  const handleUpdateConsent = async (nextConsent: PrivacyConsentSettings) => {
    setConsent(nextConsent);
    saveLocalConsent(nextConsent);
    if (user) {
      try {
        await syncUserProfileToFirestore(user, nextConsent);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  };

  const handlePurgeTrainingData = () => {
    const revoked: PrivacyConsentSettings = {
      trainingConsent: false,
      photoTrainingConsent: false,
      measurementTrainingConsent: false,
      retentionDays: 90,
      gdprAccepted: true,
    };
    setConsent(revoked);
    saveLocalConsent(revoked);
    setOutcomes([]);
    saveLocalOutcomes([]);
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'projetos', label: 'Projetos' },
    { id: 'estudio', label: 'Estúdio' },
    { id: 'medidas', label: 'Medidas' },
    { id: 'engenharia', label: 'Engenharia e IA' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F2] text-[#17191C]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E0DA]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('projetos')}
            className="font-display text-2xl font-semibold tracking-tight text-[#17191C] whitespace-nowrap shrink-0"
          >
            Atelier ReForma
          </button>

          {/* Zone 2: 4 clean single-line text navigation links */}
          <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-7">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-[#1E3A5F] text-[#17191C]'
                      : 'border-transparent text-[#5B6068] hover:text-[#17191C]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('estudio')}
              className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
            >
              Abrir Estúdio
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Row (only < md) */}
        <nav
          aria-label="Navegação móvel"
          className="md:hidden border-t border-[#E2E0DA] px-4 flex items-center justify-between overflow-x-auto gap-4 bg-white"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 ${
                  active ? 'border-[#1E3A5F] text-[#17191C]' : 'border-transparent text-[#5B6068]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1">
        {activeTab === 'projetos' && (
          <ProjectsDashboard
            projects={projects}
            activeProjectId={activeProject.id}
            user={user}
            authReady={authReady}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenProject={(id, jumpStep) => {
              setActiveProjectId(id);
              if (jumpStep) {
                setProjects((prev) =>
                  prev.map((p) => (p.id === id ? { ...p, currentStep: jumpStep } : p))
                );
              }
              setActiveTab('estudio');
            }}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {activeTab === 'estudio' && activeProject && (
          <StudioWorkflow
            project={activeProject}
            onSetStep={(s) =>
              handleUpdateActiveProject((prev) => ({ ...prev, currentStep: s }))
            }
            onUpdateProject={handleUpdateActiveProject}
            onReconstructPanels={handleReconstructPanels}
            onGenerateProposals={handleGenerateProposals}
            onSelectProposal={handleSelectProposal}
            onApproveProject={handleApproveProject}
            onSaveCloud={handleSaveCloud}
            savingCloud={savingCloud}
            saveFeedbackPt={saveFeedbackPt}
            onRecordOutcome={handleRecordOutcome}
            trainingConsentGlobal={consent.trainingConsent}
            bodyProfiles={bodyProfiles}
            onApplyBodyProfile={handleApplyBodyProfile}
          />
        )}

        {activeTab === 'medidas' && (
          <MeasurementsView
            profiles={bodyProfiles}
            onSaveProfile={handleSaveBodyProfile}
            onDeleteProfile={handleDeleteBodyProfile}
            onApplyProfileToProject={handleApplyBodyProfile}
          />
        )}

        {activeTab === 'engenharia' && (
          <EngineeringAiView
            outcomes={outcomes}
            consent={consent}
            onUpdateConsent={handleUpdateConsent}
            onPurgeAllLocalTrainingData={handlePurgeTrainingData}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E0DA] bg-white mt-12">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5B6068]">
          <span>Atelier ReForma · Plataforma de Transformação de Vestuário e Reconstrução Têxtil</span>
          <span>Conservação material rigorosa · Execução determinística independente de APIs externas</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
