import {
  Evaluation360,
  EvaluationCycle,
  EvaluationPerspective,
} from '../types';
import { SEED_CYCLES, SEED_EVALUATIONS } from '../data/seedData';
import { organizationService } from './organizationService';
import { generateId, getTodayISO, readCollection, STORAGE_KEYS, writeCollection } from './storageService';

/**
 * Servicio de ciclos de evaluación.
 *
 * MIGRACIÓN A FIRESTORE:
 * Colección `evaluationCycles/{cycleId}`. La generación automática de evaluaciones
 * al activar un ciclo puede ejecutarse mediante una Cloud Function o un `writeBatch()`.
 */

export const cycleService = {
  getCycles(): EvaluationCycle[] {
    return readCollection<EvaluationCycle[]>(STORAGE_KEYS.CYCLES, SEED_CYCLES);
  },

  getCycleById(id: string): EvaluationCycle | undefined {
    return this.getCycles().find((c) => c.id === id);
  },

  getActiveCycle(): EvaluationCycle | undefined {
    const cycles = this.getCycles();
    return cycles.find((c) => c.status === 'ACTIVO') ?? cycles[0];
  },

  saveCycle(
    cycle: Omit<EvaluationCycle, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ): EvaluationCycle {
    const list = this.getCycles();
    let saved: EvaluationCycle;
    if (cycle.id) {
      const updated = list.map((c) => (c.id === cycle.id ? { ...c, ...cycle } : c));
      writeCollection(STORAGE_KEYS.CYCLES, updated);
      saved = updated.find((c) => c.id === cycle.id)!;
    } else {
      saved = {
        ...cycle,
        id: generateId('cyc'),
        createdAt: getTodayISO(),
      };
      writeCollection(STORAGE_KEYS.CYCLES, [...list, saved]);
    }

    if (saved.status === 'ACTIVO') {
      this.generateEvaluationsForCycle(saved);
    }
    return saved;
  },

  activateCycle(cycleId: string): EvaluationCycle | undefined {
    const cycle = this.getCycleById(cycleId);
    if (!cycle) return undefined;
    const updated: EvaluationCycle = { ...cycle, status: 'ACTIVO' };
    this.saveCycle(updated);
    return updated;
  },

  closeCycle(cycleId: string): EvaluationCycle | undefined {
    const cycle = this.getCycleById(cycleId);
    if (!cycle) return undefined;
    const updated: EvaluationCycle = { ...cycle, status: 'CERRADO' };
    const list = this.getCycles().map((c) => (c.id === cycleId ? updated : c));
    writeCollection(STORAGE_KEYS.CYCLES, list);
    return updated;
  },

  updatePeerAssignments(cycleId: string, evaluateeId: string, peerIds: string[]): void {
    const cycle = this.getCycleById(cycleId);
    if (!cycle) return;
    const updatedCycle: EvaluationCycle = {
      ...cycle,
      peerAssignments: {
        ...cycle.peerAssignments,
        [evaluateeId]: peerIds,
      },
    };
    const list = this.getCycles().map((c) => (c.id === cycleId ? updatedCycle : c));
    writeCollection(STORAGE_KEYS.CYCLES, list);

    if (updatedCycle.status === 'ACTIVO') {
      this.generateEvaluationsForCycle(updatedCycle);
    }
  },

  generateEvaluationsForCycle(cycle: EvaluationCycle): number {
    const users = organizationService.getUsers().filter((u) => u.active);
    const evaluatees = users.filter(
      (u) => u.role === 'COLABORADOR' && cycle.areaIds.includes(u.areaId)
    );
    const existing = readCollection<Evaluation360[]>(STORAGE_KEYS.EVALUATIONS, SEED_EVALUATIONS);
    const created: Evaluation360[] = [];

    const hasEval = (evaluateeId: string, evaluatorId: string, perspective: EvaluationPerspective) =>
      existing.some(
        (e) =>
          e.cycleId === cycle.id &&
          e.evaluateeId === evaluateeId &&
          e.evaluatorId === evaluatorId &&
          e.perspective === perspective
      ) ||
      created.some(
        (e) =>
          e.cycleId === cycle.id &&
          e.evaluateeId === evaluateeId &&
          e.evaluatorId === evaluatorId &&
          e.perspective === perspective
      );

    for (const person of evaluatees) {
      if (cycle.activePerspectives.includes('AUTOEVALUACION')) {
        if (!hasEval(person.id, person.id, 'AUTOEVALUACION')) {
          created.push({
            id: generateId('ev'),
            cycleId: cycle.id,
            evaluateeId: person.id,
            evaluatorId: person.id,
            perspective: 'AUTOEVALUACION',
            status: 'PENDIENTE',
            scores: [],
            generalComment: '',
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (cycle.activePerspectives.includes('JEFE') && person.managerId) {
        if (!hasEval(person.id, person.managerId, 'JEFE')) {
          created.push({
            id: generateId('ev'),
            cycleId: cycle.id,
            evaluateeId: person.id,
            evaluatorId: person.managerId,
            perspective: 'JEFE',
            status: 'PENDIENTE',
            scores: [],
            generalComment: '',
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (cycle.activePerspectives.includes('PAR')) {
        const assignedPeers = cycle.peerAssignments[person.id] ?? [];
        for (const peerId of assignedPeers) {
          if (peerId !== person.id && !hasEval(person.id, peerId, 'PAR')) {
            created.push({
              id: generateId('ev'),
              cycleId: cycle.id,
              evaluateeId: person.id,
              evaluatorId: peerId,
              perspective: 'PAR',
              status: 'PENDIENTE',
              scores: [],
              generalComment: '',
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }

      if (cycle.activePerspectives.includes('SUBORDINADO')) {
        const directReports = users.filter((u) => u.managerId === person.id);
        for (const sub of directReports) {
          if (!hasEval(person.id, sub.id, 'SUBORDINADO')) {
            created.push({
              id: generateId('ev'),
              cycleId: cycle.id,
              evaluateeId: person.id,
              evaluatorId: sub.id,
              perspective: 'SUBORDINADO',
              status: 'PENDIENTE',
              scores: [],
              generalComment: '',
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }
    }

    if (created.length > 0) {
      writeCollection(STORAGE_KEYS.EVALUATIONS, [...existing, ...created]);
    }
    return created.length;
  },

  getCycleProgress(cycleId: string): { completed: number; total: number; percentage: number } {
    const evals = readCollection<Evaluation360[]>(STORAGE_KEYS.EVALUATIONS, SEED_EVALUATIONS).filter(
      (e) => e.cycleId === cycleId
    );
    const total = evals.length;
    const completed = evals.filter((e) => e.status === 'ENVIADA').length;
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { completed, total, percentage };
  },

  deleteCycle(cycleId: string): void {
    const list = this.getCycles().filter((c) => c.id !== cycleId);
    writeCollection(STORAGE_KEYS.CYCLES, list);
  },
};
