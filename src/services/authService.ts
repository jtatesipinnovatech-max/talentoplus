import { User, UserRole } from '../types';
import { ensureSeedInitialized, readCollection, STORAGE_KEYS } from './storageService';
import { SEED_USERS } from '../data/seedData';

/**
 * Servicio de autenticación.
 *
 * MIGRACIÓN A FIREBASE AUTHENTICATION:
 * - `loginWithEmail`: reemplazar por `signInWithEmailAndPassword(auth, email, password)`
 *   y consultar el documento del usuario en Firestore (`users/{uid}`) para obtener rol, área y jefe.
 * - `getCurrentUser`: suscribirse a `onAuthStateChanged(auth, callback)`.
 * - `logout`: llamar a `signOut(auth)`.
 */

export const authService = {
  getCurrentUser(): User | null {
    ensureSeedInitialized();
    const userId = localStorage.getItem(STORAGE_KEYS.SESSION_USER_ID);
    if (!userId) return null;
    const users = readCollection<User[]>(STORAGE_KEYS.USERS, SEED_USERS);
    return users.find((u) => u.id === userId && u.active) ?? null;
  },

  loginWithEmail(email: string, password: string): { success: boolean; user?: User; error?: string } {
    ensureSeedInitialized();
    const normalized = email.trim().toLowerCase();
    const users = readCollection<User[]>(STORAGE_KEYS.USERS, SEED_USERS);
    const found = users.find((u) => u.email.toLowerCase() === normalized);

    if (!found) {
      return { success: false, error: 'No existe una cuenta registrada con ese correo electrónico.' };
    }
    if (!found.active) {
      return { success: false, error: 'Este usuario se encuentra inactivo. Contacte a Gestión Humana.' };
    }
    if (found.password !== password) {
      return { success: false, error: 'La contraseña ingresada es incorrecta.' };
    }

    localStorage.setItem(STORAGE_KEYS.SESSION_USER_ID, found.id);
    return { success: true, user: found };
  },

  demoLoginByRole(role: UserRole): User | null {
    ensureSeedInitialized();
    const users = readCollection<User[]>(STORAGE_KEYS.USERS, SEED_USERS);
    let target: User | undefined;
    if (role === 'GESTION_HUMANA') {
      target = users.find((u) => u.id === 'usr-gh') ?? users.find((u) => u.role === 'GESTION_HUMANA' && u.active);
    } else if (role === 'JEFE_DIRECTO') {
      target = users.find((u) => u.id === 'usr-jefe-tec') ?? users.find((u) => u.role === 'JEFE_DIRECTO' && u.active);
    } else {
      target = users.find((u) => u.id === 'usr-c1') ?? users.find((u) => u.role === 'COLABORADOR' && u.active);
    }

    if (target) {
      localStorage.setItem(STORAGE_KEYS.SESSION_USER_ID, target.id);
      return target;
    }
    return null;
  },

  logout(): void {
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER_ID);
  },
};
