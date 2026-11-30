import {
  ActionPlan,
  ActionPlanStatus,
  ActionTask,
  ActionTaskStatus,
  FollowUpComment,
  ResourceType,
} from '../types';
import { SEED_ACTION_PLANS } from '../data/seedData';
import { generateId, getTodayISO, readCollection, STORAGE_KEYS, writeCollection } from './storageService';

/**
 * Servicio de planes de acción vinculados a hallazgos.
 *
 * MIGRACIÓN A FIRESTORE:
 * Colección `actionPlans/{planId}` con subcolección o arreglos de `tasks`, `resources` y `comments`.
 * La transición automática a VENCIDO puede ejecutarse en lecturas o mediante Cloud Scheduler.
 */

export function getResourceTypeLabel(type: ResourceType): string {
  switch (type) {
    case 'capacitacion':
      return 'Capacitación';
    case 'curso':
      return 'Curso';
    case 'mentoria':
      return 'Mentoría';
    case 'lectura':
      return 'Lectura';
  }
}

export function getPlanStatusLabel(status: ActionPlanStatus): string {
  switch (status) {
    case 'PENDIENTE':
      return 'Pendiente';
    case 'EN_PROGRESO':
      return 'En progreso';
    case 'VENCIDO':
      return 'Vencido';
    case 'COMPLETADO':
      return 'Completado';
  }
}

export function getTaskStatusLabel(status: ActionTaskStatus): string {
  switch (status) {
    case 'PENDIENTE':
      return 'Pendiente';
    case 'EN_PROGRESO':
      return 'En progreso';
    case 'COMPLETADA':
      return 'Completada';
    case 'VENCIDA':
      return 'Vencida';
  }
}

export function calculatePlanProgress(plan: ActionPlan): number {
  if (plan.tasks.length === 0) return plan.status === 'COMPLETADO' ? 100 : 0;
  const done = plan.tasks.filter((t) => t.status === 'COMPLETADA').length;
  return Math.round((done / plan.tasks.length) * 100);
}

export function isDueSoon(dueDate: string, status: string): boolean {
  if (status === 'COMPLETADA' || status === 'COMPLETADO' || status === 'VENCIDA' || status === 'VENCIDO') {
    return false;
  }
  const today = new Date(getTodayISO());
  const due = new Date(dueDate);
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= 5;
}

function normalizeOverduePlans(plans: ActionPlan[]): { plans: ActionPlan[]; changed: boolean } {
  const today = getTodayISO();
  let changed = false;

  const updated = plans.map((plan) => {
    if (plan.status === 'COMPLETADO') return plan;

    let tasksChanged = false;
    const nextTasks: ActionTask[] = plan.tasks.map((t) => {
      if (t.status !== 'COMPLETADA' && t.dueDate < today && t.status !== 'VENCIDA') {
        tasksChanged = true;
        return { ...t, status: 'VENCIDA' };
      }
      return t;
    });

    let nextPlanStatus: ActionPlanStatus = plan.status;
    if (plan.dueDate < today && plan.status !== 'VENCIDO') {
      nextPlanStatus = 'VENCIDO';
    } else if (
      plan.dueDate >= today &&
      plan.status === 'PENDIENTE' &&
      nextTasks.some((t) => t.status === 'EN_PROGRESO' || t.status === 'COMPLETADA')
    ) {
      nextPlanStatus = 'EN_PROGRESO';
    }

    if (tasksChanged || nextPlanStatus !== plan.status) {
      changed = true;
      return { ...plan, tasks: nextTasks, status: nextPlanStatus };
    }
    return plan;
  });

  return { plans: updated, changed };
}

export const actionPlanService = {
  getPlans(): ActionPlan[] {
    const raw = readCollection<ActionPlan[]>(STORAGE_KEYS.ACTION_PLANS, SEED_ACTION_PLANS);
    const { plans, changed } = normalizeOverduePlans(raw);
    if (changed) {
      writeCollection(STORAGE_KEYS.ACTION_PLANS, plans);
    }
    return plans;
  },

  getPlanById(id: string): ActionPlan | undefined {
    return this.getPlans().find((p) => p.id === id);
  },

  getPlansByCollaborator(collaboratorId: string): ActionPlan[] {
    return this.getPlans().filter((p) => p.collaboratorId === collaboratorId);
  },

  savePlan(
    plan: Omit<ActionPlan, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ): ActionPlan {
    const list = this.getPlans();
    if (plan.id) {
      const updatedList = list.map((p) => (p.id === plan.id ? { ...p, ...plan } : p));
      const normalized = normalizeOverduePlans(updatedList).plans;
      writeCollection(STORAGE_KEYS.ACTION_PLANS, normalized);
      return normalized.find((p) => p.id === plan.id)!;
    }
    const created: ActionPlan = {
      ...plan,
      id: generateId('plan'),
      createdAt: getTodayISO(),
    };
    const normalized = normalizeOverduePlans([created, ...list]).plans;
    writeCollection(STORAGE_KEYS.ACTION_PLANS, normalized);
    return normalized.find((p) => p.id === created.id)!;
  },

  updateTaskStatus(planId: string, taskId: string, status: ActionTaskStatus): ActionPlan | undefined {
    const plan = this.getPlanById(planId);
    if (!plan || plan.status === 'COMPLETADO') return undefined;

    const updatedTasks = plan.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status,
            completedAt: status === 'COMPLETADA' ? getTodayISO() : undefined,
          }
        : t
    );

    const anyStarted = updatedTasks.some((t) => t.status === 'EN_PROGRESO' || t.status === 'COMPLETADA');
    const nextPlanStatus: ActionPlanStatus =
      plan.dueDate < getTodayISO()
        ? 'VENCIDO'
        : anyStarted
          ? 'EN_PROGRESO'
          : 'PENDIENTE';

    return this.savePlan({
      ...plan,
      tasks: updatedTasks,
      status: nextPlanStatus,
    });
  },

  addComment(planId: string, authorId: string, authorName: string, content: string): ActionPlan | undefined {
    const plan = this.getPlanById(planId);
    if (!plan) return undefined;

    const newComment: FollowUpComment = {
      id: generateId('cmt'),
      authorId,
      authorName,
      content: content.trim(),
      createdAt: getTodayISO(),
    };

    return this.savePlan({
      ...plan,
      comments: [...plan.comments, newComment],
    });
  },

  closePlan(planId: string, effectivenessRating: number, closureSummary: string): ActionPlan | undefined {
    const plan = this.getPlanById(planId);
    if (!plan) return undefined;

    const updated: ActionPlan = {
      ...plan,
      status: 'COMPLETADO',
      effectivenessRating,
      closureSummary,
      closedAt: getTodayISO(),
    };

    const list = this.getPlans().map((p) => (p.id === planId ? updated : p));
    writeCollection(STORAGE_KEYS.ACTION_PLANS, list);
    return updated;
  },

  deletePlan(planId: string): void {
    const list = this.getPlans().filter((p) => p.id !== planId);
    writeCollection(STORAGE_KEYS.ACTION_PLANS, list);
  },
};
