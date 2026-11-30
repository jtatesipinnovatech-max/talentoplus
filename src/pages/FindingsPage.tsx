import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Edit2, ListChecks, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import { actionPlanService } from '../services/actionPlanService';
import { competencyService } from '../services/competencyService';
import { cycleService } from '../services/cycleService';
import {
  findingService,
  getFindingTypeLabel,
  getSeverityLabel,
} from '../services/findingService';
import { organizationService } from '../services/organizationService';
import { Finding, FindingSeverity, FindingType, ResourceType } from '../types';

export const FindingsPage: React.FC = () => {
  const { user, refreshTick, triggerRefresh } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const findings = useMemo(() => findingService.getFindings(), [refreshTick]);
  const users = useMemo(() => organizationService.getUsers(), [refreshTick]);
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const competencies = useMemo(() => competencyService.getCompetencies(), [refreshTick]);
  const cycles = useMemo(() => cycleService.getCycles(), [refreshTick]);
  const plans = useMemo(() => actionPlanService.getPlans(), [refreshTick]);

  // Filtros
  const [cycleFilter, setCycleFilter] = useState('TODOS');
  const [severityFilter, setSeverityFilter] = useState<'TODAS' | FindingSeverity>('TODAS');
  const [typeFilter, setTypeFilter] = useState<'TODOS' | FindingType>('TODOS');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Hallazgo
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFinding, setEditingFinding] = useState<Finding | null>(null);
  const [fColabId, setFColabId] = useState('');
  const [fCycleId, setFCycleId] = useState(cycles[0]?.id ?? '');
  const [fCompId, setFCompId] = useState(competencies[0]?.id ?? '');
  const [fTitle, setFTitle] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fType, setFType] = useState<FindingType>('OPORTUNIDAD_MEJORA');
  const [fSeverity, setFSeverity] = useState<FindingSeverity>('MEDIA');

  // Modal Crear Plan desde Hallazgo
  const [planFinding, setPlanFinding] = useState<Finding | null>(null);
  const [planObjective, setPlanObjective] = useState('');
  const [planDueDate, setPlanDueDate] = useState('2026-12-30');
  const [planFirstTask, setPlanFirstTask] = useState('');
  const [planResourceTitle, setPlanResourceTitle] = useState('');
  const [planResourceType, setPlanResourceType] = useState<ResourceType>('capacitacion');

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const eligibleCollaborators = useMemo(() => {
    const allColabs = users.filter((u) => u.role === 'COLABORADOR' && u.active);
    if (user?.role === 'JEFE_DIRECTO') {
      return allColabs.filter((c) => c.managerId === user.id);
    }
    return allColabs;
  }, [users, user]);

  if (!user) return null;

  const scopedFindings = findings.filter((f) => {
    if (user.role === 'COLABORADOR') return f.collaboratorId === user.id;
    if (user.role === 'JEFE_DIRECTO') {
      const col = users.find((u) => u.id === f.collaboratorId);
      return col?.managerId === user.id;
    }
    return true;
  });

  const filtered = scopedFindings.filter((f) => {
    if (cycleFilter !== 'TODOS' && f.cycleId !== cycleFilter) return false;
    if (severityFilter !== 'TODAS' && f.severity !== severityFilter) return false;
    if (typeFilter !== 'TODOS' && f.type !== typeFilter) return false;
    if (searchQuery.trim()) {
      const col = users.find((u) => u.id === f.collaboratorId);
      const q = searchQuery.toLowerCase();
      if (
        !f.title.toLowerCase().includes(q) &&
        !f.description.toLowerCase().includes(q) &&
        !(col?.name.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
    }
    return true;
  });

  const openNewFinding = () => {
    setEditingFinding(null);
    setFColabId(eligibleCollaborators[0]?.id ?? '');
    setFCycleId(cycleService.getActiveCycle()?.id ?? cycles[0]?.id ?? '');
    setFCompId(competencies[0]?.id ?? '');
    setFTitle('');
    setFDesc('');
    setFType('OPORTUNIDAD_MEJORA');
    setFSeverity('MEDIA');
    setModalOpen(true);
  };

  const openEditFinding = (f: Finding) => {
    setEditingFinding(f);
    setFColabId(f.collaboratorId);
    setFCycleId(f.cycleId);
    setFCompId(f.competencyId);
    setFTitle(f.title);
    setFDesc(f.description);
    setFType(f.type);
    setFSeverity(f.severity);
    setModalOpen(true);
  };

  const handleSaveFinding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fColabId || !fTitle.trim() || !fDesc.trim()) {
      showToast('Completa todos los campos obligatorios del hallazgo.', 'error');
      return;
    }
    findingService.saveFinding({
      id: editingFinding?.id,
      createdAt: editingFinding?.createdAt,
      collaboratorId: fColabId,
      cycleId: fCycleId,
      competencyId: fCompId,
      title: fTitle.trim(),
      description: fDesc.trim(),
      type: fType,
      severity: fSeverity,
      createdById: editingFinding?.createdById ?? user.id,
    });
    showToast(editingFinding ? 'Hallazgo actualizado.' : 'Hallazgo registrado correctamente.');
    setModalOpen(false);
    triggerRefresh();
  };

  const openCreatePlanModal = (f: Finding) => {
    setPlanFinding(f);
    setPlanObjective(`Cerrar hallazgo: ${f.title}`);
    setPlanDueDate('2026-12-30');
    setPlanFirstTask('');
    setPlanResourceTitle('');
    setPlanResourceType('capacitacion');
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planFinding || !planObjective.trim()) {
      showToast('Define el objetivo del plan de acción.', 'error');
      return;
    }
    actionPlanService.savePlan({
      findingId: planFinding.id,
      collaboratorId: planFinding.collaboratorId,
      createdById: user.id,
      objective: planObjective.trim(),
      dueDate: planDueDate,
      status: 'PENDIENTE',
      tasks: planFirstTask.trim()
        ? [
            {
              id: `tsk-${Date.now().toString(36)}`,
              description: planFirstTask.trim(),
              responsibleId: planFinding.collaboratorId,
              dueDate: planDueDate,
              status: 'PENDIENTE',
            },
          ]
        : [],
      resources: planResourceTitle.trim()
        ? [
            {
              id: `res-${Date.now().toString(36)}`,
              title: planResourceTitle.trim(),
              type: planResourceType,
            },
          ]
        : [],
      comments: [],
    });
    showToast('Plan de acción creado y vinculado al hallazgo.');
    setPlanFinding(null);
    triggerRefresh();
    navigate('/planes-accion');
  };

  const handleDelete = (id: string) => {
    findingService.deleteFinding(id);
    showToast('Hallazgo eliminado.');
    setDeleteId(null);
    triggerRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Hallazgos de Evaluación
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Registro de brechas, comportamientos observables, oportunidades de mejora y fortalezas.
          </p>
        </div>

        {user.role !== 'COLABORADOR' && (
          <button
            type="button"
            onClick={openNewFinding}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar hallazgo</span>
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar hallazgo o colaborador..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <select
          value={cycleFilter}
          onChange={(e) => setCycleFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        >
          <option value="TODOS">Todos los ciclos</option>
          {cycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'TODOS' | FindingType)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        >
          <option value="TODOS">Todos los tipos</option>
          <option value="BRECHA_CONOCIMIENTO">Brecha de conocimiento</option>
          <option value="COMPORTAMIENTO">Comportamiento</option>
          <option value="OPORTUNIDAD_MEJORA">Oportunidad de mejora</option>
          <option value="FORTALEZA">Fortaleza</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'TODAS' | FindingSeverity)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
        >
          <option value="TODAS">Todas las severidades</option>
          <option value="CRITICA">Crítica</option>
          <option value="ALTA">Alta</option>
          <option value="MEDIA">Media</option>
          <option value="BAJA">Baja</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No hay hallazgos con esos criterios"
          description="Ajusta los filtros o registra un nuevo hallazgo a partir de los resultados 360°."
          actionLabel={user.role !== 'COLABORADOR' ? 'Registrar hallazgo' : undefined}
          onAction={user.role !== 'COLABORADOR' ? openNewFinding : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((f) => {
            const colab = users.find((u) => u.id === f.collaboratorId);
            const area = areas.find((a) => a.id === colab?.areaId);
            const comp = competencies.find((c) => c.id === f.competencyId);
            const cycle = cycles.find((c) => c.id === f.cycleId);
            const linkedPlans = plans.filter((p) => p.findingId === f.id);

            return (
              <div
                key={f.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {f.title}
                    </h3>
                    <StatusBadge
                      label={`Severidad ${getSeverityLabel(f.severity)}`}
                      tone={
                        f.severity === 'CRITICA'
                          ? 'danger'
                          : f.severity === 'ALTA'
                            ? 'danger'
                            : f.severity === 'MEDIA'
                              ? 'warning'
                              : 'success'
                      }
                      icon={
                        f.severity === 'CRITICA'
                          ? 'critical'
                          : f.severity === 'ALTA'
                            ? 'alert'
                            : undefined
                      }
                    />
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {f.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <Link
                      to={`/colaboradores/${colab?.id}`}
                      className="font-semibold text-teal-800 dark:text-teal-400 hover:underline"
                    >
                      {colab?.name ?? 'Colaborador'}
                    </Link>
                    <span aria-hidden="true">·</span>
                    <span>{area?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getFindingTypeLabel(f.type)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Competencia: {comp?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-nums">{cycle?.name}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {linkedPlans.length > 0 && (
                    <Link
                      to="/planes-accion"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      Ver {linkedPlans.length} plan{linkedPlans.length > 1 ? 'es' : ''}
                    </Link>
                  )}

                  {user.role !== 'COLABORADOR' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openCreatePlanModal(f)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        <span>Crear plan de acción</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditFinding(f)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        title="Editar hallazgo"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(f.id)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                        title="Eliminar hallazgo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Hallazgo */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingFinding ? 'Editar hallazgo' : 'Registrar nuevo hallazgo'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveFinding} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Colaborador *
                  </label>
                  <select
                    value={fColabId}
                    onChange={(e) => setFColabId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {eligibleCollaborators.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ciclo de origen *
                  </label>
                  <select
                    value={fCycleId}
                    onChange={(e) => setFCycleId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {cycles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="Ej. Fortalecer habilidades de negociación consultiva"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descripción y evidencia *
                </label>
                <textarea
                  rows={3}
                  required
                  value={fDesc}
                  onChange={(e) => setFDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Competencia
                  </label>
                  <select
                    value={fCompId}
                    onChange={(e) => setFCompId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {competencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo
                  </label>
                  <select
                    value={fType}
                    onChange={(e) => setFType(e.target.value as FindingType)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="BRECHA_CONOCIMIENTO">Brecha de conocimiento</option>
                    <option value="COMPORTAMIENTO">Comportamiento</option>
                    <option value="OPORTUNIDAD_MEJORA">Oportunidad de mejora</option>
                    <option value="FORTALEZA">Fortaleza</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Severidad
                  </label>
                  <select
                    value={fSeverity}
                    onChange={(e) => setFSeverity(e.target.value as FindingSeverity)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="BAJA">Baja</option>
                    <option value="MEDIA">Media</option>
                    <option value="ALTA">Alta</option>
                    <option value="CRITICA">Crítica</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  Guardar hallazgo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Crear Plan desde Hallazgo */}
      {planFinding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Crear plan de acción vinculado
              </h3>
              <button
                type="button"
                onClick={() => setPlanFinding(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePlan} className="mt-4 space-y-4">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-700 dark:text-slate-300">
                Hallazgo: <strong>{planFinding.title}</strong>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Objetivo / Meta medible *
                </label>
                <textarea
                  rows={2}
                  required
                  value={planObjective}
                  onChange={(e) => setPlanObjective(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Fecha límite del plan *
                </label>
                <input
                  type="date"
                  required
                  value={planDueDate}
                  onChange={(e) => setPlanDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono-nums text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primera tarea / acción concreta
                </label>
                <input
                  type="text"
                  value={planFirstTask}
                  onChange={(e) => setPlanFirstTask(e.target.value)}
                  placeholder="Ej. Completar módulo práctico y aplicar en proyecto real"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Recurso sugerido (opcional)
                  </label>
                  <input
                    type="text"
                    value={planResourceTitle}
                    onChange={(e) => setPlanResourceTitle(e.target.value)}
                    placeholder="Nombre de curso, mentoría o lectura"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo recurso
                  </label>
                  <select
                    value={planResourceType}
                    onChange={(e) => setPlanResourceType(e.target.value as ResourceType)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="capacitacion">Capacitación</option>
                    <option value="curso">Curso</option>
                    <option value="mentoria">Mentoría</option>
                    <option value="lectura">Lectura</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPlanFinding(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  Crear plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Eliminar hallazgo"
        description="Se eliminará este hallazgo del registro. ¿Deseas continuar?"
        confirmLabel="Sí, eliminar"
        variant="danger"
        onConfirm={() => deleteId && handleDelete(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
