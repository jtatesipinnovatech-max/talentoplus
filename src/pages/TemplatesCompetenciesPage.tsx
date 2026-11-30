import React, { useMemo, useState } from 'react';
import { Edit2, Layers, Plus, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useAuth } from '../hooks/useAuth';
import { competencyService } from '../services/competencyService';
import { organizationService } from '../services/organizationService';
import { Competency, CompetencyCategory, EvaluationTemplate, TemplateCompetencyItem } from '../types';

const CATEGORY_LABELS: Record<CompetencyCategory, string> = {
  tecnica: 'Técnica',
  blanda: 'Blanda',
  liderazgo: 'Liderazgo',
  conocimiento: 'Conocimiento',
};

export const TemplatesCompetenciesPage: React.FC = () => {
  const { refreshTick, triggerRefresh } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'competencias' | 'plantillas'>('competencias');

  const competencies = useMemo(() => competencyService.getCompetencies(), [refreshTick]);
  const templates = useMemo(() => competencyService.getTemplates(), [refreshTick]);
  const areas = useMemo(() => organizationService.getAreas(), [refreshTick]);
  const positions = useMemo(() => organizationService.getPositions(), [refreshTick]);

  // Competency modal
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<Competency | null>(null);
  const [compName, setCompName] = useState('');
  const [compDesc, setCompDesc] = useState('');
  const [compCategory, setCompCategory] = useState<CompetencyCategory>('blanda');
  const [compWeight, setCompWeight] = useState(15);
  const [scaleDesc, setScaleDesc] = useState<Record<1 | 2 | 3 | 4 | 5, string>>({
    1: 'Desempeño inicial por debajo del mínimo esperado.',
    2: 'En desarrollo; requiere seguimiento frecuente.',
    3: 'Cumple consistentemente lo esperado para el cargo.',
    4: 'Supera expectativas con autonomía y calidad.',
    5: 'Referente organizacional que inspira y forma a otros.',
  });

  // Template modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<EvaluationTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplAreaIds, setTplAreaIds] = useState<string[]>([]);
  const [tplPositionIds, setTplPositionIds] = useState<string[]>([]);
  const [tplItems, setTplItems] = useState<TemplateCompetencyItem[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<{ type: 'comp' | 'tpl'; id: string } | null>(
    null
  );

  const openNewComp = () => {
    setEditingComp(null);
    setCompName('');
    setCompDesc('');
    setCompCategory('blanda');
    setCompWeight(15);
    setScaleDesc({
      1: 'Desempeño inicial por debajo del mínimo esperado.',
      2: 'En desarrollo; requiere seguimiento frecuente.',
      3: 'Cumple consistentemente lo esperado para el cargo.',
      4: 'Supera expectativas con autonomía y calidad.',
      5: 'Referente organizacional que inspira y forma a otros.',
    });
    setCompModalOpen(true);
  };

  const openEditComp = (c: Competency) => {
    setEditingComp(c);
    setCompName(c.name);
    setCompDesc(c.description);
    setCompCategory(c.category);
    setCompWeight(c.defaultWeight);
    setScaleDesc({ ...c.scaleDescriptions });
    setCompModalOpen(true);
  };

  const handleSaveComp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim() || !compDesc.trim()) {
      showToast('Completa el nombre y descripción de la competencia.', 'error');
      return;
    }
    competencyService.saveCompetency({
      id: editingComp?.id,
      name: compName.trim(),
      description: compDesc.trim(),
      category: compCategory,
      defaultWeight: Number(compWeight) || 10,
      scaleDescriptions: scaleDesc,
    });
    showToast(editingComp ? 'Competencia actualizada.' : 'Competencia creada correctamente.');
    setCompModalOpen(false);
    triggerRefresh();
  };

  const openNewTpl = () => {
    setEditingTpl(null);
    setTplName('');
    setTplDesc('');
    setTplAreaIds(areas.map((a) => a.id));
    setTplPositionIds([]);
    setTplItems(competencies.slice(0, 4).map((c) => ({ competencyId: c.id, weight: 25 })));
    setTplModalOpen(true);
  };

  const openEditTpl = (t: EvaluationTemplate) => {
    setEditingTpl(t);
    setTplName(t.name);
    setTplDesc(t.description);
    setTplAreaIds(t.areaIds);
    setTplPositionIds(t.positionIds);
    setTplItems(t.items);
    setTplModalOpen(true);
  };

  const handleSaveTpl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) {
      showToast('El nombre de la plantilla es obligatorio.', 'error');
      return;
    }
    if (tplItems.length === 0) {
      showToast('Agrega al menos una competencia a la plantilla.', 'error');
      return;
    }
    const weightSum = tplItems.reduce((s, i) => s + i.weight, 0);
    if (weightSum !== 100) {
      showToast(`La suma de pesos de la plantilla debe ser 100% (actual: ${weightSum}%).`, 'error');
      return;
    }

    competencyService.saveTemplate({
      id: editingTpl?.id,
      createdAt: editingTpl?.createdAt,
      name: tplName.trim(),
      description: tplDesc.trim(),
      areaIds: tplAreaIds,
      positionIds: tplPositionIds,
      items: tplItems,
    });
    showToast(editingTpl ? 'Plantilla actualizada.' : 'Plantilla creada correctamente.');
    setTplModalOpen(false);
    triggerRefresh();
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'comp') {
      competencyService.deleteCompetency(deleteTarget.id);
      showToast('Competencia eliminada.');
    } else {
      competencyService.deleteTemplate(deleteTarget.id);
      showToast('Plantilla eliminada.');
    }
    setDeleteTarget(null);
    triggerRefresh();
  };

  const tplWeightSum = tplItems.reduce((s, i) => s + i.weight, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Competencias y Plantillas
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Define el diccionario de competencias, escalas 1–5 y plantillas ponderadas por área o cargo.
          </p>
        </div>

        <button
          type="button"
          onClick={activeTab === 'competencias' ? openNewComp : openNewTpl}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{activeTab === 'competencias' ? 'Nueva competencia' : 'Nueva plantilla'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('competencias')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            activeTab === 'competencias'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Competencias ({competencies.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('plantillas')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            activeTab === 'plantillas'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Plantillas de evaluación ({templates.length})
        </button>
      </div>

      {activeTab === 'competencias' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {competencies.map((comp) => (
            <div
              key={comp.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {comp.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Categoría: {CATEGORY_LABELS[comp.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">Peso sugerido: {comp.defaultWeight}%</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditComp(comp)}
                      className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Editar competencia"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'comp', id: comp.id })}
                      className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                      title="Eliminar competencia"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {comp.description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                Nivel 5: {comp.scaleDescriptions[5]}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {templates.map((tpl) => {
            const areaNames = areas
              .filter((a) => tpl.areaIds.includes(a.id))
              .map((a) => a.name)
              .join(' · ');
            const posNames = positions
              .filter((p) => tpl.positionIds.includes(p.id))
              .map((p) => p.name)
              .join(' · ');

            return (
              <div
                key={tpl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {tpl.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      {tpl.description}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Áreas: {areaNames || 'Todas'}</span>
                      {posNames && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Cargos: {posNames}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditTpl(tpl)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'tpl', id: tpl.id })}
                      className="rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {tpl.items.map((item) => {
                    const comp = competencies.find((c) => c.id === item.competencyId);
                    return (
                      <div
                        key={item.competencyId}
                        className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {comp?.name ?? item.competencyId}
                        </span>
                        <span className="font-mono-nums font-semibold text-teal-800 dark:text-teal-400 ml-2 shrink-0">
                          {item.weight}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Competencia */}
      {compModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingComp ? 'Editar competencia' : 'Nueva competencia'}
              </h3>
              <button
                type="button"
                onClick={() => setCompModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveComp} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={compCategory}
                    onChange={(e) => setCompCategory(e.target.value as CompetencyCategory)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="tecnica">Técnica</option>
                    <option value="blanda">Blanda</option>
                    <option value="liderazgo">Liderazgo</option>
                    <option value="conocimiento">Conocimiento</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Descripción *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={compDesc}
                    onChange={(e) => setCompDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Peso (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={compWeight}
                    onChange={(e) => setCompWeight(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Descriptores de escala (1 a 5)
                </label>
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <div key={lvl} className="flex items-center gap-2">
                    <span className="w-8 text-xs font-mono-nums font-bold text-slate-600 dark:text-slate-400">
                      {lvl}/5
                    </span>
                    <input
                      type="text"
                      value={scaleDesc[lvl]}
                      onChange={(e) =>
                        setScaleDesc((prev) => ({ ...prev, [lvl]: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCompModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  Guardar competencia
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Plantilla */}
      {tplModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingTpl ? 'Editar plantilla' : 'Nueva plantilla de evaluación'}
              </h3>
              <button
                type="button"
                onClick={() => setTplModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTpl} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de plantilla *
                </label>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Áreas asignadas
                </label>
                <div className="flex flex-wrap gap-2">
                  {areas.map((a) => (
                    <label
                      key={a.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={tplAreaIds.includes(a.id)}
                        onChange={() =>
                          setTplAreaIds((prev) =>
                            prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                          )
                        }
                        className="accent-teal-700"
                      />
                      <span>{a.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Competencias incluidas y peso porcentual
                  </label>
                  <span
                    className={`text-xs font-mono-nums font-bold ${
                      tplWeightSum === 100
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    Total: {tplWeightSum}%
                  </span>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                  {competencies.map((comp) => {
                    const existing = tplItems.find((i) => i.competencyId === comp.id);
                    return (
                      <div
                        key={comp.id}
                        className="flex items-center justify-between gap-3 py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
                      >
                        <label className="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(existing)}
                            onChange={() => {
                              if (existing) {
                                setTplItems((prev) =>
                                  prev.filter((i) => i.competencyId !== comp.id)
                                );
                              } else {
                                setTplItems((prev) => [
                                  ...prev,
                                  { competencyId: comp.id, weight: comp.defaultWeight },
                                ]);
                              }
                            }}
                            className="accent-teal-700"
                          />
                          <span>{comp.name}</span>
                        </label>
                        {existing && (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={existing.weight}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setTplItems((prev) =>
                                  prev.map((i) =>
                                    i.competencyId === comp.id ? { ...i, weight: val } : i
                                  )
                                );
                              }}
                              className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-right text-xs font-mono-nums text-slate-900 dark:text-slate-100"
                            />
                            <span className="text-xs text-slate-500 dark:text-slate-400">%</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setTplModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  Guardar plantilla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget?.type === 'comp' ? 'Eliminar competencia' : 'Eliminar plantilla'}
        description="Esta acción eliminará el registro seleccionado. ¿Deseas confirmar?"
        confirmLabel="Sí, eliminar"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
