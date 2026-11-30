import React from 'react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { Collaborator360Summary } from '../types';

interface Radar360ChartProps {
  summary: Collaborator360Summary;
  hidePeerIfEmpty?: boolean;
}

export const Radar360Chart: React.FC<Radar360ChartProps> = ({ summary }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const data = summary.byCompetency.map((c) => ({
    competency:
      c.competencyName.length > 18 ? `${c.competencyName.slice(0, 16)}…` : c.competencyName,
    fullName: c.competencyName,
    Autoevaluación: c.auto ?? 0,
    Jefe: c.jefe ?? 0,
    Pares: c.par ?? 0,
    maxGap: c.maxGap,
  }));

  const hasAnyData = summary.byCompetency.some(
    (c) => c.auto !== null || c.jefe !== null || c.par !== null
  );

  const largeGaps = summary.byCompetency.filter((c) => c.maxGap >= 1.0);

  if (!hasAnyData) {
    return (
      <div className="flex h-72 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-sm text-slate-500 dark:text-slate-400">
        Aún no hay evaluaciones enviadas en este ciclo para graficar el comparativo 360°.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
            <PolarGrid stroke={isDark ? '#334155' : '#e2e8f0'} />
            <PolarAngleAxis
              dataKey="competency"
              tick={{ fill: isDark ? '#cbd5e1' : '#334155', fontSize: 12 }}
            />
            <PolarRadiusAxis
              angle={30}
              domain={[0, 5]}
              tickCount={6}
              tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 11 }}
            />
            <Radar
              name="Autoevaluación"
              dataKey="Autoevaluación"
              stroke="#0284c7"
              fill="#0284c7"
              fillOpacity={0.14}
              strokeWidth={2}
            />
            <Radar
              name="Jefe directo"
              dataKey="Jefe"
              stroke={isDark ? '#14b8a6' : '#0f766e'}
              fill={isDark ? '#14b8a6' : '#0f766e'}
              fillOpacity={0.22}
              strokeWidth={2}
            />
            <Radar
              name="Pares (anónimo)"
              dataKey="Pares"
              stroke="#d97706"
              fill="#d97706"
              fillOpacity={0.14}
              strokeWidth={2}
            />
            <Tooltip
              formatter={(value) => [`${Number(value ?? 0).toFixed(2)} / 5`, '']}
              contentStyle={{
                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                borderColor: isDark ? '#334155' : '#e2e8f0',
                color: isDark ? '#f1f5f9' : '#0f172a',
                borderRadius: '8px',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {largeGaps.length > 0 && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 p-3.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-semibold">
                Brechas de percepción detectadas ({largeGaps.length})
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                Se identificaron diferencias ≥ 1.0 punto entre perspectivas en:{' '}
                {largeGaps
                  .map((g) => `${g.competencyName} (Δ ${g.maxGap.toFixed(1)})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
