import { actionPlanService, calculatePlanProgress } from './actionPlanService';
import { competencyService } from './competencyService';
import { evaluationService, getTierLabel } from './evaluationService';
import { findingService } from './findingService';
import { organizationService } from './organizationService';

/**
 * Servicio de analítica, reportes consolidados y exportación CSV.
 *
 * MIGRACIÓN A FIRESTORE:
 * En producción, los agregados globales pueden precalcularse mediante Cloud Functions
 * o consultas agregadas en Firestore / BigQuery.
 */

export interface ConsolidatedReportRow {
  collaboratorId: string;
  name: string;
  areaName: string;
  positionName: string;
  managerName: string;
  finalScore: number | null;
  tierLabel: string;
  autoScore: number | null;
  jefeScore: number | null;
  peerScore: number | null;
  completedEvals: number;
  totalEvals: number;
  findingsCount: number;
  plansAvgProgress: number;
}

export const reportService = {
  getConsolidatedRows(cycleId: string, areaIdFilter?: string, managerIdFilter?: string): ConsolidatedReportRow[] {
    const users = organizationService.getUsers();
    const areas = organizationService.getAreas();
    const positions = organizationService.getPositions();
    const findings = findingService.getFindings().filter((f) => f.cycleId === cycleId);
    const plans = actionPlanService.getPlans();

    const collaborators = users.filter((u) => {
      if (u.role !== 'COLABORADOR' || !u.active) return false;
      if (areaIdFilter && areaIdFilter !== 'TODAS' && u.areaId !== areaIdFilter) return false;
      if (managerIdFilter && managerIdFilter !== 'TODOS' && u.managerId !== managerIdFilter) return false;
      return true;
    });

    return collaborators.map((col) => {
      const area = areas.find((a) => a.id === col.areaId);
      const pos = positions.find((p) => p.id === col.positionId);
      const manager = users.find((u) => u.id === col.managerId);
      const summary = evaluationService.getCollaboratorSummary(col.id, cycleId);
      const colFindings = findings.filter((f) => f.collaboratorId === col.id);
      const colPlans = plans.filter((p) => p.collaboratorId === col.id);

      const plansAvgProgress =
        colPlans.length > 0
          ? Math.round(
              colPlans.reduce((acc, p) => acc + calculatePlanProgress(p), 0) / colPlans.length
            )
          : 0;

      return {
        collaboratorId: col.id,
        name: col.name,
        areaName: area?.name ?? 'Sin área',
        positionName: pos?.name ?? 'Sin cargo',
        managerName: manager?.name ?? 'Sin jefe',
        finalScore: summary.finalScore,
        tierLabel: getTierLabel(summary.tier),
        autoScore: summary.byPerspective.AUTOEVALUACION,
        jefeScore: summary.byPerspective.JEFE,
        peerScore: summary.byPerspective.PAR,
        completedEvals: summary.completedCount,
        totalEvals: summary.totalAssignedCount,
        findingsCount: colFindings.length,
        plansAvgProgress,
      };
    });
  },

  getCompetencyRanking(cycleId: string, areaIdFilter?: string, managerIdFilter?: string) {
    const competencies = competencyService.getCompetencies();
    const users = organizationService.getUsers().filter((u) => {
      if (u.role !== 'COLABORADOR' || !u.active) return false;
      if (areaIdFilter && areaIdFilter !== 'TODAS' && u.areaId !== areaIdFilter) return false;
      if (managerIdFilter && managerIdFilter !== 'TODOS' && u.managerId !== managerIdFilter) return false;
      return true;
    });

    return competencies
      .map((comp) => {
        const scores: number[] = [];
        const gaps: number[] = [];
        for (const u of users) {
          const summary = evaluationService.getCollaboratorSummary(u.id, cycleId);
          const item = summary.byCompetency.find((c) => c.competencyId === comp.id);
          if (item && item.weighted !== null) {
            scores.push(item.weighted);
            gaps.push(Math.max(0, Number((4.0 - item.weighted).toFixed(2))));
          }
        }
        const avg =
          scores.length > 0
            ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
            : 0;
        const avgGap =
          gaps.length > 0
            ? Number((gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(2))
            : 0;
        return {
          competencyId: comp.id,
          name: comp.name,
          category: comp.category,
          averageScore: avg,
          gapToTarget: avgGap,
          sampleSize: scores.length,
        };
      })
      .sort((a, b) => b.averageScore - a.averageScore);
  },

  exportConsolidatedCSV(filename: string, rows: ConsolidatedReportRow[]): void {
    const headers = [
      'Colaborador',
      'Área',
      'Cargo',
      'Jefe Directo',
      'Puntaje Final 360',
      'Nivel Desempeño',
      'Autoevaluación',
      'Jefe Directo (Nota)',
      'Pares (Promedio)',
      'Evaluaciones Completadas',
      'Evaluaciones Asignadas',
      'Hallazgos',
      'Avance Planes (%)',
    ];

    const escapeCell = (val: string | number | null) => {
      const str = val === null ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const csvLines = [
      headers.map(escapeCell).join(','),
      ...rows.map((r) =>
        [
          r.name,
          r.areaName,
          r.positionName,
          r.managerName,
          r.finalScore ?? 'N/D',
          r.tierLabel,
          r.autoScore ?? 'N/D',
          r.jefeScore ?? 'N/D',
          r.peerScore ?? 'N/D',
          r.completedEvals,
          r.totalEvals,
          r.findingsCount,
          r.plansAvgProgress,
        ]
          .map(escapeCell)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
};
