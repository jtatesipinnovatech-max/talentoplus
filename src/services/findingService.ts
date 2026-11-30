import { Finding, FindingSeverity, FindingType } from '../types';
import { SEED_FINDINGS } from '../data/seedData';
import { generateId, getTodayISO, readCollection, STORAGE_KEYS, writeCollection } from './storageService';

/**
 * Servicio de hallazgos de evaluación.
 *
 * MIGRACIÓN A FIRESTORE:
 * Colección `findings/{findingId}` indexada por `collaboratorId` y `cycleId`.
 */

export function getFindingTypeLabel(type: FindingType): string {
  switch (type) {
    case 'BRECHA_CONOCIMIENTO':
      return 'Brecha de conocimiento';
    case 'COMPORTAMIENTO':
      return 'Comportamiento';
    case 'OPORTUNIDAD_MEJORA':
      return 'Oportunidad de mejora';
    case 'FORTALEZA':
      return 'Fortaleza';
  }
}

export function getSeverityLabel(severity: FindingSeverity): string {
  switch (severity) {
    case 'BAJA':
      return 'Baja';
    case 'MEDIA':
      return 'Media';
    case 'ALTA':
      return 'Alta';
    case 'CRITICA':
      return 'Crítica';
  }
}

export const findingService = {
  getFindings(): Finding[] {
    return readCollection<Finding[]>(STORAGE_KEYS.FINDINGS, SEED_FINDINGS);
  },

  getFindingById(id: string): Finding | undefined {
    return this.getFindings().find((f) => f.id === id);
  },

  getFindingsByCollaborator(collaboratorId: string): Finding[] {
    return this.getFindings().filter((f) => f.collaboratorId === collaboratorId);
  },

  saveFinding(
    finding: Omit<Finding, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ): Finding {
    const list = this.getFindings();
    if (finding.id) {
      const updated = list.map((f) => (f.id === finding.id ? { ...f, ...finding } : f));
      writeCollection(STORAGE_KEYS.FINDINGS, updated);
      return updated.find((f) => f.id === finding.id)!;
    }
    const created: Finding = {
      ...finding,
      id: generateId('fnd'),
      createdAt: getTodayISO(),
    };
    writeCollection(STORAGE_KEYS.FINDINGS, [created, ...list]);
    return created;
  },

  deleteFinding(id: string): void {
    const list = this.getFindings().filter((f) => f.id !== id);
    writeCollection(STORAGE_KEYS.FINDINGS, list);
  },
};
