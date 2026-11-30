import { AppNotification, User } from '../types';
import { SEED_NOTIFICATIONS } from '../data/seedData';
import { actionPlanService, isDueSoon } from './actionPlanService';
import { evaluationService } from './evaluationService';
import { organizationService } from './organizationService';
import { generateId, getTodayISO, readCollection, STORAGE_KEYS, writeCollection } from './storageService';

/**
 * Servicio de notificaciones y recordatorios internos.
 *
 * MIGRACIÓN A FIRESTORE:
 * Colección `notifications/{notificationId}` filtrada por `userId`,
 * alimentada por Cloud Functions ante cambios de estado o fechas límite.
 */

export const notificationService = {
  getStoredNotifications(): AppNotification[] {
    return readCollection<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, SEED_NOTIFICATIONS);
  },

  getNotificationsForUser(user: User): AppNotification[] {
    const stored = this.getStoredNotifications().filter((n) => n.userId === user.id);

    // Recordatorios dinámicos en tiempo real según reglas de negocio
    const dynamicReminders: AppNotification[] = [];
    const pendingEvals = evaluationService
      .getEvaluationsByEvaluator(user.id)
      .filter((e) => e.status !== 'ENVIADA');

    if (pendingEvals.length > 0 && !stored.some((n) => n.id === `dyn-eval-${user.id}`)) {
      dynamicReminders.push({
        id: `dyn-eval-${user.id}`,
        userId: user.id,
        title: 'Evaluaciones 360° pendientes',
        message: `Tienes ${pendingEvals.length} evaluación${pendingEvals.length > 1 ? 'es' : ''} pendiente${pendingEvals.length > 1 ? 's' : ''} por enviar.`,
        type: 'EVALUACION',
        linkTo: '/evaluaciones',
        read: false,
        createdAt: getTodayISO(),
      });
    }

    const plans = actionPlanService.getPlans();
    const relevantPlans =
      user.role === 'GESTION_HUMANA'
        ? plans
        : user.role === 'JEFE_DIRECTO'
          ? plans.filter((p) => {
              const colab = organizationService.getUserById(p.collaboratorId);
              return colab?.managerId === user.id;
            })
          : plans.filter((p) => p.collaboratorId === user.id);

    const overdueCount = relevantPlans.filter((p) => p.status === 'VENCIDO').length;
    const dueSoonTasks = relevantPlans
      .flatMap((p) => p.tasks)
      .filter((t) => isDueSoon(t.dueDate, t.status)).length;

    if (overdueCount > 0 && !stored.some((n) => n.id === `dyn-overdue-${user.id}`)) {
      dynamicReminders.push({
        id: `dyn-overdue-${user.id}`,
        userId: user.id,
        title: 'Planes de acción vencidos',
        message: `Hay ${overdueCount} plan${overdueCount > 1 ? 'es' : ''} de acción vencido${overdueCount > 1 ? 's' : ''} que requiere${overdueCount > 1 ? 'n' : ''} atención.`,
        type: 'PLAN_ACCION',
        linkTo: '/planes-accion',
        read: false,
        createdAt: getTodayISO(),
      });
    }

    if (dueSoonTasks > 0 && !stored.some((n) => n.id === `dyn-soon-${user.id}`)) {
      dynamicReminders.push({
        id: `dyn-soon-${user.id}`,
        userId: user.id,
        title: 'Tareas próximas a vencer',
        message: `Existen ${dueSoonTasks} tarea${dueSoonTasks > 1 ? 's' : ''} con vencimiento en los próximos 5 días.`,
        type: 'PLAN_ACCION',
        linkTo: '/planes-accion',
        read: false,
        createdAt: getTodayISO(),
      });
    }

    const combined = [...dynamicReminders, ...stored];
    // Dedup by id
    const map = new Map<string, AppNotification>();
    for (const n of combined) {
      map.set(n.id, n);
    }
    return Array.from(map.values()).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },

  markAsRead(notificationId: string, userId: string): void {
    const stored = this.getStoredNotifications();
    const exists = stored.some((n) => n.id === notificationId);
    if (exists) {
      writeCollection(
        STORAGE_KEYS.NOTIFICATIONS,
        stored.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
    } else {
      // Persistir lectura de recordatorio dinámico
      const placeholder: AppNotification = {
        id: notificationId,
        userId,
        title: 'Recordatorio atendido',
        message: 'Recordatorio marcado como leído.',
        type: 'SISTEMA',
        linkTo: '/',
        read: true,
        createdAt: getTodayISO(),
      };
      writeCollection(STORAGE_KEYS.NOTIFICATIONS, [...stored, placeholder]);
    }
  },

  markAllAsRead(user: User): void {
    const allForUser = this.getNotificationsForUser(user);
    const stored = this.getStoredNotifications();
    const map = new Map<string, AppNotification>();
    stored.forEach((n) => map.set(n.id, n));
    allForUser.forEach((n) => map.set(n.id, { ...n, read: true }));
    writeCollection(STORAGE_KEYS.NOTIFICATIONS, Array.from(map.values()));
  },

  sendReminder(userId: string, title: string, message: string, linkTo: string): AppNotification {
    const stored = this.getStoredNotifications();
    const item: AppNotification = {
      id: generateId('not'),
      userId,
      title,
      message,
      type: 'SISTEMA',
      linkTo,
      read: false,
      createdAt: getTodayISO(),
    };
    writeCollection(STORAGE_KEYS.NOTIFICATIONS, [item, ...stored]);
    return item;
  },
};
