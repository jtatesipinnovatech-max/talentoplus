import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { actionPlanService, calculatePlanProgress } from '../services/actionPlanService';
import { competencyService } from '../services/competencyService';
import { cycleService } from '../services/cycleService';
import { findingService, getSeverityLabel } from '../services/findingService';
import { organizationService } from '../services/organizationService';
import { reportService } from '../services/reportService';

export const ReportsPage: React.FC = () => {
  const { user, refreshTick } = useAuth();
  const { theme } = useTheme();
  const { showToast } = useToast();
  const isDark = theme === 'dark';

  const cycles = useMemo(() => cycleService.getCycles(), [refreshTick]);
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const users = useMemo(() => organizationService.getUsers(), [refreshTick]);
  const competencies = useMemo(() => competencyService.getCompetencies(), [refreshTick]);

  const [selectedCycleId, setSelectedCycleId] = useState<string>(
    () => cycleService.getActiveCycle()?.id ?? cycles[0]?.id ?? ''
  );
  const [selectedAreaId, setSelectedAreaId] = useState<string>('TODAS');

  if (!user) return null;

  const managerScope = user.role === 'JEFE_DIRECTO' ? user.id : 'TODOS';

  const rows = reportService.getConsolidatedRows(selectedCycleId, selectedAreaId, managerScope);
  const ranking = reportService.getCompetencyRanking(selectedCycleId, selectedAreaId, managerScope);

  const scopedCollaboratorIds = new Set(rows.map((r) => r.collaboratorId));
  const findings = findingService
    .getFindings()
    .filter((f) => f.cycleId === selectedCycleId && scopedCollaboratorIds.has(f.collaboratorId));

  const plans = actionPlanService
    .getPlans()
    .filter((p) => scopedCollaboratorIds.has(p.collaboratorId));

  const completedPlans = plans.filter((p) => p.status === 'COMPLETADO').length;
  const overduePlans = plans.filter((p) => p.status === 'VENCIDO').length;
  const avgPlanProgress =
    plans.length > 0
      ? Math.round(plans.reduce((s, p) => s + calculatePlanProgress(p), 0) / plans.length)
      : 0;

  const gapCounts = competencies
    .map((c) => ({
      name: c.name,
      count: findings.filter((f) => f.competencyId === c.id && f.type !== 'FORTALEZA').length,
    }))
    .filter((g) => g.count > 0)
    .sort((a, b) => b.count - a.count);

  const handleExportCSV = () => {
    const cycleName = cycles.find((c) => c.id === selectedCycleId)?.name ?? 'ciclo';
    const safeName = cycleName.toLowerCase().replace(/[^a-z0-9]+/gi, '_');
    reportService.exportConsolidatedCSV(`talentoplus_reporte_${safeName}.csv`, rows);
    showToast('Reporte exportado en formato CSV.');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Reportes y Analítica Consolidada
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Resultados 360°, ranking de competencias, brechas frecuentes y cumplimiento de planes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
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

          {user.role === 'GESTION_HUMANA' && (
            <select
              value={selectedAreaId}
              onChange={(e) => setSelectedAreaId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="TODAS">Todas las áreas</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-teal-800 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {/* KPIs resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Colaboradores incluidos
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
            {rows.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Promedio general 360°
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-nums text-teal-800 dark:text-teal-400">
            {(() => {
              const valid = rows.filter((r) => r.finalScore !== null);
              if (valid.length === 0) return '—';
              const avg = valid.reduce((s, r) => s + (r.finalScore ?? 0), 0) / valid.length;
              return avg.toFixed(2);
            })()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cumplimiento planes de acción
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
            {avgPlanProgress}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            {completedPlans} cerrados · {overduePlans} vencidos
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Hallazgos en el ciclo
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-nums text-slate-900 dark:text-slate-100">
            {findings.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            {findings.filter((f) => f.severity === 'CRITICA' || f.severity === 'ALTA').length} alta / crítica
          </div>
        </div>
      </div>

      {/* Gráfica ranking + brechas frecuentes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
            Ranking promedio de competencias
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Puntaje promedio ponderado sobre escala 1.0 – 5.0.
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ranking} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                <XAxis
                  type="number"
                  domain={[0, 5]}
                  tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={140}
                  tick={{ fontSize: 11, fill: isDark ? '#cbd5e1' : '#334155' }}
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
                <Bar dataKey="averageScore" name="Promedio" fill="#0f766e" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Brechas más frecuentes
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Competencias con mayor número de hallazgos de mejora o conocimiento.
            </p>
          </div>
          {gapCounts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              Sin brechas registradas en este filtro.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {gapCounts.map((g) => (
                <div key={g.name} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-200">{g.name}</span>
                  <span className="font-mono-nums font-bold text-red-700 dark:text-red-400">
                    {g.count} hallazgo{g.count > 1 ? 's' : ''}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              Hallazgos críticos recientes
            </h4>
            <div className="space-y-2">
              {findings.slice(0, 3).map((f) => {
                const col = users.find((u) => u.id === f.collaboratorId);
                return (
                  <div
                    key={f.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {f.title}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">{col?.name}</div>
                    </div>
                    <StatusBadge
                      label={getSeverityLabel(f.severity)}
                      tone={f.severity === 'CRITICA' || f.severity === 'ALTA' ? 'danger' : 'warning'}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Tabla consolidada */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Resultados consolidados por colaborador
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Colaborador</th>
                <th className="py-3 px-4">Área</th>
                <th className="py-3 px-4 text-right">Auto</th>
                <th className="py-3 px-4 text-right">Jefe</th>
                <th className="py-3 px-4 text-right">Pares</th>
                <th className="py-3 px-4 text-right">Final 360°</th>
                <th className="py-3 px-4">Nivel</th>
                <th className="py-3 px-4 text-right">Hallazgos</th>
                <th className="py-3 px-4 text-right">Planes %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r) => (
                <tr
                  key={r.collaboratorId}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                >
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    <Link
                      to={`/colaboradores/${r.collaboratorId}`}
                      className="text-teal-800 dark:text-teal-400 hover:underline"
                    >
                      {r.name}
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                    {r.areaName}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums text-xs text-slate-700 dark:text-slate-300">
                    {r.autoScore?.toFixed(2) ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums text-xs text-slate-700 dark:text-slate-300">
                    {r.jefeScore?.toFixed(2) ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums text-xs text-slate-700 dark:text-slate-300">
                    {r.peerScore?.toFixed(2) ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums font-bold text-slate-900 dark:text-slate-100">
                    {r.finalScore?.toFixed(2) ?? '—'}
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
                  <td className="py-3 px-4 text-right font-mono-nums text-xs text-slate-700 dark:text-slate-300">
                    {r.findingsCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {r.plansAvgProgress}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
