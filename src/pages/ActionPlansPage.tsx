import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Kanban,
  List,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/ProgressBar';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import {
  actionPlanService,
  calculatePlanProgress,
  getPlanStatusLabel,
  getResourceTypeLabel,
  getTaskStatusLabel,
  isDueSoon,
} from '../services/actionPlanService';
import { findingService } from '../services/findingService';
import { organizationService } from '../services/organizationService';
import {
  ActionPlan,
  ActionPlanStatus,
  ActionTaskStatus,
  ResourceType,
} from '../types';

const KANBAN_COLUMNS: { status: ActionPlanStatus; title: string }[] = [
  { status: 'PENDIENTE', title: 'Pendientes' },
  { status: 'EN_PROGRESO', title: 'En progreso' },
  { status: 'VENCIDO', title: 'Vencidos' },
  { status: 'COMPLETADO', title: 'Completados' },
];

export const ActionPlansPage: React.FC = () => {
  const { user, refreshTick, triggerRefresh } = useAuth();
  const { showToast } = useToast();

  const plans = useMemo(() => actionPlanService.getPlans(), [refreshTick]);
  const findings = useMemo(() => findingService.getFindings(), [refreshTick]);
  const users = useMemo(() => organizationService.getUsers(), [refreshTick]);

  const [viewMode, setViewMode] = useState<'kanban' | 'lista'>('kanban');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('2026-12-20');

  const [newResTitle, setNewResTitle] = useState('');
  const [newResType, setNewResType] = useState<ResourceType>('curso');
  const [newResUrl, setNewResUrl] = useState('');

  const [newComment, setNewComment] = useState('');

  const [closingMode, setClosingMode] = useState(false);
  const [effectiveness, setEffectiveness] = useState(4);
  const [closureSummary, setClosureSummary] = useState('');

  if (!user) return null;

  const scopedPlans = plans.filter((p) => {
    if (user.role === 'COLABORADOR') return p.collaboratorId === user.id;
    if (user.role === 'JEFE_DIRECTO') {
      const col = users.find((u) => u.id === p.collaboratorId);
      return col?.managerId === user.id;
    }
    return true;
  });

  const selectedPlan: ActionPlan | undefined = selectedPlanId
    ? plans.find((p) => p.id === selectedPlanId)
    : undefined;

  const handleUpdateTask = (planId: string, taskId: string, status: ActionTaskStatus) => {
    actionPlanService.updateTaskStatus(planId, taskId, status);
    showToast('Estado de tarea actualizado.');
    triggerRefresh();
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !newTaskDesc.trim()) return;
    actionPlanService.savePlan({
      ...selectedPlan,
      tasks: [
        ...selectedPlan.tasks,
        {
          id: `tsk-${Date.now().toString(36)}`,
          description: newTaskDesc.trim(),
          responsibleId: selectedPlan.collaboratorId,
          dueDate: newTaskDue,
          status: 'PENDIENTE',
        },
      ],
    });
    setNewTaskDesc('');
    showToast('Tarea agregada al plan.');
    triggerRefresh();
  };

  const handleAddResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !newResTitle.trim()) return;
    actionPlanService.savePlan({
      ...selectedPlan,
      resources: [
        ...selectedPlan.resources,
        {
          id: `res-${Date.now().toString(36)}`,
          title: newResTitle.trim(),
          type: newResType,
          url: newResUrl.trim() || undefined,
        },
      ],
    });
    setNewResTitle('');
    setNewResUrl('');
    showToast('Recurso de mejora agregado.');
    triggerRefresh();
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !newComment.trim()) return;
    actionPlanService.addComment(selectedPlan.id, user.id, user.name, newComment);
    setNewComment('');
    showToast('Comentario de seguimiento registrado.');
    triggerRefresh();
  };

  const handleClosePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !closureSummary.trim()) {
      showToast('Describe la evaluación de efectividad para cerrar el plan.', 'error');
      return;
    }
    actionPlanService.closePlan(selectedPlan.id, effectiveness, closureSummary.trim());
    setClosingMode(false);
    setClosureSummary('');
    showToast('Plan de acción cerrado con evaluación de efectividad.');
    triggerRefresh();
  };

  const renderPlanStatusBadge = (status: ActionPlanStatus) => {
    if (status === 'COMPLETADO') return <StatusBadge label="Completado" tone="success" icon="check" />;
    if (status === 'VENCIDO') return <StatusBadge label="Vencido" tone="danger" icon="alert" />;
    if (status === 'EN_PROGRESO') return <StatusBadge label="En progreso" tone="info" icon="clock" />;
    return <StatusBadge label="Pendiente" tone="neutral" icon="clock" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Planes de Acción</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Seguimiento de metas, tareas con alertas de vencimiento, recursos sugeridos y cierre.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Vista Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('lista')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              viewMode === 'lista'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Vista de Lista</span>
          </button>
        </div>
      </div>

      {scopedPlans.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Sin planes de acción activos"
          description="Los planes de acción se generan a partir de los hallazgos detectados en la evaluación 360°."
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {KANBAN_COLUMNS.map((col) => {
            const colPlans = scopedPlans.filter((p) => p.status === col.status);
            return (
              <div
                key={col.status}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {col.title}
                  </h3>
                  <span className="font-mono-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {colPlans.length}
                  </span>
                </div>

                {colPlans.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                    Sin planes
                  </div>
                ) : (
                  <div className="space-y-3">
                    {colPlans.map((p) => {
                      const colab = users.find((u) => u.id === p.collaboratorId);
                      const pct = calculatePlanProgress(p);
                      const hasOverdueTask = p.tasks.some((t) => t.status === 'VENCIDA');
                      const hasDueSoon = p.tasks.some((t) => isDueSoon(t.dueDate, t.status));

                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPlanId(p.id);
                            setClosingMode(false);
                          }}
                          className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-500 dark:hover:border-teal-500 transition-colors space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {colab?.name}
                            </span>
                            <span className="font-mono-nums shrink-0">{p.dueDate}</span>
                          </div>

                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                            {p.objective}
                          </p>

                          <ProgressBar
                            value={pct}
                            size="sm"
                            tone={
                              p.status === 'VENCIDO'
                                ? 'red'
                                : p.status === 'COMPLETADO'
                                  ? 'emerald'
                                  : 'teal'
                            }
                          />

                          {(hasOverdueTask || hasDueSoon) && p.status !== 'COMPLETADO' && (
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded px-2 py-1">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                              <span>
                                {hasOverdueTask
                                  ? 'Contiene tareas vencidas'
                                  : 'Tareas próximas a vencer'}
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">Colaborador</th>
                  <th className="py-3 px-4">Objetivo del plan</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Avance</th>
                  <th className="py-3 px-4">Fecha límite</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scopedPlans.map((p) => {
                  const colab = users.find((u) => u.id === p.collaboratorId);
                  const pct = calculatePlanProgress(p);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {colab?.name}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-md truncate">
                        {p.objective}
                      </td>
                      <td className="py-3 px-4">{renderPlanStatusBadge(p.status)}</td>
                      <td className="py-3 px-4 w-40">
                        <ProgressBar
                          value={pct}
                          size="sm"
                          tone={
                            p.status === 'VENCIDO'
                              ? 'red'
                              : p.status === 'COMPLETADO'
                                ? 'emerald'
                                : 'teal'
                          }
                        />
                      </td>
                      <td className="py-3 px-4 font-mono-nums text-xs text-slate-600 dark:text-slate-400">
                        {p.dueDate}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPlanId(p.id);
                            setClosingMode(false);
                          }}
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                        >
                          Gestionar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Detalle del Plan */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Plan de Acción —{' '}
                    {users.find((u) => u.id === selectedPlan.collaboratorId)?.name}
                  </h3>
                  {renderPlanStatusBadge(selectedPlan.status)}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {selectedPlan.objective}
                </p>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Hallazgo vinculado:{' '}
                  <strong>
                    {findings.find((f) => f.id === selectedPlan.findingId)?.title ?? 'General'}
                  </strong>{' '}
                  · Fecha límite:{' '}
                  <span className="font-mono-nums">{selectedPlan.dueDate}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlanId(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ProgressBar
              value={calculatePlanProgress(selectedPlan)}
              label="Progreso total calculado por tareas completadas"
              tone={
                selectedPlan.status === 'VENCIDO'
                  ? 'red'
                  : selectedPlan.status === 'COMPLETADO'
                    ? 'emerald'
                    : 'teal'
              }
            />

            {/* Tareas */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Acciones y tareas
              </h4>
              {selectedPlan.tasks.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No hay tareas registradas todavía.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {selectedPlan.tasks.map((t) => {
                    const soon = isDueSoon(t.dueDate, t.status);
                    const overdue = t.status === 'VENCIDA';
                    const resp = users.find((u) => u.id === t.responsibleId);

                    return (
                      <div
                        key={t.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {t.description}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span>Responsable: {resp?.name ?? 'Colaborador'}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-mono-nums ${
                                overdue
                                  ? 'text-red-700 dark:text-red-400 font-semibold'
                                  : soon
                                    ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                    : ''
                              }`}
                            >
                              Límite: {t.dueDate}
                              {overdue ? ' (Vencida)' : soon ? ' (Próxima a vencer)' : ''}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {selectedPlan.status === 'COMPLETADO' ? (
                            <StatusBadge
                              label={getTaskStatusLabel(t.status)}
                              tone={t.status === 'COMPLETADA' ? 'success' : 'neutral'}
                            />
                          ) : (
                            <select
                              value={t.status}
                              onChange={(e) =>
                                handleUpdateTask(
                                  selectedPlan.id,
                                  t.id,
                                  e.target.value as ActionTaskStatus
                                )
                              }
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
                            >
                              <option value="PENDIENTE">Pendiente</option>
                              <option value="EN_PROGRESO">En progreso</option>
                              <option value="COMPLETADA">Completada</option>
                              {t.status === 'VENCIDA' && <option value="VENCIDA">Vencida</option>}
                            </select>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {user.role !== 'COLABORADOR' && selectedPlan.status !== 'COMPLETADO' && (
                <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    placeholder="Agregar nueva tarea al plan..."
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="date"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono-nums text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 dark:bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-800 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar tarea</span>
                  </button>
                </form>
              )}
            </div>

            {/* Recursos sugeridos */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Recursos de mejora sugeridos
              </h4>
              {selectedPlan.resources.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sin recursos adjuntos.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedPlan.resources.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {r.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {getResourceTypeLabel(r.type)}
                          </div>
                        </div>
                      </div>
                      {r.url && (
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 dark:text-teal-400 hover:text-teal-900 shrink-0"
                          title="Abrir enlace"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {user.role !== 'COLABORADOR' && selectedPlan.status !== 'COMPLETADO' && (
                <form onSubmit={handleAddResource} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newResTitle}
                    onChange={(e) => setNewResTitle(e.target.value)}
                    placeholder="Título de curso, capacitación o mentoría..."
                    className="sm:col-span-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={newResType}
                    onChange={(e) => setNewResType(e.target.value as ResourceType)}
                    className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="capacitacion">Capacitación</option>
                    <option value="curso">Curso</option>
                    <option value="mentoria">Mentoría</option>
                    <option value="lectura">Lectura</option>
                  </select>
                  <input
                    type="url"
                    value={newResUrl}
                    onChange={(e) => setNewResUrl(e.target.value)}
                    placeholder="Enlace (opcional)"
                    className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    + Recurso
                  </button>
                </form>
              )}
            </div>

            {/* Comentarios de seguimiento */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>Seguimiento ({selectedPlan.comments.length})</span>
              </h4>
              {selectedPlan.comments.length > 0 && (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {selectedPlan.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {c.authorName}
                        </span>
                        <span className="font-mono-nums">{c.createdAt}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{c.content}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Registrar nota de seguimiento o avance..."
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-teal-800 whitespace-nowrap"
                >
                  Comentar
                </button>
              </form>
            </div>

            {/* Cierre con evaluación de efectividad */}
            {selectedPlan.status === 'COMPLETADO' ? (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 text-xs text-emerald-950 dark:text-emerald-200 space-y-1">
                <div className="font-bold">
                  Plan cerrado el {selectedPlan.closedAt} · Efectividad:{' '}
                  <span className="font-mono-nums">{selectedPlan.effectivenessRating}/5</span>
                </div>
                <p>{selectedPlan.closureSummary}</p>
              </div>
            ) : (
              user.role !== 'COLABORADOR' && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  {!closingMode ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setClosingMode(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Cerrar plan y evaluar efectividad</span>
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleClosePlan}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Cierre del plan de acción
                        </span>
                        <button
                          type="button"
                          onClick={() => setClosingMode(false)}
                          className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          Cancelar
                        </button>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Nivel de efectividad lograda (1 a 5)
                        </label>
                        <select
                          value={effectiveness}
                          onChange={(e) => setEffectiveness(Number(e.target.value))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        >
                          <option value={5}>5 · Excelente — Brecha cerrada por completo</option>
                          <option value={4}>4 · Alto — Mejora significativa verificada</option>
                          <option value={3}>3 · Moderado — Avance parcial</option>
                          <option value={2}>2 · Bajo — Requiere plan complementario</option>
                          <option value={1}>1 · Sin impacto observable</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Conclusiones de cierre *
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={closureSummary}
                          onChange={(e) => setClosureSummary(e.target.value)}
                          placeholder="Evidencia de mejora observada..."
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          Confirmar cierre definitivo
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
