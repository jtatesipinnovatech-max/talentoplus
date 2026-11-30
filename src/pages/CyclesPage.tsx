import React, { useMemo, useState } from 'react';
import { CalendarRange, CheckCircle2, Lock, Play, Plus, Users, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/ProgressBar';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import { competencyService } from '../services/competencyService';
import { cycleService } from '../services/cycleService';
import { organizationService } from '../services/organizationService';
import {
  CycleStatus,
  EvaluationCycle,
  EvaluationPerspective,
  PerspectiveWeights,
} from '../types';

const PERSPECTIVES_LIST: { key: EvaluationPerspective; label: string }[] = [
  { key: 'AUTOEVALUACION', label: 'Autoevaluación' },
  { key: 'JEFE', label: 'Jefe directo' },
  { key: 'PAR', label: 'Pares' },
  { key: 'SUBORDINADO', label: 'Subordinados' },
];

export const CyclesPage: React.FC = () => {
  const { triggerRefresh, refreshTick } = useAuth();
  const { showToast } = useToast();

  const [cycles, setCycles] = useState<EvaluationCycle[]>(() => cycleService.getCycles());
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const templates = useMemo(() => competencyService.getTemplates(), [refreshTick]);
  const collaborators = useMemo(() => organizationService.getCollaborators(), [refreshTick]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<EvaluationCycle | null>(null);
  const [peerModalCycle, setPeerModalCycle] = useState<EvaluationCycle | null>(null);
  const [selectedEvaluateeId, setSelectedEvaluateeId] = useState<string>('');
  const [selectedPeers, setSelectedPeers] = useState<string[]>([]);
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);
  const [confirmActivateId, setConfirmActivateId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('2026-12-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? '');
  const [areaIds, setAreaIds] = useState<string[]>(areas.map((a) => a.id));
  const [activePerspectives, setActivePerspectives] = useState<EvaluationPerspective[]>([
    'AUTOEVALUACION',
    'JEFE',
    'PAR',
  ]);
  const [weights, setWeights] = useState<PerspectiveWeights>({
    JEFE: 40,
    AUTOEVALUACION: 20,
    PAR: 30,
    SUBORDINADO: 10,
  });

  const reloadCycles = () => {
    setCycles(cycleService.getCycles());
    triggerRefresh();
  };

  const openNewModal = () => {
    setEditingCycle(null);
    setName('');
    setDescription('');
    setStartDate('2027-01-15');
    setEndDate('2027-02-28');
    setTemplateId(templates[0]?.id ?? '');
    setAreaIds(areas.map((a) => a.id));
    setActivePerspectives(['AUTOEVALUACION', 'JEFE', 'PAR']);
    setWeights({ JEFE: 40, AUTOEVALUACION: 20, PAR: 30, SUBORDINADO: 10 });
    setModalOpen(true);
  };

  const openEditModal = (c: EvaluationCycle) => {
    setEditingCycle(c);
    setName(c.name);
    setDescription(c.description);
    setStartDate(c.startDate);
    setEndDate(c.endDate);
    setTemplateId(c.templateId);
    setAreaIds(c.areaIds);
    setActivePerspectives(c.activePerspectives);
    setWeights(c.perspectiveWeights);
    setModalOpen(true);
  };

  const handleSaveCycle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('El nombre del ciclo es obligatorio.', 'error');
      return;
    }
    if (areaIds.length === 0) {
      showToast('Selecciona al menos un área participante.', 'error');
      return;
    }
    if (activePerspectives.length === 0) {
      showToast('Activa al menos una perspectiva de evaluación.', 'error');
      return;
    }
    if (endDate < startDate) {
      showToast('La fecha de cierre debe ser posterior a la de inicio.', 'error');
      return;
    }

    const totalW = weights.AUTOEVALUACION + weights.JEFE + weights.PAR + weights.SUBORDINADO;
    if (totalW !== 100) {
      showToast(`La suma de pesos por perspectiva debe ser 100% (actual: ${totalW}%).`, 'error');
      return;
    }

    const defaultPeers: Record<string, string[]> = editingCycle?.peerAssignments ?? {};
    if (!editingCycle) {
      for (const col of collaborators) {
        const sameAreaPeers = collaborators
          .filter((other) => other.id !== col.id && other.areaId === col.areaId)
          .slice(0, 2)
          .map((p) => p.id);
        defaultPeers[col.id] = sameAreaPeers;
      }
    }

    cycleService.saveCycle({
      id: editingCycle?.id,
      createdAt: editingCycle?.createdAt,
      name: name.trim(),
      description: description.trim(),
      startDate,
      endDate,
      status: editingCycle?.status ?? 'BORRADOR',
      areaIds,
      templateId,
      activePerspectives,
      perspectiveWeights: weights,
      peerAssignments: defaultPeers,
    });

    showToast(editingCycle ? 'Ciclo actualizado correctamente.' : 'Ciclo creado en estado Borrador.');
    setModalOpen(false);
    reloadCycles();
  };

  const handleActivate = (cycleId: string) => {
    const cycle = cycleService.getCycleById(cycleId);
    if (!cycle) return;
    const beforeCount = cycleService.getCycleProgress(cycleId).total;
    cycleService.activateCycle(cycleId);
    const afterCount = cycleService.getCycleProgress(cycleId).total;
    const generated = Math.max(0, afterCount - beforeCount);
    showToast(
      `Ciclo activado. Se generaron ${generated} evaluaciones 360° pendientes automáticamente.`
    );
    setConfirmActivateId(null);
    reloadCycles();
  };

  const handleClose = (cycleId: string) => {
    cycleService.closeCycle(cycleId);
    showToast('Ciclo cerrado. Las calificaciones quedan consolidadas para histórico.');
    setConfirmCloseId(null);
    reloadCycles();
  };

  const openPeerModal = (c: EvaluationCycle) => {
    const eligible = collaborators.filter((u) => c.areaIds.includes(u.areaId));
    const firstId = eligible[0]?.id ?? '';
    setPeerModalCycle(c);
    setSelectedEvaluateeId(firstId);
    setSelectedPeers(c.peerAssignments[firstId] ?? []);
  };

  const handleSelectEvaluatee = (evaluateeId: string) => {
    if (!peerModalCycle) return;
    setSelectedEvaluateeId(evaluateeId);
    setSelectedPeers(peerModalCycle.peerAssignments[evaluateeId] ?? []);
  };

  const handleSavePeers = () => {
    if (!peerModalCycle || !selectedEvaluateeId) return;
    cycleService.updatePeerAssignments(peerModalCycle.id, selectedEvaluateeId, selectedPeers);
    const refreshed = cycleService.getCycleById(peerModalCycle.id) ?? null;
    setPeerModalCycle(refreshed);
    showToast('Pares evaluadores actualizados.');
    reloadCycles();
  };

  const getStatusBadge = (status: CycleStatus) => {
    if (status === 'ACTIVO') return <StatusBadge label="Activo" tone="success" icon="check" />;
    if (status === 'BORRADOR') return <StatusBadge label="Borrador" tone="warning" icon="edit" />;
    return <StatusBadge label="Cerrado" tone="neutral" icon="clock" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Ciclos de Evaluación
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configura fechas, áreas participantes, pesos de perspectivas y asignación de pares 360°.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo ciclo</span>
        </button>
      </div>

      {cycles.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="No hay ciclos creados"
          description="Crea tu primer ciclo de evaluación 360° para generar evaluaciones automáticamente."
          actionLabel="Crear primer ciclo"
          onAction={openNewModal}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {cycles.map((c) => {
            const progress = cycleService.getCycleProgress(c.id);
            const tpl = templates.find((t) => t.id === c.templateId);
            const areaNames = areas
              .filter((a) => c.areaIds.includes(a.id))
              .map((a) => a.name)
              .join(' · ');

            return (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {c.name}
                      </h3>
                      {getStatusBadge(c.status)}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{c.description}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span className="font-mono-nums">
                        {c.startDate} → {c.endDate}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Plantilla: {tpl?.name ?? 'Estándar'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Áreas: {areaNames}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openPeerModal(c)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Asignar pares</span>
                    </button>

                    {c.status !== 'CERRADO' && (
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        Editar
                      </button>
                    )}

                    {c.status === 'BORRADOR' && (
                      <button
                        type="button"
                        onClick={() => setConfirmActivateId(c.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Activar ciclo</span>
                      </button>
                    )}

                    {c.status === 'ACTIVO' && (
                      <button
                        type="button"
                        onClick={() => setConfirmCloseId(c.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Cerrar ciclo</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800 items-center">
                  <div className="lg:col-span-6">
                    <ProgressBar
                      value={progress.percentage}
                      label={`Avance de evaluaciones (${progress.completed} de ${progress.total} enviadas)`}
                      tone={progress.percentage === 100 ? 'emerald' : 'teal'}
                    />
                  </div>
                  <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>
                      Ponderación: Jefe{' '}
                      <strong className="font-mono-nums text-slate-900 dark:text-slate-100">
                        {c.perspectiveWeights.JEFE}%
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Pares{' '}
                      <strong className="font-mono-nums text-slate-900 dark:text-slate-100">
                        {c.perspectiveWeights.PAR}%
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Auto{' '}
                      <strong className="font-mono-nums text-slate-900 dark:text-slate-100">
                        {c.perspectiveWeights.AUTOEVALUACION}%
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Subord.{' '}
                      <strong className="font-mono-nums text-slate-900 dark:text-slate-100">
                        {c.perspectiveWeights.SUBORDINADO}%
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Ciclo */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingCycle ? 'Editar ciclo de evaluación' : 'Nuevo ciclo de evaluación'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCycle} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre del ciclo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Evaluación 360° — 1er Semestre 2027"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Objetivo y alcance del ciclo..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fecha inicio *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fecha cierre *
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Plantilla usada *
                  </label>
                  <select
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Áreas participantes
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {areas.map((area) => {
                    const checked = areaIds.includes(area.id);
                    return (
                      <label
                        key={area.id}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                          checked
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 font-medium'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setAreaIds((prev) =>
                              prev.includes(area.id)
                                ? prev.filter((id) => id !== area.id)
                                : [...prev, area.id]
                            )
                          }
                          className="accent-teal-700"
                        />
                        <span className="truncate">{area.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Perspectivas activas y pesos (deben sumar 100%)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PERSPECTIVES_LIST.map((p) => {
                    const active = activePerspectives.includes(p.key);
                    return (
                      <div
                        key={p.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2"
                      >
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() =>
                              setActivePerspectives((prev) =>
                                prev.includes(p.key)
                                  ? prev.filter((k) => k !== p.key)
                                  : [...prev, p.key]
                              )
                            }
                            className="accent-teal-700"
                          />
                          <span>{p.label}</span>
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={weights[p.key]}
                            onChange={(e) =>
                              setWeights((prev) => ({
                                ...prev,
                                [p.key]: Number(e.target.value) || 0,
                              }))
                            }
                            className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-right text-xs font-mono-nums text-slate-900 dark:text-slate-100"
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400">%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  {editingCycle ? 'Guardar cambios' : 'Crear ciclo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Asignación de Pares */}
      {peerModalCycle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Asignación de pares — {peerModalCycle.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Selecciona un colaborador y define quiénes serán sus evaluadores pares.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPeerModalCycle(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {collaborators
                  .filter((u) => peerModalCycle.areaIds.includes(u.areaId))
                  .map((col) => {
                    const active = col.id === selectedEvaluateeId;
                    const count = (peerModalCycle.peerAssignments[col.id] ?? []).length;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => handleSelectEvaluatee(col.id)}
                        className={`w-full text-left px-3 py-2.5 text-xs flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 font-semibold'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="truncate">{col.name}</span>
                        <span className="font-mono-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                          {count} pares
                        </span>
                      </button>
                    );
                  })}
              </div>

              <div className="md:col-span-7 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 max-h-72 overflow-y-auto">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Evaluadores pares disponibles
                </div>
                <div className="space-y-2">
                  {collaborators
                    .filter((u) => u.id !== selectedEvaluateeId)
                    .map((peer) => {
                      const checked = selectedPeers.includes(peer.id);
                      const area = areas.find((a) => a.id === peer.areaId);
                      return (
                        <label
                          key={peer.id}
                          className="flex items-center justify-between gap-2 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedPeers((prev) =>
                                  prev.includes(peer.id)
                                    ? prev.filter((id) => id !== peer.id)
                                    : [...prev, peer.id]
                                )
                              }
                              className="accent-teal-700"
                            />
                            <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                              {peer.name}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                            {area?.name}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setPeerModalCycle(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handleSavePeers}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Guardar asignación</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmActivateId !== null}
        title="Activar ciclo de evaluación"
        description="Al activar el ciclo se generarán automáticamente todas las evaluaciones 360° pendientes (autoevaluación, jefe directo y pares asignados) para los colaboradores de las áreas seleccionadas."
        confirmLabel="Sí, activar ciclo"
        variant="primary"
        onConfirm={() => confirmActivateId && handleActivate(confirmActivateId)}
        onCancel={() => setConfirmActivateId(null)}
      />

      <ConfirmDialog
        open={confirmCloseId !== null}
        title="Cerrar ciclo de evaluación"
        description="Una vez cerrado el ciclo no se podrán recibir nuevas evaluaciones y los resultados quedarán consolidados en el historial."
        confirmLabel="Sí, cerrar ciclo"
        variant="danger"
        onConfirm={() => confirmCloseId && handleClose(confirmCloseId)}
        onCancel={() => setConfirmCloseId(null)}
      />
    </div>
  );
};
