import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardCheck, RotateCcw, Search } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import { cycleService } from '../services/cycleService';
import { evaluationService, getPerspectiveLabel } from '../services/evaluationService';
import { organizationService } from '../services/organizationService';
import { EvaluationStatus } from '../types';

export const EvaluationsListPage: React.FC = () => {
  const { user, refreshTick, triggerRefresh } = useAuth();
  const { showToast } = useToast();

  const cycles = useMemo(() => cycleService.getCycles(), [refreshTick]);
  const [selectedCycleId, setSelectedCycleId] = useState<string>(
    () => cycleService.getActiveCycle()?.id ?? ''
  );
  const [statusFilter, setStatusFilter] = useState<'TODAS' | EvaluationStatus>('TODAS');
  const [searchQuery, setSearchQuery] = useState('');
  const [reopenId, setReopenId] = useState<string | null>(null);

  const users = useMemo(() => organizationService.getUsers(), [refreshTick]);
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const allEvaluations = useMemo(() => evaluationService.getAllEvaluations(), [refreshTick]);

  if (!user) return null;

  const scopedEvaluations = allEvaluations.filter((ev) => {
    if (selectedCycleId && ev.cycleId !== selectedCycleId) return false;
    if (user.role === 'COLABORADOR') {
      return ev.evaluatorId === user.id;
    }
    if (user.role === 'JEFE_DIRECTO') {
      const evaluatee = users.find((u) => u.id === ev.evaluateeId);
      return ev.evaluatorId === user.id || evaluatee?.managerId === user.id;
    }
    return true;
  });

  const filtered = scopedEvaluations.filter((ev) => {
    if (statusFilter !== 'TODAS' && ev.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const evaluatee = users.find((u) => u.id === ev.evaluateeId);
      const evaluator = users.find((u) => u.id === ev.evaluatorId);
      const q = searchQuery.toLowerCase();
      if (
        !evaluatee?.name.toLowerCase().includes(q) &&
        !evaluator?.name.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const myPending = scopedEvaluations.filter(
    (e) => e.evaluatorId === user.id && e.status !== 'ENVIADA'
  );

  const handleReopen = (id: string) => {
    evaluationService.reopenEvaluation(id, user.id);
    showToast('Evaluación reabierta en estado Borrador para permitir edición.');
    setReopenId(null);
    triggerRefresh();
  };

  const renderStatus = (status: EvaluationStatus) => {
    if (status === 'ENVIADA') return <StatusBadge label="Enviada" tone="success" icon="check" />;
    if (status === 'BORRADOR') return <StatusBadge label="Borrador" tone="warning" icon="edit" />;
    return <StatusBadge label="Pendiente" tone="danger" icon="clock" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {user.role === 'COLABORADOR' ? 'Mis Evaluaciones 360°' : 'Evaluaciones 360°'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {user.role === 'COLABORADOR'
              ? 'Completa tu autoevaluación y las evaluaciones de pares que te fueron asignadas.'
              : 'Gestiona el diligenciamiento de evaluaciones por perspectiva en el ciclo seleccionado.'}
          </p>
        </div>

        <select
          value={selectedCycleId}
          onChange={(e) => setSelectedCycleId(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
        >
          {cycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.status})
            </option>
          ))}
        </select>
      </div>

      {/* Flujo guiado */}
      {myPending.length > 0 && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-teal-950 dark:text-teal-100">
              Tienes {myPending.length} evaluación{myPending.length > 1 ? 'es' : ''} pendiente
              {myPending.length > 1 ? 's' : ''} por responder
            </p>
            <p className="text-xs text-teal-800 dark:text-teal-300 mt-0.5">
              Puedes guardar un borrador en cualquier momento o enviarla definitivamente al terminar.
            </p>
          </div>
          <Link
            to={`/evaluaciones/${myPending[0].id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Responder siguiente</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start">
          {(['TODAS', 'PENDIENTE', 'BORRADOR', 'ENVIADA'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {st === 'TODAS'
                ? 'Todas'
                : st === 'PENDIENTE'
                  ? 'Pendientes'
                  : st === 'BORRADOR'
                    ? 'Borradores'
                    : 'Enviadas'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar colaborador..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No se encontraron evaluaciones"
          description="No hay evaluaciones que coincidan con el filtro seleccionado en este ciclo."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">Evaluado</th>
                  <th className="py-3 px-4">Área</th>
                  <th className="py-3 px-4">Perspectiva</th>
                  {user.role !== 'COLABORADOR' && <th className="py-3 px-4">Evaluador</th>}
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Actualización</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((ev) => {
                  const evaluatee = users.find((u) => u.id === ev.evaluateeId);
                  const evaluator = users.find((u) => u.id === ev.evaluatorId);
                  const area = areas.find((a) => a.id === evaluatee?.areaId);
                  const isMyEval = ev.evaluatorId === user.id;
                  const canOpen =
                    isMyEval ||
                    user.role === 'GESTION_HUMANA' ||
                    (user.role === 'JEFE_DIRECTO' && ev.status === 'ENVIADA');

                  return (
                    <tr
                      key={ev.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {evaluatee?.name ?? 'Colaborador'}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-xs">
                        {area?.name ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 text-xs font-medium">
                        {getPerspectiveLabel(ev.perspective)}
                      </td>
                      {user.role !== 'COLABORADOR' && (
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 text-xs">
                          {evaluator?.name ?? '—'}
                        </td>
                      )}
                      <td className="py-3 px-4">{renderStatus(ev.status)}</td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                        {ev.updatedAt.slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {user.role === 'GESTION_HUMANA' && ev.status === 'ENVIADA' && (
                            <button
                              type="button"
                              onClick={() => setReopenId(ev.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Reabrir evaluación para edición"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reabrir</span>
                            </button>
                          )}
                          {canOpen && (
                            <Link
                              to={`/evaluaciones/${ev.id}`}
                              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap ${
                                isMyEval && ev.status !== 'ENVIADA'
                                  ? 'bg-teal-700 text-white hover:bg-teal-800'
                                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                              }`}
                            >
                              {isMyEval && ev.status !== 'ENVIADA'
                                ? ev.status === 'BORRADOR'
                                  ? 'Continuar'
                                  : 'Evaluar'
                                : 'Ver detalle'}
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={reopenId !== null}
        title="Reabrir evaluación enviada"
        description="La evaluación volverá a estado Borrador para que el evaluador asignado pueda modificar sus calificaciones y volver a enviarla."
        confirmLabel="Sí, reabrir"
        variant="primary"
        onConfirm={() => reopenId && handleReopen(reopenId)}
        onCancel={() => setReopenId(null)}
      />
    </div>
  );
};
