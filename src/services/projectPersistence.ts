import {
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  handleFirestoreError,
  limit,
  OperationType,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type User,
} from '../lib/firebase';
import type {
  BodyMeasurementsMm,
  FitPreference,
  StandardSize,
  TransformationOutcomeRecord,
  TransformationProjectState,
} from '../types/garment';

const LOCAL_PROJECTS_KEY = 'atelier_reforma_projects_v1';
const LOCAL_PROFILES_KEY = 'atelier_reforma_body_profiles_v1';
const LOCAL_OUTCOMES_KEY = 'atelier_reforma_outcomes_v1';
const LOCAL_CONSENT_KEY = 'atelier_reforma_consent_v1';

export interface SavedBodyProfile {
  id: string;
  name: string;
  sizeMode: 'standard' | 'made_to_measure';
  standardSize: StandardSize;
  fitPreference: FitPreference;
  measurementsMm: BodyMeasurementsMm;
  updatedAt: string;
}

export interface PrivacyConsentSettings {
  trainingConsent: boolean;
  photoTrainingConsent: boolean;
  measurementTrainingConsent: boolean;
  retentionDays: number;
  gdprAccepted: boolean;
}

export const DEFAULT_PRIVACY_CONSENT: PrivacyConsentSettings = {
  trainingConsent: false,
  photoTrainingConsent: false,
  measurementTrainingConsent: false,
  retentionDays: 365,
  gdprAccepted: true,
};

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

/**
 * Strips heavy data URLs from project state before saving to Firestore
 * (Firestore documents have a 1MB limit; photos remain referenced by asset URL or local preview).
 */
function buildCompactFirestoreState(project: TransformationProjectState): Record<string, unknown> {
  return {
    id: project.id,
    targetCategory: project.targetCategory,
    sizeMode: project.sizeMode,
    standardSize: project.standardSize,
    fitPreference: project.fitPreference,
    designPromptPt: project.designPromptPt.slice(0, 800),
    selectedDesignId: project.selectedDesignId,
    patternVersion: project.patternVersion,
    sourceGarments: project.sourceGarments,
    materials: project.materials.map((m) => ({
      ...m,
      swatchDataUrl: m.swatchDataUrl?.startsWith('data:') ? '' : m.swatchDataUrl || '',
    })),
    accessories: project.accessories,
    consumables: project.consumables,
    panels: project.panels,
    bodyMeasurementsMm: project.bodyMeasurementsMm,
    photosMeta: project.photos.map((p) => ({
      id: p.id,
      sourceGarmentId: p.sourceGarmentId,
      slot: p.slot,
      label: p.label,
      dataUrl: p.dataUrl.startsWith('data:') ? '' : p.dataUrl,
      hasCalibrationRuler: p.hasCalibrationRuler,
      hasColorCard: p.hasColorCard,
      uploadedAt: p.uploadedAt,
    })),
  };
}

export function loadLocalProjects(): TransformationProjectState[] | null {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLocalProjects(projects: TransformationProjectState[]): void {
  try {
    // Strip huge base64 camera captures if localStorage gets tight
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignore quota errors on oversized local photos
  }
}

export function loadLocalBodyProfiles(): SavedBodyProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBodyProfiles(profiles: SavedBodyProfile[]): void {
  try {
    localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // ignore
  }
}

export function loadLocalOutcomes(): TransformationOutcomeRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_OUTCOMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalOutcomes(outcomes: TransformationOutcomeRecord[]): void {
  try {
    localStorage.setItem(LOCAL_OUTCOMES_KEY, JSON.stringify(outcomes));
  } catch {
    // ignore
  }
}

export function loadLocalConsent(): PrivacyConsentSettings {
  try {
    const raw = localStorage.getItem(LOCAL_CONSENT_KEY);
    if (!raw) return DEFAULT_PRIVACY_CONSENT;
    return { ...DEFAULT_PRIVACY_CONSENT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PRIVACY_CONSENT;
  }
}

export function saveLocalConsent(consent: PrivacyConsentSettings): void {
  try {
    localStorage.setItem(LOCAL_CONSENT_KEY, JSON.stringify(consent));
  } catch {
    // ignore
  }
}

/**
 * Syncs authenticated user profile and isolated PII record in Firestore.
 */
export async function syncUserProfileToFirestore(
  user: User,
  consent: PrivacyConsentSettings
): Promise<void> {
  const uid = sanitizeId(user.uid);
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  try {
    const existingSnap = await getDoc(doc(db, 'users', uid));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'users', uid), {
        displayName: (user.displayName || 'Utilizador Atelier').slice(0, 120),
        preferredUnit: 'cm',
        trainingConsent: consent.trainingConsent,
        photoTrainingConsent: consent.photoTrainingConsent,
        measurementTrainingConsent: consent.measurementTrainingConsent,
        retentionDays: consent.retentionDays,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName: (user.displayName || 'Utilizador Atelier').slice(0, 120),
        preferredUnit: 'cm',
        trainingConsent: consent.trainingConsent,
        photoTrainingConsent: consent.photoTrainingConsent,
        measurementTrainingConsent: consent.measurementTrainingConsent,
        retentionDays: consent.retentionDays,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  if (user.email) {
    try {
      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: user.email.slice(0, 254),
        gdprAccepted: consent.gdprAccepted,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export async function saveProjectToFirestore(
  project: TransformationProjectState
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(project.id);
  const path = `transformationProjects/${safeId}`;
  const ref = doc(db, 'transformationProjects', safeId);

  const payload = {
    ownerId: uid,
    title: project.title.slice(0, 160),
    status: project.status,
    currentStep: Math.max(1, Math.min(15, Math.round(project.currentStep))),
    sourceCategory: (project.sourceGarments[0]?.category || 'outro').slice(0, 64),
    targetCategory: project.targetCategory.slice(0, 64),
    reconstructionMode: project.reconstructionMode,
    feasibilityStatus: project.report?.status || 'insufficient_information',
    utilizationPercent: Math.max(0, Math.min(100, project.report?.accounting.utilizationPercent || 0)),
    materialCount: Math.min(50, project.materials.length),
    patternCount: Math.min(200, project.patterns.length),
    stateData: buildCompactFirestoreState(project),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        title: payload.title,
        status: payload.status,
        currentStep: payload.currentStep,
        sourceCategory: payload.sourceCategory,
        targetCategory: payload.targetCategory,
        reconstructionMode: payload.reconstructionMode,
        feasibilityStatus: payload.feasibilityStatus,
        utilizationPercent: payload.utilizationPercent,
        materialCount: payload.materialCount,
        patternCount: payload.patternCount,
        stateData: payload.stateData,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProjectFromFirestore(projectId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(projectId);
  try {
    await deleteDoc(doc(db, 'transformationProjects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `transformationProjects/${safeId}`);
  }
}

export async function listUserCloudProjects(): Promise<
  { id: string; title: string; status: string; targetCategory: string; utilizationPercent: number }[]
> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'transformationProjects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'Projeto sem título'),
        status: String(data.status || 'draft'),
        targetCategory: String(data.targetCategory || 'outro'),
        utilizationPercent: Number(data.utilizationPercent || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBodyProfileToFirestore(profile: SavedBodyProfile): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(profile.id);
  const path = `bodyProfiles/${safeId}`;
  const ref = doc(db, 'bodyProfiles', safeId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: profile.name.slice(0, 120),
        sizeMode: profile.sizeMode,
        standardSize: profile.standardSize,
        fitPreference: profile.fitPreference,
        measurementsMm: profile.measurementsMm,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        name: profile.name.slice(0, 120),
        sizeMode: profile.sizeMode,
        standardSize: profile.standardSize,
        fitPreference: profile.fitPreference,
        measurementsMm: profile.measurementsMm,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveOutcomeToFirestore(
  outcome: TransformationOutcomeRecord
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(outcome.id);
  const safeProjectId = sanitizeId(outcome.projectId);
  const path = `transformationOutcomes/${safeId}`;
  try {
    await setDoc(doc(db, 'transformationOutcomes', safeId), {
      ownerId: uid,
      projectId: safeProjectId,
      maturityLevel: outcome.maturityLevel,
      cuttingVerified: outcome.cuttingVerified,
      sewingVerified: outcome.sewingVerified,
      fitScore: Math.max(0, Math.min(5, outcome.fitScore)),
      notes: outcome.notes.slice(0, 1000),
      consentForTraining: outcome.consentForTraining,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
