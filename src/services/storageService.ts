import {
  SEED_ACTION_PLANS,
  SEED_AREAS,
  SEED_COMPANY,
  SEED_COMPETENCIES,
  SEED_CYCLES,
  SEED_EVALUATIONS,
  SEED_FINDINGS,
  SEED_NOTIFICATIONS,
  SEED_POSITIONS,
  SEED_TEMPLATES,
  SEED_USERS,
} from '../data/seedData';

/**
 * Capa de persistencia local (localStorage).
 *
 * MIGRACIÓN A FIREBASE:
 * Al migrar a Firebase Firestore, esta capa puede reemplazarse por un adaptador
 * que utilice `getFirestore()` junto con `collection()`, `doc()`, `getDocs()`,
 * `setDoc()`, `updateDoc()` y `deleteDoc()` sin modificar ningún componente UI.
 */

export const STORAGE_KEYS = {
  INITIALIZED: 'tp_initialized_v1',
  SESSION_USER_ID: 'tp_session_user_id',
  COMPANY: 'tp_company',
  AREAS: 'tp_areas',
  POSITIONS: 'tp_positions',
  USERS: 'tp_users',
  COMPETENCIES: 'tp_competencies',
  TEMPLATES: 'tp_templates',
  CYCLES: 'tp_cycles',
  EVALUATIONS: 'tp_evaluations',
  FINDINGS: 'tp_findings',
  ACTION_PLANS: 'tp_action_plans',
  NOTIFICATIONS: 'tp_notifications',
} as const;

const LEGACY_KEYS = ['tp_pestel'] as const;

function purgeLegacyKeys(): void {
  LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
}

export function ensureSeedInitialized(): void {
  purgeLegacyKeys();
  if (localStorage.getItem(STORAGE_KEYS.INITIALIZED) === 'true') {
    return;
  }
  localStorage.setItem(STORAGE_KEYS.COMPANY, JSON.stringify(SEED_COMPANY));
  localStorage.setItem(STORAGE_KEYS.AREAS, JSON.stringify(SEED_AREAS));
  localStorage.setItem(STORAGE_KEYS.POSITIONS, JSON.stringify(SEED_POSITIONS));
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(SEED_USERS));
  localStorage.setItem(STORAGE_KEYS.COMPETENCIES, JSON.stringify(SEED_COMPETENCIES));
  localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(SEED_TEMPLATES));
  localStorage.setItem(STORAGE_KEYS.CYCLES, JSON.stringify(SEED_CYCLES));
  localStorage.setItem(STORAGE_KEYS.EVALUATIONS, JSON.stringify(SEED_EVALUATIONS));
  localStorage.setItem(STORAGE_KEYS.FINDINGS, JSON.stringify(SEED_FINDINGS));
  localStorage.setItem(STORAGE_KEYS.ACTION_PLANS, JSON.stringify(SEED_ACTION_PLANS));
  localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
  localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
}

export function resetAllDemoData(): void {
  purgeLegacyKeys();
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  ensureSeedInitialized();
}

export function readCollection<T>(key: string, fallback: T): T {
  ensureSeedInitialized();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeCollection<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
