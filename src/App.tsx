import React, { useEffect, useState } from 'react';
import type {
  GarmentCategory,
  TransformationProjectState,
} from './types/garment';
import { GARMENT_CATEGORY_LABELS } from './types/garment';
import type {
  CustomerSummaryRecord,
  ManufacturingRequest,
  ManufacturingRequestStatus,
  PartnerAtelier,
  PlatformSettings,
} from './types/platform';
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
  applyManufacturingTransition,
  createManufacturingRequest,
  DEFAULT_PLATFORM_SETTINGS,
  SEED_PARTNER_ATELIERS,
} from './engines/manufacturingWorkflow';
import {
  deleteProjectFromFirestore,
  isPlatformAdminUser,
  loadAdminCustomersFromFirestore,
  loadBodyProfilesFromFirestore,
  loadLocalBodyProfiles,
  loadLocalManufacturingRequests,
  loadLocalPartnerAteliers,
  loadLocalPlatformSettings,
  loadLocalProjects,
  loadPartnerAteliersFromFirestore,
  loadPlatformSettingsFromFirestore,
  loadUserManufacturingRequestsFromFirestore,
  loadUserProjectsFromFirestore,
  PLATFORM_ADMIN_EMAIL,
  saveBodyProfileToFirestore,
  saveLocalBodyProfiles,
  saveLocalManufacturingRequests,
  saveLocalPartnerAteliers,
  saveLocalPlatformSettings,
  saveLocalProjects,
  saveManufacturingRequestToFirestore,
  savePartnerAtelierToFirestore,
  savePlatformSettingsToFirestore,
  saveProjectToFirestore,
  syncUserProfileToFirestore,
  type SavedBodyProfile,
} from './services/projectPersistence';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProjectsDashboard } from './components/ProjectsDashboard';
import { CustomerTransformationFlow } from './components/CustomerTransformationFlow';
import { MeasurementsView } from './components/MeasurementsView';
import { AtelierPortalView } from './components/AtelierPortalView';
import { AdminDashboardView } from './components/AdminDashboardView';

type AppTab = 'inicio' | 'transformar' | 'medidas' | 'atelier' | 'admin';

function recalculateProjectEngineering(
  project: TransformationProjectState,
  regenerateDesignProposals = false
): TransformationProjectState {
  let designOptions = project.designOptions;
  let selectedDesignId = project.selectedDesignId;
  const currentSelected = designOptions.find((d) => d.id === selectedDesignId);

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
      baseSpec: currentSelected,
    });
    designOptions = proposals.map((p) => p.spec);
    if (!designOptions.some((d) => d.id === selectedDesignId)) {
      selectedDesignId = designOptions[0]?.id || '';
    }
  } else {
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
    design: activeDesign,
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
    if (params.get('autostart') === '1') return 'transformar';
    return 'inicio';
  });

  const [projects, setProjects] = useState<TransformationProjectState[]>(() => {
    return loadLocalProjects() || buildInitialDemoProjects();
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const initial = loadLocalProjects() || buildInitialDemoProjects();
    return initial[0]?.id || '';
  });

  const [bodyProfiles, setBodyProfiles] = useState<SavedBodyProfile[]>(() =>
    loadLocalBodyProfiles()
  );
  const [partnerAteliers, setPartnerAteliers] = useState<PartnerAtelier[]>(() => {
    const local = loadLocalPartnerAteliers();
    return local && local.length > 0 ? local : SEED_PARTNER_ATELIERS;
  });
  const [manufacturingRequests, setManufacturingRequests] = useState<ManufacturingRequest[]>(() =>
    loadLocalManufacturingRequests()
  );
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() =>
    loadLocalPlatformSettings() || DEFAULT_PLATFORM_SETTINGS
  );
  const [adminCustomers, setAdminCustomers] = useState<CustomerSummaryRecord[]>([]);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);
  const [saveFeedbackPt, setSaveFeedbackPt] = useState<string | null>(null);

  const isAdmin = isPlatformAdminUser(user);

  // Hydrate public partner ateliers & settings + authenticated user data from Firestore
  useEffect(() => {
    void testFirestoreConnection();

    loadPartnerAteliersFromFirestore()
      .then((cloudAteliers) => {
        if (cloudAteliers && cloudAteliers.length > 0) {
          setPartnerAteliers((prev) => {
            const byId = new Map<string, PartnerAtelier>();
            for (const a of prev) byId.set(a.id, a);
            for (const a of cloudAteliers) byId.set(a.id, a);
            const merged = Array.from(byId.values());
            saveLocalPartnerAteliers(merged);
            return merged;
          });
        }
      })
      .catch(() => {});

    loadPlatformSettingsFromFirestore()
      .then((cloudSettings) => {
        if (cloudSettings) {
          setPlatformSettings(cloudSettings);
          saveLocalPlatformSettings(cloudSettings);
        }
      })
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        const userIsAdmin = isPlatformAdminUser(firebaseUser);
        syncUserProfileToFirestore(firebaseUser, 'customer').catch(() => {});

        loadUserProjectsFromFirestore()
          .then((cloudProjects) => {
            if (cloudProjects.length > 0) {
              setProjects((prev) => {
                const byId = new Map<string, TransformationProjectState>();
                for (const p of prev) byId.set(p.id, p);
                for (const p of cloudProjects) byId.set(p.id, p);
                return Array.from(byId.values());
              });
            }
          })
          .catch(() => {});

        loadBodyProfilesFromFirestore()
          .then((cloudProfiles) => {
            if (cloudProfiles.length > 0) {
              setBodyProfiles(cloudProfiles);
              saveLocalBodyProfiles(cloudProfiles);
            }
          })
          .catch(() => {});

        loadUserManufacturingRequestsFromFirestore()
          .then((cloudReqs) => {
            if (cloudReqs.length > 0) {
              setManufacturingRequests((prev) => {
                const byId = new Map<string, ManufacturingRequest>();
                for (const r of prev) byId.set(r.id, r);
                for (const r of cloudReqs) byId.set(r.id, r);
                const merged = Array.from(byId.values());
                saveLocalManufacturingRequests(merged);
                return merged;
              });
            }
          })
          .catch(() => {});

        if (userIsAdmin) {
          loadAdminCustomersFromFirestore()
            .then((custs) => setAdminCustomers(custs))
            .catch(() => {});
        }
      }
    });

    return unsub;
  }, []);

  useEffect(() => {
    saveLocalProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveLocalPartnerAteliers(partnerAteliers);
  }, [partnerAteliers]);

  useEffect(() => {
    saveLocalManufacturingRequests(manufacturingRequests);
  }, [manufacturingRequests]);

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

  const handleAnalyzeAndGenerate = () => {
    setProjects((prevList) =>
      prevList.map((proj) =>
        proj.id === activeProject.id
          ? recalculateProjectEngineering({ ...proj, currentStep: 4 }, true)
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
      confidence: 0.8,
    };
    const panels = reconstructPanelsFromSourceGarments([sg], [mat], 'mode_a_assembled');
    const bodyM = getStandardBodyMeasurementsMm('M');
    const promptPt = `${GARMENT_CATEGORY_LABELS[params.targetCategory]} com acabamento limpo aproveitando apenas o tecido fornecido.`;

    const baseProject: TransformationProjectState = {
      id,
      title: params.title,
      status: 'draft',
      currentStep: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      reconstructionMode: 'mode_a_assembled',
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
    setActiveTab('transformar');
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
        // Non-blocking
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
        setSaveFeedbackPt('Projeto guardado na conta.');
      } else {
        setSaveFeedbackPt('Guardado neste dispositivo. Entre com Google para sincronizar.');
      }
    } catch {
      setSaveFeedbackPt('Guardado localmente (falha ao sincronizar na nuvem).');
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
    const next = [profile, ...bodyProfiles.filter((p) => p.id !== profile.id)];
    setBodyProfiles(next);
    saveLocalBodyProfiles(next);
    if (user) {
      try {
        await saveBodyProfileToFirestore(profile);
      } catch {
        // Non-blocking
      }
    }
  };

  const handleSaveCurrentProfileQuick = (name: string) => {
    const profile: SavedBodyProfile = {
      id: `prof-${Date.now()}`,
      name,
      sizeMode: activeProject.sizeMode,
      standardSize: activeProject.standardSize,
      fitPreference: activeProject.fitPreference,
      measurementsMm: { ...activeProject.bodyMeasurementsMm },
      updatedAt: new Date().toISOString(),
    };
    void handleSaveBodyProfile(profile);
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

  // Partner Atelier & Manufacturing Request handlers
  const handleSubmitManufacturingRequest = async (params: {
    atelier: PartnerAtelier;
    customerName: string;
    customerEmail: string;
    customerNotes: string;
  }) => {
    const notesWithContact = params.customerEmail
      ? `${params.customerNotes ? `${params.customerNotes} · ` : ''}Contacto: ${params.customerEmail}`
      : params.customerNotes;

    const request = createManufacturingRequest({
      project: activeProject,
      atelier: params.atelier,
      customerId: user?.uid || 'local-customer',
      customerName: params.customerName,
      customerNotesPt: notesWithContact,
    });
    setManufacturingRequests((prev) => [request, ...prev]);
    if (user) {
      try {
        await saveManufacturingRequestToFirestore(request, true);
      } catch {
        // Local state already persisted
      }
    }
  };

  const transitionRequestAndSync = (
    requestId: string,
    nextStatus: ManufacturingRequestStatus,
    actorRole: 'customer' | 'atelier' | 'admin',
    actorName: string,
    notePt: string,
    quotation?: { priceEur: number; leadDays: number; notesPt: string }
  ) => {
    setManufacturingRequests((prev) =>
      prev.map((req) => {
        if (req.id !== requestId) return req;
        const { updated } = applyManufacturingTransition({
          request: req,
          nextStatus,
          actorRole,
          actorName,
          notePt,
          quotationPriceEur: quotation?.priceEur,
          quotationLeadDays: quotation?.leadDays,
          quotationNotesPt: quotation?.notesPt,
        });
        if (!updated) return req;
        if (user) {
          saveManufacturingRequestToFirestore(updated, false).catch(() => {});
        }
        return updated;
      })
    );
  };

  const handleCustomerAcceptQuote = (requestId: string) => {
    transitionRequestAndSync(
      requestId,
      'accepted',
      'customer',
      user?.displayName || 'Cliente',
      'Orçamento aceite pelo cliente. Encomenda confirmada.'
    );
  };

  const handleCustomerCancelRequest = (requestId: string) => {
    transitionRequestAndSync(
      requestId,
      'cancelled',
      'customer',
      user?.displayName || 'Cliente',
      'Pedido cancelado pelo cliente.'
    );
  };

  const handleAtelierSendQuotation = (
    requestId: string,
    quotationPriceEur: number,
    quotationLeadDays: number,
    notes: string
  ) => {
    transitionRequestAndSync(
      requestId,
      'quoted',
      'atelier',
      'Atelier Parceiro',
      notes || 'Orçamento enviado após análise técnica do pedido.',
      { priceEur: quotationPriceEur, leadDays: quotationLeadDays, notesPt: notes }
    );
  };

  const handleUpdateRequestStatus = (
    requestId: string,
    nextStatus: ManufacturingRequestStatus,
    notes?: string
  ) => {
    const actorRole = isAdmin ? 'admin' : 'atelier';
    const actorName = isAdmin ? 'Administração' : 'Atelier Parceiro';
    transitionRequestAndSync(
      requestId,
      nextStatus,
      actorRole,
      actorName,
      notes || ''
    );
  };

  const handleSaveAtelierProfile = async (
    atelier: PartnerAtelier,
    isAdminAction = false
  ) => {
    setPartnerAteliers((prev) => {
      const exists = prev.some((a) => a.id === atelier.id);
      return exists
        ? prev.map((a) => (a.id === atelier.id ? atelier : a))
        : [atelier, ...prev];
    });
    if (user) {
      try {
        await savePartnerAtelierToFirestore(atelier, isAdminAction);
      } catch {
        // Local persistence already updated
      }
    }
  };

  const handleSaveSettings = async (settings: PlatformSettings) => {
    setPlatformSettings(settings);
    saveLocalPlatformSettings(settings);
    if (user && isAdmin) {
      try {
        await savePlatformSettingsToFirestore(settings);
      } catch {
        // Saved locally
      }
    }
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'inicio', label: 'Início' },
    { id: 'transformar', label: 'Transformar' },
    { id: 'medidas', label: 'Medidas' },
    { id: 'atelier', label: 'Área Atelier' },
    { id: 'admin', label: 'Administração' },
  ];

  const activeProjectRequests = manufacturingRequests.filter(
    (r) => r.projectId === activeProject?.id
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#17191C]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E0DA]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('inicio')}
            className="font-display text-2xl font-semibold tracking-tight text-[#17191C] whitespace-nowrap shrink-0"
          >
            Atelier ReForma
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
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

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('transformar')}
              className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
            >
              Transformar Peça
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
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
        {activeTab === 'inicio' && (
          <ProjectsDashboard
            projects={projects}
            activeProjectId={activeProject.id}
            manufacturingRequests={manufacturingRequests}
            announcementPt={platformSettings.announcementBannerPt}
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
              setActiveTab('transformar');
            }}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
            onCustomerAcceptQuote={handleCustomerAcceptQuote}
            onCustomerCancelRequest={handleCustomerCancelRequest}
          />
        )}

        {activeTab === 'transformar' && activeProject && (
          <CustomerTransformationFlow
            project={activeProject}
            bodyProfiles={bodyProfiles}
            partnerAteliers={partnerAteliers}
            projectRequests={activeProjectRequests}
            customerNameDefault={user?.displayName || ''}
            customerEmailDefault={user?.email || ''}
            savingCloud={savingCloud}
            saveFeedbackPt={saveFeedbackPt}
            onSetStep={(s) =>
              handleUpdateActiveProject((prev) => ({ ...prev, currentStep: s }))
            }
            onUpdateProject={handleUpdateActiveProject}
            onReconstructPanels={handleReconstructPanels}
            onAnalyzeAndGenerate={handleAnalyzeAndGenerate}
            onSelectProposal={handleSelectProposal}
            onApplyBodyProfile={handleApplyBodyProfile}
            onSaveCurrentProfile={handleSaveCurrentProfileQuick}
            onSaveCloud={handleSaveCloud}
            onSubmitManufacturingRequest={handleSubmitManufacturingRequest}
            onCustomerAcceptQuote={handleCustomerAcceptQuote}
            onCustomerCancelRequest={handleCustomerCancelRequest}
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

        {activeTab === 'atelier' && (
          <AtelierPortalView
            partnerAteliers={partnerAteliers}
            manufacturingRequests={manufacturingRequests}
            allowAtelierRegistrations={platformSettings.allowNewAtelierRegistrations}
            currentUserUid={user?.uid || null}
            currentUserEmail={user?.email || null}
            onSaveAtelierProfile={(a) => handleSaveAtelierProfile(a, false)}
            onSendQuotation={handleAtelierSendQuotation}
            onUpdateRequestStatus={handleUpdateRequestStatus}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboardView
            isAdmin={isAdmin}
            adminEmail={PLATFORM_ADMIN_EMAIL}
            onSignIn={handleSignIn}
            customers={adminCustomers}
            partnerAteliers={partnerAteliers}
            projects={projects}
            manufacturingRequests={manufacturingRequests}
            platformSettings={platformSettings}
            onUpdateAtelier={handleSaveAtelierProfile}
            onUpdateRequestStatus={handleUpdateRequestStatus}
            onSaveSettings={handleSaveSettings}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E0DA] bg-white mt-12">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5B6068]">
          <span>Atelier ReForma · Transformação de Vestuário, Moldes à Medida e Ateliers Parceiros</span>
          <span>Apoio ao cliente: {platformSettings.supportEmail}</span>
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
