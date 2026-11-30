import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Plus, ShieldAlert } from 'lucide-react';
import { ProgressBar } from '../components/ProgressBar';
import { Radar360Chart } from '../components/Radar360Chart';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { actionPlanService, calculatePlanProgress, getPlanStatusLabel } from '../services/actionPlanService';
import { competencyService } from '../services/competencyService';
import { cycleService } from '../services/cycleService';
import {
  evaluationService,
  getTierLabel,
} from '../services/evaluationService';
import {
  findingService,
  getFindingTypeLabel,
  getSeverityLabel,
} from '../services/findingService';
import { organizationService } from '../services/organizationService';

type ProfileTab = 'resumen' | 'autoevaluacion' | 'jefe' | 'hallazgos' | 'planes' | 'historial';

export const CollaboratorProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, refreshTick } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [tab, setTab] = useState<ProfileTab>('resumen');
  const cycles = useMemo(() => cycleService.getCycles(), [refreshTick]);
  const [selectedCycleId, setSelectedCycleId] = useState<string>(
    () => cycleService.getActiveCycle()?.id ?? ''
  );

  const collaborator = useMemo(
    () => (id ? organizationService.getUserById(id) : undefined),
    [id, refreshTick]
  );
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const positions = useMemo(() => organizationService.getPositions(), [refreshTick]);
  const users = useMemo(() => organizationService.getUsers(), [refreshTick]);
  const competencies = useMemo(() => competencyService.getCompetencies(), [refreshTick]);

  if (!user || !collaborator) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">Colaborador no encontrado.</p>
      </div>
    );
  }

  const hasAccess =
    user.role === 'GESTION_HUMANA' ||
    user.id === collaborator.id ||
    (user.role === 'JEFE_DIRECTO' && collaborator.managerId === user.id);

  if (!hasAccess) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-red-600 dark:text-red-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Perfil restringido
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Solo puedes consultar tu propio perfil y resultados de evaluación.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-lg bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-medium text-white"
        >
          Ir a mi resumen
        </button>
      </div>
    );
  }

  const area = areas.find((a) => a.id === collaborator.areaId);
  const position = positions.find((p) => p.id === collaborator.positionId);
  const manager = users.find((u) => u.id === collaborator.managerId);

  const summary = evaluationService.getCollaboratorSummary(collaborator.id, selectedCycleId);
  const evalsInCycle = evaluationService.getEvaluationsForCollaborator(
    collaborator.id,
    selectedCycleId
  );
  const selfEval = evalsInCycle.find((e) => e.perspective === 'AUTOEVALUACION');
  const managerEval = evalsInCycle.find((e) => e.perspective === 'JEFE');
  const anonymizedPeerComments = evaluationService.getAnonymizedPeerComments(
    collaborator.id,
    selectedCycleId
  );

  const findings = findingService.getFindingsByCollaborator(collaborator.id);
  const plans = actionPlanService.getPlansByCollaborator(collaborator.id);

  const historyData = cycles.map((c) => {
    const s = evaluationService.getCollaboratorSummary(collaborator.id, c.id);
    return {
      cycleName: c.name,
      startDate: c.startDate,
      puntaje: s.finalScore ?? 0,
      auto: s.byPerspective.AUTOEVALUACION ?? 0,
      jefe: s.byPerspective.JEFE ?? 0,
      pares: s.byPerspective.PAR ?? 0,
      tier: getTierLabel(s.tier),
      hasData: s.finalScore !== null,
    };
  });

  const tierTone =
    summary.tier === 'ALTO'
      ? 'success'
      : summary.tier === 'MEDIO'
        ? 'info'
        : summary.tier === 'BAJO'
          ? 'danger'
          : 'neutral';

  const renderEvaluationReadOnly = (ev: typeof selfEval, emptyMsg: string) => {
    if (!ev || ev.status !== 'ENVIADA') {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {emptyMsg}
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Evaluación enviada el{' '}
            <span className="font-mono-nums">{ev.submittedAt?.slice(0, 10)}</span>
          </div>
          <StatusBadge label="Enviada" tone="success" icon="check" />
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {ev.scores.map((sc) => {
            const comp = competencies.find((c) => c.id === sc.competencyId);
            return (
              <div
                key={sc.competencyId}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {comp?.name ?? sc.competencyId}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {sc.comment || 'Sin comentario específico.'}
                  </p>
                </div>
                <div className="font-mono-nums text-sm font-bold text-teal-800 dark:text-teal-400 shrink-0">
                  {sc.score} / 5
                </div>
              </div>
            );
          })}
        </div>
        {ev.generalComment && (
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-700 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-slate-100 block mb-1">
              Comentario general:
            </span>
            {ev.generalComment}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver</span>
        </button>

        <select
          value={selectedCycleId}
          onChange={(e) => setSelectedCycleId(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
        >
          {cycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Header Perfil */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-900 dark:bg-teal-700 text-lg font-bold text-white shrink-0">
              {collaborator.avatarInitials}
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {collaborator.name}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {position?.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>{area?.name}</span>
                <span aria-hidden="true">·</span>
                <span>Jefe directo: {manager?.name ?? 'No asignado'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">Ingreso: {collaborator.hireDate}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Puntaje consolidado 360°
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
                  {summary.finalScore !== null ? summary.finalScore.toFixed(2) : '—'}
                </span>
                <span className="text-xs text-slate-400 dark:text-slate-500 font-mono-nums">
                  / 5.0
                </span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Nivel</div>
              <StatusBadge label={getTierLabel(summary.tier)} tone={tierTone} />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit">
        {(
          [
            { key: 'resumen', label: 'Resumen 360°' },
            { key: 'autoevaluacion', label: 'Autoevaluación' },
            { key: 'jefe', label: 'Evaluación del jefe' },
            { key: 'hallazgos', label: `Hallazgos (${findings.length})` },
            { key: 'planes', label: `Planes de acción (${plans.length})` },
            { key: 'historial', label: 'Historial' },
          ] as { key: ProfileTab; label: string }[]
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === t.key
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'resumen' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              Radar comparativo 360°
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Autoevaluación vs. Jefe directo vs. Pares (resultados de pares anonimizados).
            </p>
            <Radar360Chart summary={summary} />
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
                Detalle ponderado por competencia
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-2">Competencia</th>
                      <th className="py-2 px-2 text-right">Auto</th>
                      <th className="py-2 px-2 text-right">Jefe</th>
                      <th className="py-2 px-2 text-right">Pares</th>
                      <th className="py-2 pl-2 text-right">Final</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {summary.byCompetency.map((row) => (
                      <tr key={row.competencyId}>
                        <td className="py-2.5 pr-2 font-medium text-slate-800 dark:text-slate-200">
                          {row.competencyName}
                          <span className="text-slate-400 dark:text-slate-500 font-mono-nums ml-1">
                            ({row.weight}%)
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-nums text-slate-700 dark:text-slate-300">
                          {row.auto?.toFixed(1) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-nums text-slate-700 dark:text-slate-300">
                          {row.jefe?.toFixed(1) ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-nums text-slate-700 dark:text-slate-300">
                          {row.par?.toFixed(1) ?? '—'}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono-nums font-bold text-teal-800 dark:text-teal-400">
                          {row.weighted?.toFixed(2) ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                Comentarios agregados de pares (anónimos)
              </h3>
              {anonymizedPeerComments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Aún no hay comentarios de pares enviados para este ciclo.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {anonymizedPeerComments.map((comment, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300"
                    >
                      {comment}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'autoevaluacion' &&
        renderEvaluationReadOnly(
          selfEval,
          'El colaborador aún no ha enviado su autoevaluación en este ciclo.'
        )}

      {tab === 'jefe' &&
        renderEvaluationReadOnly(
          managerEval,
          'El jefe directo aún no ha enviado su evaluación en este ciclo.'
        )}

      {tab === 'hallazgos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Hallazgos registrados
            </h3>
            {user.role !== 'COLABORADOR' && (
              <Link
                to="/hallazgos"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Gestionar hallazgos</span>
              </Link>
            )}
          </div>
          {findings.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay hallazgos registrados para este colaborador.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {findings.map((f) => {
                const comp = competencies.find((c) => c.id === f.competencyId);
                return (
                  <div
                    key={f.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {f.title}
                      </h4>
                      <StatusBadge
                        label={getSeverityLabel(f.severity)}
                        tone={
                          f.severity === 'CRITICA' || f.severity === 'ALTA'
                            ? 'danger'
                            : f.severity === 'MEDIA'
                              ? 'warning'
                              : 'success'
                        }
                      />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {f.description}
                    </p>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 pt-1">
                      <span>{getFindingTypeLabel(f.type)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Competencia: {comp?.name ?? 'General'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{f.createdAt}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'planes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Planes de acción asociados
            </h3>
            <Link
              to="/planes-accion"
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
            >
              Ir al tablero completo de planes →
            </Link>
          </div>
          {plans.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay planes de acción asignados actualmente.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {plans.map((p) => {
                const pct = calculatePlanProgress(p);
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {p.objective}
                      </h4>
                      <StatusBadge
                        label={getPlanStatusLabel(p.status)}
                        tone={
                          p.status === 'COMPLETADO'
                            ? 'success'
                            : p.status === 'VENCIDO'
                              ? 'danger'
                              : 'info'
                        }
                      />
                    </div>
                    <ProgressBar
                      value={pct}
                      label={`Tareas completadas (${p.tasks.filter((t) => t.status === 'COMPLETADA').length}/${p.tasks.length}) · Límite ${p.dueDate}`}
                      tone={
                        p.status === 'VENCIDO'
                          ? 'red'
                          : p.status === 'COMPLETADO'
                            ? 'emerald'
                            : 'teal'
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'historial' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              Evolución del desempeño entre ciclos
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Comparativo histórico de puntaje 360° ponderado y perspectivas.
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyData.filter((d) => d.hasData)}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                  <XAxis
                    dataKey="cycleName"
                    tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#475569' }}
                  />
                  <YAxis
                    domain={[0, 5]}
                    tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#475569' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0f172a' : '#ffffff',
                      borderColor: isDark ? '#334155' : '#e2e8f0',
                      color: isDark ? '#f1f5f9' : '#0f172a',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="puntaje"
                    name="Puntaje 360°"
                    stroke="#0f766e"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="jefe"
                    name="Jefe"
                    stroke="#0284c7"
                    strokeWidth={1.8}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="pares"
                    name="Pares"
                    stroke="#d97706"
                    strokeWidth={1.8}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">Ciclo</th>
                  <th className="py-3 px-4 text-right">Autoevaluación</th>
                  <th className="py-3 px-4 text-right">Jefe</th>
                  <th className="py-3 px-4 text-right">Pares</th>
                  <th className="py-3 px-4 text-right">Puntaje Final</th>
                  <th className="py-3 px-4 text-right">Nivel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {historyData.map((h) => (
                  <tr key={h.cycleName}>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {h.cycleName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums text-slate-700 dark:text-slate-300">
                      {h.auto > 0 ? h.auto.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums text-slate-700 dark:text-slate-300">
                      {h.jefe > 0 ? h.jefe.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums text-slate-700 dark:text-slate-300">
                      {h.pares > 0 ? h.pares.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-nums font-bold text-teal-800 dark:text-teal-400">
                      {h.hasData ? h.puntaje.toFixed(2) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-medium text-slate-700 dark:text-slate-300">
                      {h.tier}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
