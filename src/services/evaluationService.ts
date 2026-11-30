import {
  Collaborator360Summary,
  CompetencyScore,
  Evaluation360,
  EvaluationPerspective,
  PerformanceTier,
} from '../types';
import { SEED_EVALUATIONS } from '../data/seedData';
import { competencyService } from './competencyService';
import { cycleService } from './cycleService';
import { readCollection, STORAGE_KEYS, writeCollection } from './storageService';

/**
 * Servicio de evaluaciones 360° y motor de cálculo ponderado.
 *
 * MIGRACIÓN A FIRESTORE:
 * Colección `evaluations360/{evalId}` con reglas de seguridad que validen:
 * - Solo el evaluador asignado puede editar en estado PENDIENTE o BORRADOR.
 * - Solo Gestión Humana puede reabrir una evaluación ENVIADA.
 * - Los colaboradores no pueden leer documentos individuales de perspectiva PAR donde no sean el evaluador.
 */

export function classifyPerformanceTier(score: number | null): PerformanceTier {
  if (score === null) return 'SIN_DATOS';
  if (score < 2.5) return 'BAJO';
  if (score < 4.0) return 'MEDIO';
  return 'ALTO';
}

export function getTierLabel(tier: PerformanceTier): string {
  switch (tier) {
    case 'ALTO':
      return 'Alto';
    case 'MEDIO':
      return 'Medio';
    case 'BAJO':
      return 'Bajo';
    default:
      return 'Sin datos';
  }
}

export function getPerspectiveLabel(perspective: EvaluationPerspective): string {
  switch (perspective) {
    case 'AUTOEVALUACION':
      return 'Autoevaluación';
    case 'JEFE':
      return 'Jefe directo';
    case 'PAR':
      return 'Pares';
    case 'SUBORDINADO':
      return 'Subordinados';
  }
}

export const evaluationService = {
  getAllEvaluations(): Evaluation360[] {
    return readCollection<Evaluation360[]>(STORAGE_KEYS.EVALUATIONS, SEED_EVALUATIONS);
  },

  getEvaluationById(id: string): Evaluation360 | undefined {
    return this.getAllEvaluations().find((e) => e.id === id);
  },

  getEvaluationsByEvaluator(evaluatorId: string): Evaluation360[] {
    return this.getAllEvaluations().filter((e) => e.evaluatorId === evaluatorId);
  },

  getEvaluationsForCollaborator(collaboratorId: string, cycleId?: string): Evaluation360[] {
    return this.getAllEvaluations().filter(
      (e) => e.evaluateeId === collaboratorId && (!cycleId || e.cycleId === cycleId)
    );
  },

  saveDraft(
    evalId: string,
    scores: CompetencyScore[],
    generalComment: string
  ): Evaluation360 | undefined {
    const all = this.getAllEvaluations();
    const target = all.find((e) => e.id === evalId);
    if (!target || target.status === 'ENVIADA') return undefined;

    const updated: Evaluation360 = {
      ...target,
      scores,
      generalComment,
      status: 'BORRADOR',
      updatedAt: new Date().toISOString(),
    };
    writeCollection(
      STORAGE_KEYS.EVALUATIONS,
      all.map((e) => (e.id === evalId ? updated : e))
    );
    return updated;
  },

  submitEvaluation(
    evalId: string,
    scores: CompetencyScore[],
    generalComment: string
  ): Evaluation360 | undefined {
    const all = this.getAllEvaluations();
    const target = all.find((e) => e.id === evalId);
    if (!target || target.status === 'ENVIADA') return undefined;

    const now = new Date().toISOString();
    const updated: Evaluation360 = {
      ...target,
      scores,
      generalComment,
      status: 'ENVIADA',
      submittedAt: now,
      updatedAt: now,
    };
    writeCollection(
      STORAGE_KEYS.EVALUATIONS,
      all.map((e) => (e.id === evalId ? updated : e))
    );
    return updated;
  },

  reopenEvaluation(evalId: string, reopenedByUserId: string): Evaluation360 | undefined {
    const all = this.getAllEvaluations();
    const target = all.find((e) => e.id === evalId);
    if (!target) return undefined;

    const updated: Evaluation360 = {
      ...target,
      status: 'BORRADOR',
      reopenedBy: reopenedByUserId,
      reopenedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    writeCollection(
      STORAGE_KEYS.EVALUATIONS,
      all.map((e) => (e.id === evalId ? updated : e))
    );
    return updated;
  },

  /**
   * Calcula el consolidado 360° de un colaborador en un ciclo, respetando:
   * - Pesos de competencias definidos en la plantilla del ciclo.
   * - Pesos de perspectivas definidos en el ciclo (normalizados según perspectivas completadas).
   */
  getCollaboratorSummary(collaboratorId: string, cycleId: string): Collaborator360Summary {
    const cycle = cycleService.getCycleById(cycleId);
    const template = cycle ? competencyService.getTemplateById(cycle.templateId) : undefined;
    const allCompetencies = competencyService.getCompetencies();

    const templateItems =
      template?.items ??
      allCompetencies.map((c) => ({ competencyId: c.id, weight: c.defaultWeight }));

    const evals = this.getEvaluationsForCollaborator(collaboratorId, cycleId);
    const submitted = evals.filter((e) => e.status === 'ENVIADA');

    const perspectiveWeights = cycle?.perspectiveWeights ?? {
      JEFE: 40,
      AUTOEVALUACION: 20,
      PAR: 30,
      SUBORDINADO: 10,
    };

    const perspectives: EvaluationPerspective[] = ['AUTOEVALUACION', 'JEFE', 'PAR', 'SUBORDINADO'];

    const byCompetency = templateItems.map((item) => {
      const comp = allCompetencies.find((c) => c.id === item.competencyId);

      const avgForPerspective = (p: EvaluationPerspective): number | null => {
        const matching = submitted.filter((e) => e.perspective === p);
        const vals = matching
          .map((e) => e.scores.find((s) => s.competencyId === item.competencyId)?.score)
          .filter((v): v is number => typeof v === 'number' && v > 0);
        if (vals.length === 0) return null;
        return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
      };

      const auto = avgForPerspective('AUTOEVALUACION');
      const jefe = avgForPerspective('JEFE');
      const par = avgForPerspective('PAR');
      const subordinado = avgForPerspective('SUBORDINADO');

      const availablePairs: { val: number; weight: number }[] = [];
      if (auto !== null) availablePairs.push({ val: auto, weight: perspectiveWeights.AUTOEVALUACION });
      if (jefe !== null) availablePairs.push({ val: jefe, weight: perspectiveWeights.JEFE });
      if (par !== null) availablePairs.push({ val: par, weight: perspectiveWeights.PAR });
      if (subordinado !== null)
        availablePairs.push({ val: subordinado, weight: perspectiveWeights.SUBORDINADO });

      let weighted: number | null = null;
      if (availablePairs.length > 0) {
        const totalW = availablePairs.reduce((sum, p) => sum + p.weight, 0);
        weighted =
          totalW > 0
            ? Number(
                (availablePairs.reduce((sum, p) => sum + p.val * p.weight, 0) / totalW).toFixed(2)
              )
            : Number(
                (availablePairs.reduce((sum, p) => sum + p.val, 0) / availablePairs.length).toFixed(2)
              );
      }

      const presentVals = [auto, jefe, par, subordinado].filter((v): v is number => v !== null);
      const maxGap =
        presentVals.length >= 2
          ? Number((Math.max(...presentVals) - Math.min(...presentVals)).toFixed(2))
          : 0;

      return {
        competencyId: item.competencyId,
        competencyName: comp?.name ?? item.competencyId,
        weight: item.weight,
        auto,
        jefe,
        par,
        subordinado,
        weighted,
        maxGap,
      };
    });

    // Promedio por perspectiva ponderado por el peso de cada competencia
    const byPerspective: Record<EvaluationPerspective, number | null> = {
      AUTOEVALUACION: null,
      JEFE: null,
      PAR: null,
      SUBORDINADO: null,
    };

    for (const p of perspectives) {
      const key =
        p === 'AUTOEVALUACION'
          ? 'auto'
          : p === 'JEFE'
            ? 'jefe'
            : p === 'PAR'
              ? 'par'
              : 'subordinado';
      const rows = byCompetency.filter((c) => c[key] !== null);
      if (rows.length > 0) {
        const wSum = rows.reduce((s, r) => s + r.weight, 0);
        const val =
          wSum > 0
            ? rows.reduce((s, r) => s + (r[key] as number) * r.weight, 0) / wSum
            : rows.reduce((s, r) => s + (r[key] as number), 0) / rows.length;
        byPerspective[p] = Number(val.toFixed(2));
      }
    }

    // Puntaje final ponderado por competencias
    const validCompRows = byCompetency.filter((c) => c.weighted !== null);
    let finalScore: number | null = null;
    if (validCompRows.length > 0) {
      const compWeightSum = validCompRows.reduce((s, r) => s + r.weight, 0);
      const raw =
        compWeightSum > 0
          ? validCompRows.reduce((s, r) => s + (r.weighted as number) * r.weight, 0) / compWeightSum
          : validCompRows.reduce((s, r) => s + (r.weighted as number), 0) / validCompRows.length;
      finalScore = Number(raw.toFixed(2));
    }

    const largeGapsCount = byCompetency.filter((c) => c.maxGap >= 1.0).length;

    return {
      collaboratorId,
      cycleId,
      finalScore,
      tier: classifyPerformanceTier(finalScore),
      byPerspective,
      byCompetency,
      largeGapsCount,
      completedCount: submitted.length,
      totalAssignedCount: evals.length,
    };
  },

  /**
   * Devuelve los comentarios de pares anonimizados (sin identidad del evaluador)
   * para proteger la confidencialidad según regla de negocio.
   */
  getAnonymizedPeerComments(collaboratorId: string, cycleId: string): string[] {
    return this.getEvaluationsForCollaborator(collaboratorId, cycleId)
      .filter((e) => e.perspective === 'PAR' && e.status === 'ENVIADA' && e.generalComment.trim() !== '')
      .map((e, idx) => `Par anónimo #${idx + 1}: "${e.generalComment.trim()}"`);
  },
};
