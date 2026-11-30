import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  Search,
  Users,
} from 'lucide-react';
import { ProgressBar } from '../components/ProgressBar';
import { Radar360Chart } from '../components/Radar360Chart';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import {
  actionPlanService,
  calculatePlanProgress,
  getPlanStatusLabel,
  isDueSoon,
} from '../services/actionPlanService';
import { cycleService } from '../services/cycleService';
import {
  evaluationService,
  getPerspectiveLabel,
  getTierLabel,
} from '../services/evaluationService';
import { findingService } from '../services/findingService';
import { organizationService } from '../services/organizationService';
import { reportService } from '../services/reportService';

const TIER_COLORS: Record<string, string> = {
  Alto: '#16a34a',
  Medio: '#0284c7',
  Bajo: '#dc2626',
};

export const DashboardPage: React.FC = () => {
  const { user, refreshTick } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const cycles = useMemo(() => cycleService.getCycles(), [refreshTick]);
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const users = useMemo(() => organizationService.getUsers(), [refreshTick]);
  const allEvals = useMemo(() => evaluationService.getAllEvaluations(), [refreshTick]);
  const allFindings = useMemo(() => findingService.getFindings(), [refreshTick]);
  const allPlans = useMemo(() => actionPlanService.getPlans(), [refreshTick]);

  const [selectedCycleId, setSelectedCycleId] = useState<string>(
    () => cycleService.getActiveCycle()?.id ?? cycles[0]?.id ?? ''
  );
  const [areaFilter, setAreaFilter] = useState('TODAS');
  const [managerFilter, setManagerFilter] = useState('TODOS');
  const [evalStatusFilter, setEvalStatusFilter] = useState<'TODOS' | 'COMPLETA' | 'PENDIENTE'>(
    'TODOS'
  );
  const [searchQuery, setSearchQuery] = useState('');

  if (!user) return null;

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    color: isDark ? '#f1f5f9' : '#0f172a',
    borderRadius: '8px',
    fontSize: '12px',
  };

  // ============================================================================
  // VISTA COLABORADOR
  // ============================================================================
  if (user.role === 'COLABORADOR') {
    const myPendingEvals = allEvals.filter(
      (e) => e.evaluatorId === user.id && e.status !== 'ENVIADA'
    );
    const mySummary = evaluationService.getCollaboratorSummary(user.id, selectedCycleId);
    const myFindings = allFindings.filter((f) => f.collaboratorId === user.id);
    const myPlans = allPlans.filter((p) => p.collaboratorId === user.id);
    const upcomingTasks = myPlans
      .flatMap((p) => p.tasks.map((t) => ({ ...t, planId: p.id, objective: p.objective })))
      .filter((t) => t.status !== 'COMPLETADA')
      .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Hola, {user.name.split(' ')[0]}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Resumen de tus evaluaciones 360°, resultados consolidados y planes de desarrollo.
            </p>
          </div>
          <select
            value={selectedCycleId}
            onChange={(e) => setSelectedCycleId(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          >
            {cycles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Flujo guiado */}
        {myPendingEvals.length > 0 && (
          <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ClipboardCheck className="w-5 h-5 text-teal-800 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-teal-950 dark:text-teal-100">
                  Tienes {myPendingEvals.length} evaluación{myPendingEvals.length > 1 ? 'es' : ''}{' '}
                  pendiente{myPendingEvals.length > 1 ? 's' : ''} por completar
                </p>
                <p className="text-xs text-teal-800 dark:text-teal-300 mt-0.5">
                  Completa tus evaluaciones asignadas antes del cierre del ciclo.
                </p>
              </div>
            </div>
            <Link
              to={`/evaluaciones/${myPendingEvals[0].id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <span>Continuar ahora</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Métricas personales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Mi puntaje 360°
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
                {mySummary.finalScore !== null ? mySummary.finalScore.toFixed(2) : '—'}
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-mono-nums">
                / 5.0
              </span>
            </div>
            <div className="mt-2">
              <StatusBadge
                label={`Nivel ${getTierLabel(mySummary.tier)}`}
                tone={
                  mySummary.tier === 'ALTO'
                    ? 'success'
                    : mySummary.tier === 'MEDIO'
                      ? 'info'
                      : mySummary.tier === 'BAJO'
                        ? 'danger'
                        : 'neutral'
                }
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Evaluaciones por responder
            </div>
            <div className="mt-2 text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
              {myPendingEvals.length}
            </div>
            <Link
              to="/evaluaciones"
              className="mt-2 inline-block text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Ir a mis evaluaciones →
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Hallazgos registrados
            </div>
            <div className="mt-2 text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
              {myFindings.length}
            </div>
            <Link
              to="/hallazgos"
              className="mt-2 inline-block text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Ver detalle →
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Planes de acción
            </div>
            <div className="mt-2 text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
              {myPlans.length}
            </div>
            <Link
              to="/planes-accion"
              className="mt-2 inline-block text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              Actualizar tareas →
            </Link>
          </div>
        </div>

        {/* Radar personal + Evaluaciones pendientes & Vencimientos */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Mi perfil de competencias 360°
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Comparativo entre tu autoevaluación, jefatura y pares (anónimo).
                </p>
              </div>
              <Link
                to={`/colaboradores/${user.id}`}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Perfil completo →
              </Link>
            </div>
            <Radar360Chart summary={mySummary} />
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Evaluaciones pendientes
              </h3>
              {myPendingEvals.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
                  Estás al día con todas tus evaluaciones asignadas.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {myPendingEvals.map((ev) => {
                    const evaluatee = users.find((u) => u.id === ev.evaluateeId);
                    return (
                      <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {ev.perspective === 'AUTOEVALUACION'
                              ? 'Mi autoevaluación'
                              : `Evaluar par: ${evaluatee?.name}`}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {getPerspectiveLabel(ev.perspective)} · Estado:{' '}
                            {ev.status === 'BORRADOR' ? 'Borrador' : 'Pendiente'}
                          </div>
                        </div>
                        <Link
                          to={`/evaluaciones/${ev.id}`}
                          className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                        >
                          {ev.status === 'BORRADOR' ? 'Continuar' : 'Responder'}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Próximos vencimientos
                </h3>
              </div>
              {upcomingTasks.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
                  No tienes tareas abiertas pendientes.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {upcomingTasks.slice(0, 4).map((t) => {
                    const overdue = t.status === 'VENCIDA';
                    const soon = isDueSoon(t.dueDate, t.status);
                    return (
                      <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {t.description}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {t.objective}
                          </div>
                        </div>
                        <span
                          className={`font-mono-nums text-xs font-semibold shrink-0 ${
                            overdue
                              ? 'text-red-700 dark:text-red-400'
                              : soon
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {t.dueDate}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VISTA GESTIÓN HUMANA & JEFE DIRECTO
  // ============================================================================
  const isGH = user.role === 'GESTION_HUMANA';
  const managerScope = isGH ? managerFilter : user.id;
  const scopedRows = reportService.getConsolidatedRows(selectedCycleId, areaFilter, managerScope);

  const scopedColabIds = new Set(scopedRows.map((r) => r.collaboratorId));
  const scopedEvals = allEvals.filter(
    (e) => e.cycleId === selectedCycleId && scopedColabIds.has(e.evaluateeId)
  );
  const completedEvalsCount = scopedEvals.filter((e) => e.status === 'ENVIADA').length;
  const pendingEvalsCount = scopedEvals.length - completedEvalsCount;

  const validScores = scopedRows.filter((r) => r.finalScore !== null);
  const generalAvg =
    validScores.length > 0
      ? (validScores.reduce((s, r) => s + (r.finalScore ?? 0), 0) / validScores.length).toFixed(2)
      : '—';

  const scopedPlans = allPlans.filter((p) => scopedColabIds.has(p.collaboratorId));
  const activePlansCount = scopedPlans.filter(
    (p) => p.status === 'PENDIENTE' || p.status === 'EN_PROGRESO'
  ).length;
  const overduePlansCount = scopedPlans.filter((p) => p.status === 'VENCIDO').length;
  const completedPlansCount = scopedPlans.filter((p) => p.status === 'COMPLETADO').length;

  const criticalGapColabs = new Set([
    ...allFindings
      .filter(
        (f) =>
          f.cycleId === selectedCycleId &&
          scopedColabIds.has(f.collaboratorId) &&
          (f.severity === 'CRITICA' || f.severity === 'ALTA')
      )
      .map((f) => f.collaboratorId),
    ...scopedRows.filter((r) => r.tierLabel === 'Bajo').map((r) => r.collaboratorId),
  ]).size;

  // Gráfica 1: Avance por área
  const areaProgressData = areas
    .filter((a) => isGH || a.id === user.areaId)
    .map((area) => {
      const areaColabs = new Set(
        users.filter((u) => u.role === 'COLABORADOR' && u.areaId === area.id).map((u) => u.id)
      );
      const areaEvals = allEvals.filter(
        (e) => e.cycleId === selectedCycleId && areaColabs.has(e.evaluateeId)
      );
      const done = areaEvals.filter((e) => e.status === 'ENVIADA').length;
      const pct = areaEvals.length > 0 ? Math.round((done / areaEvals.length) * 100) : 0;
      return { name: area.name, Avance: pct };
    });

  // Gráfica 2: Distribución desempeño (Bajo / Medio / Alto)
  const tierDistributionData = ['Alto', 'Medio', 'Bajo'].map((tier) => ({
    name: tier,
    value: scopedRows.filter((r) => r.tierLabel === tier).length,
  }));

  // Gráfica 3: Competencias con mayor brecha
  const competencyGapsData = reportService
    .getCompetencyRanking(selectedCycleId, areaFilter, managerScope)
    .sort((a, b) => b.gapToTarget - a.gapToTarget)
    .slice(0, 5)
    .map((c) => ({
      name: c.name.length > 16 ? `${c.name.slice(0, 15)}…` : c.name,
      Brecha: c.gapToTarget,
    }));

  // Gráfica 4: Tendencia entre ciclos
  const cycleTrendData = cycles.map((c) => {
    const cRows = reportService.getConsolidatedRows(c.id, areaFilter, managerScope);
    const valid = cRows.filter((r) => r.finalScore !== null);
    const avg =
      valid.length > 0
        ? Number((valid.reduce((s, r) => s + (r.finalScore ?? 0), 0) / valid.length).toFixed(2))
        : 0;
    return {
      name: c.name.replace('Evaluación ', ''),
      Promedio: avg,
    };
  });

  // Pendientes específicos del Jefe Directo
  const managerPendingEvals = allEvals.filter(
    (e) => e.cycleId === selectedCycleId && e.evaluatorId === user.id && e.status !== 'ENVIADA'
  );
  const managerPlansToReview = scopedPlans.filter((p) => p.status !== 'COMPLETADO');

  // Tabla "Mirar todo" filtrada
  const tableRows = scopedRows.filter((r) => {
    if (evalStatusFilter === 'COMPLETA' && r.completedEvals < r.totalEvals) return false;
    if (evalStatusFilter === 'PENDIENTE' && r.completedEvals >= r.totalEvals) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (
        !r.name.toLowerCase().includes(q) &&
        !r.areaName.toLowerCase().includes(q) &&
        !r.positionName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Selector de ciclo */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {isGH ? 'Panel Global de Talento Humano' : 'Panel de Mi Equipo'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isGH
              ? 'Seguimiento integral de evaluaciones 360°, desempeño, brechas críticas y planes de acción.'
              : 'Monitorea evaluaciones pendientes, desempeño y planes de mejora de tu equipo directo.'}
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

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Evaluaciones 360°
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
              {completedEvalsCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
              / {scopedEvals.length} enviadas
            </span>
          </div>
          <div className="mt-1.5 text-xs text-amber-700 dark:text-amber-400 font-medium font-mono-nums">
            {pendingEvalsCount} pendientes por completar
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Promedio general desempeño
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-nums text-teal-800 dark:text-teal-400">
              {generalAvg}
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500 font-mono-nums">/ 5.0</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Sobre {validScores.length} colaboradores evaluados
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Planes de acción
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
            {scopedPlans.length}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono-nums">
            {activePlansCount} activos ·{' '}
            <span className="text-red-700 dark:text-red-400 font-semibold">
              {overduePlansCount} vencidos
            </span>{' '}
            ·{' '}
            <span className="text-emerald-700 dark:text-emerald-400">
              {completedPlansCount} cerrados
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Colaboradores con brechas críticas
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-2xl font-bold font-mono-nums text-red-700 dark:text-red-400">
              {criticalGapColabs}
            </span>
            {criticalGapColabs > 0 && (
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
            )}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Desempeño bajo o hallazgo alto/crítico
          </div>
        </div>
      </div>

      {/* Listas de pendientes exclusivas del Jefe Directo */}
      {!isGH && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Por evaluar ({managerPendingEvals.length})
              </h3>
              <Link
                to="/evaluaciones"
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Ver todas →
              </Link>
            </div>
            {managerPendingEvals.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                Has completado todas tus evaluaciones de jefatura en este ciclo.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {managerPendingEvals.map((ev) => {
                  const col = users.find((u) => u.id === ev.evaluateeId);
                  return (
                    <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {col?.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ev.status === 'BORRADOR' ? 'Borrador guardado' : 'Pendiente de iniciar'}
                        </div>
                      </div>
                      <Link
                        to={`/evaluaciones/${ev.id}`}
                        className="rounded-md bg-teal-700 px-3 py-1 text-xs font-medium text-white hover:bg-teal-800"
                      >
                        {ev.status === 'BORRADOR' ? 'Continuar' : 'Evaluar'}
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Planes por revisar ({managerPlansToReview.length})
              </h3>
              <Link
                to="/planes-accion"
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Ir a planes →
              </Link>
            </div>
            {managerPlansToReview.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                No hay planes de acción abiertos en tu equipo.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {managerPlansToReview.map((p) => {
                  const col = users.find((u) => u.id === p.collaboratorId);
                  return (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {col?.name} — {p.objective}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-nums">
                          Avance {calculatePlanProgress(p)}% · Límite {p.dueDate}
                        </div>
                      </div>
                      <StatusBadge
                        label={getPlanStatusLabel(p.status)}
                        tone={p.status === 'VENCIDO' ? 'danger' : 'info'}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Gráficas analíticas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            Avance de evaluaciones por área (%)
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={areaProgressData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${Number(v ?? 0)}%`, 'Avance']} />
                <Bar dataKey="Avance" fill="#0f766e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            Distribución de desempeño (Alto / Medio / Bajo)
          </h3>
          <div className="h-60 w-full flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={tierDistributionData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {tierDistributionData.map((entry) => (
                    <Cell key={entry.name} fill={TIER_COLORS[entry.name] ?? '#64748b'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            Competencias con mayor brecha (respecto a meta 4.0)
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={competencyGapsData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis type="number" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={125}
                  tick={{ fontSize: 11, fill: tickColor }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="Brecha" fill="#d97706" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
            Tendencia promedio entre ciclos
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cycleTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis domain={[0, 5]} tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="Promedio"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabla "Mirar todo" */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Mirar todo — Seguimiento de colaboradores
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
              {tableRows.length} de {scopedRows.length} colaboradores
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar colaborador o cargo..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-600 focus:outline-none"
              />
            </div>

            {isGH && (
              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="TODAS">Todas las áreas</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}

            {isGH && (
              <select
                value={managerFilter}
                onChange={(e) => setManagerFilter(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="TODOS">Todos los jefes</option>
                {users
                  .filter((u) => u.role === 'JEFE_DIRECTO')
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            )}

            <select
              value={evalStatusFilter}
              onChange={(e) =>
                setEvalStatusFilter(e.target.value as 'TODOS' | 'COMPLETA' | 'PENDIENTE')
              }
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="TODOS">Todos los estados de evaluación</option>
              <option value="COMPLETA">Evaluación completa</option>
              <option value="PENDIENTE">Con evaluaciones pendientes</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Colaborador</th>
                <th className="py-3 px-4">Área / Jefe</th>
                <th className="py-3 px-4">Estado evaluación</th>
                <th className="py-3 px-4 text-right">Puntaje 360°</th>
                <th className="py-3 px-4">Desempeño</th>
                <th className="py-3 px-4">Progreso planes</th>
                <th className="py-3 px-4 text-right">Perfil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tableRows.map((r) => {
                const evalDone = r.totalEvals > 0 && r.completedEvals >= r.totalEvals;
                return (
                  <tr
                    key={r.collaboratorId}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {r.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {r.positionName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div>{r.areaName}</div>
                      <div className="text-slate-400 dark:text-slate-500">
                        Jefe: {r.managerName}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        label={`${r.completedEvals}/${r.totalEvals} enviadas`}
                        tone={evalDone ? 'success' : 'warning'}
                        icon={evalDone ? 'check' : 'clock'}
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums font-bold text-slate-900 dark:text-slate-100">
                      {r.finalScore !== null ? r.finalScore.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        label={r.tierLabel}
                        tone={
                          r.tierLabel === 'Alto'
                            ? 'success'
                            : r.tierLabel === 'Medio'
                              ? 'info'
                              : r.tierLabel === 'Bajo'
                                ? 'danger'
                                : 'neutral'
                        }
                      />
                    </td>
                    <td className="py-3 px-4 w-36">
                      <ProgressBar value={r.plansAvgProgress} size="sm" />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/colaboradores/${r.collaboratorId}`}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                      >
                        Ver perfil
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
