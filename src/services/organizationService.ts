import { Area, Company, Position, User } from '../types';
import {
  SEED_AREAS,
  SEED_COMPANY,
  SEED_POSITIONS,
  SEED_USERS,
} from '../data/seedData';
import { generateId, readCollection, STORAGE_KEYS, writeCollection } from './storageService';

/**
 * Servicio organizacional (empresa, áreas, cargos y usuarios).
 *
 * MIGRACIÓN A FIRESTORE:
 * Colecciones recomendadas: `companies/{id}`, `areas/{id}`, `positions/{id}`, `users/{uid}`.
 * Las operaciones CRUD se conectan directamente con `getDocs`, `setDoc`, `updateDoc` y `deleteDoc`.
 */

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export const organizationService = {
  getCompany(): Company {
    return readCollection<Company>(STORAGE_KEYS.COMPANY, SEED_COMPANY);
  },

  updateCompany(data: Partial<Company>): Company {
    const current = this.getCompany();
    const updated = { ...current, ...data };
    writeCollection(STORAGE_KEYS.COMPANY, updated);
    return updated;
  },

  // Áreas
  getAreas(): Area[] {
    return readCollection<Area[]>(STORAGE_KEYS.AREAS, SEED_AREAS);
  },

  saveArea(area: Omit<Area, 'id'> & { id?: string }): Area {
    const areas = this.getAreas();
    if (area.id) {
      const updated = areas.map((a) => (a.id === area.id ? { ...a, ...area } : a));
      writeCollection(STORAGE_KEYS.AREAS, updated);
      return updated.find((a) => a.id === area.id)!;
    }
    const created: Area = { ...area, id: generateId('area') };
    writeCollection(STORAGE_KEYS.AREAS, [...areas, created]);
    return created;
  },

  deleteArea(id: string): void {
    const areas = this.getAreas().filter((a) => a.id !== id);
    writeCollection(STORAGE_KEYS.AREAS, areas);
  },

  // Cargos
  getPositions(): Position[] {
    return readCollection<Position[]>(STORAGE_KEYS.POSITIONS, SEED_POSITIONS);
  },

  savePosition(pos: Omit<Position, 'id'> & { id?: string }): Position {
    const list = this.getPositions();
    if (pos.id) {
      const updated = list.map((p) => (p.id === pos.id ? { ...p, ...pos } : p));
      writeCollection(STORAGE_KEYS.POSITIONS, updated);
      return updated.find((p) => p.id === pos.id)!;
    }
    const created: Position = { ...pos, id: generateId('pos') };
    writeCollection(STORAGE_KEYS.POSITIONS, [...list, created]);
    return created;
  },

  deletePosition(id: string): void {
    const list = this.getPositions().filter((p) => p.id !== id);
    writeCollection(STORAGE_KEYS.POSITIONS, list);
  },

  // Usuarios
  getUsers(): User[] {
    return readCollection<User[]>(STORAGE_KEYS.USERS, SEED_USERS);
  },

  getUserById(id: string): User | undefined {
    return this.getUsers().find((u) => u.id === id);
  },

  getCollaborators(): User[] {
    return this.getUsers().filter((u) => u.role === 'COLABORADOR' && u.active);
  },

  getManagers(): User[] {
    return this.getUsers().filter((u) => u.role === 'JEFE_DIRECTO' && u.active);
  },

  getTeamByManager(managerId: string): User[] {
    return this.getUsers().filter((u) => u.managerId === managerId && u.active);
  },

  saveUser(user: Omit<User, 'id' | 'avatarInitials'> & { id?: string; avatarInitials?: string }): User {
    const list = this.getUsers();
    const avatarInitials = user.avatarInitials || computeInitials(user.name);
    if (user.id) {
      const updated = list.map((u) =>
        u.id === user.id ? { ...u, ...user, avatarInitials } : u
      );
      writeCollection(STORAGE_KEYS.USERS, updated);
      return updated.find((u) => u.id === user.id)!;
    }
    const created: User = {
      ...user,
      id: generateId('usr'),
      avatarInitials,
    };
    writeCollection(STORAGE_KEYS.USERS, [...list, created]);
    return created;
  },

  deleteUser(id: string): void {
    const list = this.getUsers().filter((u) => u.id !== id);
    writeCollection(STORAGE_KEYS.USERS, list);
  },
};
