import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Lock, RotateCcw, Save, ShieldAlert } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import { competencyService } from '../services/competencyService';
import { cycleService } from '../services/cycleService';
import { evaluationService, getPerspectiveLabel } from '../services/evaluationService';
import { organizationService } from '../services/organizationService';
import { CompetencyScore } from '../types';

const SCALE_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '1 · Inicial',
  2: '2 · En desarrollo',
  3: '3 · Esperado',
  4: '4 · Sobresaliente',
  5: '5 · Referente',
};

export const Evaluation360FormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, triggerRefresh, refreshTick } = useAuth();
  const { showToast } = useToast();

  const evaluation = useMemo(
    () => (id ? evaluationService.getEvaluationById(id) : undefined),
    [id, refreshTick]
  );
  const cycle = useMemo(
    () => (evaluation ? cycleService.getCycleById(evaluation.cycleId) : undefined),
    [evaluation]
  );
  const template = useMemo(
    () => (cycle ? competencyService.getTemplateById(cycle.templateId) : undefined),
    [cycle]
  );
  const allCompetencies = useMemo(() => competencyService.getCompetencies(), [refreshTick]);
  const evaluatee = useMemo(
    () => (evaluation ? organizationService.getUserById(evaluation.evaluateeId) : undefined),
    [evaluation]
  );
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const positions = useMemo(() => organizationService.getPositions(), [refreshTick]);

  const templateItems = useMemo(() => {
    if (template) return template.items;
    return allCompetencies.map((c) => ({ competencyId: c.id, weight: c.defaultWeight }));
  }, [template, allCompetencies]);

  const [scoresMap, setScoresMap] = useState<Record<string, { score: number; comment: string }>>({});
  const [generalComment, setGeneralComment] = useState('');
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  useEffect(() => {
    if (!evaluation) return;
    const init: Record<string, { score: number; comment: string }> = {};
    for (const item of templateItems) {
      const existing = evaluation.scores.find((s) => s.competencyId === item.competencyId);
      init[item.competencyId] = {
        score: existing?.score ?? 0,
        comment: existing?.comment ?? '',
      };
    }
    setScoresMap(init);
    setGeneralComment(evaluation.generalComment ?? '');
  }, [evaluation, templateItems]);

  if (!user || !evaluation || !evaluatee) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Evaluación no encontrada
        </p>
        <button
          type="button"
          onClick={() => navigate('/evaluaciones')}
          className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline"
        >
          Volver a evaluaciones
        </button>
      </div>
    );
  }

  const isAuthorized =
    user.role === 'GESTION_HUMANA' ||
    evaluation.evaluatorId === user.id ||
    (user.role === 'JEFE_DIRECTO' &&
      evaluatee.managerId === user.id &&
      evaluation.status === 'ENVIADA');

  if (!isAuthorized) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-red-600 dark:text-red-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Acceso restringido
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Por confidencialidad del proceso 360°, no tienes permisos para consultar esta evaluación
          individual.
        </p>
        <button
          type="button"
          onClick={() => navigate('/evaluaciones')}
          className="rounded-lg bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-medium text-white"
        >
          Volver a mis evaluaciones
        </button>
      </div>
    );
  }

  const isLocked = evaluation.status === 'ENVIADA' || evaluation.evaluatorId !== user.id;
  const area = areas.find((a) => a.id === evaluatee.areaId);
  const pos = positions.find((p) => p.id === evaluatee.positionId);

  const buildPayloadScores = (): CompetencyScore[] =>
    templateItems.map((item) => ({
      competencyId: item.competencyId,
      score: scoresMap[item.competencyId]?.score ?? 0,
      comment: scoresMap[item.competencyId]?.comment ?? '',
    }));

  const handleSaveDraft = () => {
    evaluationService.saveDraft(evaluation.id, buildPayloadScores(), generalComment);
    showToast('Borrador guardado correctamente.');
    triggerRefresh();
  };

  const handleRequestSubmit = () => {
    const missing = templateItems.filter(
      (item) => !(scoresMap[item.competencyId]?.score >= 1 && scoresMap[item.competencyId]?.score <= 5)
    );
    if (missing.length > 0) {
      showToast(
        `Debes calificar todas las competencias (${missing.length} pendientes) antes de enviar.`,
        'error'
      );
      return;
    }
    setConfirmSubmit(true);
  };

  const handleConfirmSubmit = () => {
    evaluationService.submitEvaluation(evaluation.id, buildPayloadScores(), generalComment);
    setConfirmSubmit(false);
    showToast('Evaluación enviada y bloqueada exitosamente.');
    triggerRefresh();
  };

  const handleReopen = () => {
    evaluationService.reopenEvaluation(evaluation.id, user.id);
    showToast('Evaluación reabierta en estado Borrador.');
    triggerRefresh();
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/evaluaciones')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a evaluaciones</span>
        </button>

        <div className="flex items-center gap-2">
          {evaluation.status === 'ENVIADA' ? (
            <StatusBadge label="Enviada y bloqueada" tone="success" icon="check" />
          ) : evaluation.status === 'BORRADOR' ? (
            <StatusBadge label="Borrador guardado" tone="warning" icon="edit" />
          ) : (
            <StatusBadge label="Pendiente" tone="danger" icon="clock" />
          )}

          {user.role === 'GESTION_HUMANA' && evaluation.status === 'ENVIADA' && (
            <button
              type="button"
              onClick={handleReopen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reabrir evaluación</span>
            </button>
          )}
        </div>
      </div>

      {/* Encabezado evaluado */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-900 dark:bg-teal-700 text-sm font-bold text-white shrink-0">
              {evaluatee.avatarInitials}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {evaluatee.name}
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                <span>{pos?.name}</span>
                <span aria-hidden="true">·</span>
                <span>{area?.name}</span>
                <span aria-hidden="true">·</span>
                <span>Perspectiva: {getPerspectiveLabel(evaluation.perspective)}</span>
              </div>
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 sm:text-right">
            <div className="font-medium text-slate-700 dark:text-slate-300">{cycle?.name}</div>
            <div className="font-mono-nums">Cierre: {cycle?.endDate}</div>
          </div>
        </div>

        {evaluation.status === 'ENVIADA' && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
            <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            <span>
              Esta evaluación fue enviada el{' '}
              <strong className="font-mono-nums">{evaluation.submittedAt?.slice(0, 10)}</strong> y no
              admite cambios salvo que Gestión Humana la reabra.
            </span>
          </div>
        )}
      </div>

      {/* Competencias */}
      <div className="space-y-4">
        {templateItems.map((item, idx) => {
          const comp = allCompetencies.find((c) => c.id === item.competencyId);
          if (!comp) return null;
          const current = scoresMap[comp.id] ?? { score: 0, comment: '' };
          const selectedLevel = current.score as 1 | 2 | 3 | 4 | 5;

          return (
            <div
              key={comp.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {idx + 1}. {comp.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {comp.description}
                  </p>
                </div>
                <span className="text-xs font-mono-nums font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  Peso: {item.weight}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {([1, 2, 3, 4, 5] as const).map((level) => {
                  const selected = current.score === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      disabled={isLocked}
                      onClick={() =>
                        setScoresMap((prev) => ({
                          ...prev,
                          [comp.id]: { ...current, score: level },
                        }))
                      }
                      className={`text-left rounded-lg border p-3 transition-colors ${
                        selected
                          ? 'border-teal-700 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/60 text-teal-950 dark:text-teal-100'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/70'
                      } ${isLocked ? 'cursor-default opacity-85' : 'cursor-pointer'}`}
                    >
                      <div className="text-xs font-bold font-mono-nums">{SCALE_LABELS[level]}</div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                        {comp.scaleDescriptions[level]}
                      </p>
                    </button>
                  );
                })}
              </div>

              {selectedLevel >= 1 && selectedLevel <= 5 && (
                <div className="text-xs text-teal-800 dark:text-teal-200 bg-teal-50/50 dark:bg-teal-950/40 border border-teal-100 dark:border-teal-900 rounded-md px-3 py-2">
                  Nivel seleccionado ({selectedLevel}/5): {comp.scaleDescriptions[selectedLevel]}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Comentario sobre {comp.name.toLowerCase()}
                </label>
                <textarea
                  rows={2}
                  disabled={isLocked}
                  value={current.comment}
                  onChange={(e) =>
                    setScoresMap((prev) => ({
                      ...prev,
                      [comp.id]: { ...current, comment: e.target.value },
                    }))
                  }
                  placeholder="Describe evidencias o ejemplos concretos observados..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/50 disabled:text-slate-600 dark:disabled:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Comentario general y acciones */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
            Comentario general y recomendaciones
          </label>
          <textarea
            rows={3}
            disabled={isLocked}
            value={generalComment}
            onChange={(e) => setGeneralComment(e.target.value)}
            placeholder="Resume fortalezas principales y oportunidades clave de desarrollo..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/50 disabled:text-slate-600 dark:disabled:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        {!isLocked && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>Guardar borrador</span>
            </button>
            <button
              type="button"
              onClick={handleRequestSubmit}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Enviar evaluación definitiva</span>
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmSubmit}
        title="Enviar y bloquear evaluación"
        description="Una vez enviada, no podrás modificar las calificaciones ni comentarios a menos que Gestión Humana reabra el formulario. ¿Deseas continuar?"
        confirmLabel="Sí, enviar evaluación"
        variant="primary"
        onConfirm={handleConfirmSubmit}
        onCancel={() => setConfirmSubmit(false)}
      />
    </div>
  );
};
