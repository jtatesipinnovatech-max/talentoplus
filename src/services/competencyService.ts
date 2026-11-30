import { Competency, EvaluationTemplate } from '../types';
import { SEED_COMPETENCIES, SEED_TEMPLATES } from '../data/seedData';
import { generateId, getTodayISO, readCollection, STORAGE_KEYS, writeCollection } from './storageService';

/**
 * Servicio de competencias y plantillas de evaluación.
 *
 * MIGRACIÓN A FIRESTORE:
 * Colecciones `competencies/{id}` y `evaluationTemplates/{id}`.
 */

export const competencyService = {
  getCompetencies(): Competency[] {
    return readCollection<Competency[]>(STORAGE_KEYS.COMPETENCIES, SEED_COMPETENCIES);
  },

  getCompetencyById(id: string): Competency | undefined {
    return this.getCompetencies().find((c) => c.id === id);
  },

  saveCompetency(comp: Omit<Competency, 'id'> & { id?: string }): Competency {
    const list = this.getCompetencies();
    if (comp.id) {
      const updated = list.map((c) => (c.id === comp.id ? { ...c, ...comp } : c));
      writeCollection(STORAGE_KEYS.COMPETENCIES, updated);
      return updated.find((c) => c.id === comp.id)!;
    }
    const created: Competency = { ...comp, id: generateId('comp') };
    writeCollection(STORAGE_KEYS.COMPETENCIES, [...list, created]);
    return created;
  },

  deleteCompetency(id: string): void {
    const list = this.getCompetencies().filter((c) => c.id !== id);
    writeCollection(STORAGE_KEYS.COMPETENCIES, list);
  },

  // Plantillas
  getTemplates(): EvaluationTemplate[] {
    return readCollection<EvaluationTemplate[]>(STORAGE_KEYS.TEMPLATES, SEED_TEMPLATES);
  },

  getTemplateById(id: string): EvaluationTemplate | undefined {
    return this.getTemplates().find((t) => t.id === id);
  },

  saveTemplate(
    tpl: Omit<EvaluationTemplate, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
  ): EvaluationTemplate {
    const list = this.getTemplates();
    if (tpl.id) {
      const updated = list.map((t) => (t.id === tpl.id ? { ...t, ...tpl } : t));
      writeCollection(STORAGE_KEYS.TEMPLATES, updated);
      return updated.find((t) => t.id === tpl.id)!;
    }
    const created: EvaluationTemplate = {
      ...tpl,
      id: generateId('tpl'),
      createdAt: getTodayISO(),
    };
    writeCollection(STORAGE_KEYS.TEMPLATES, [...list, created]);
    return created;
  },

  deleteTemplate(id: string): void {
    const list = this.getTemplates().filter((t) => t.id !== id);
    writeCollection(STORAGE_KEYS.TEMPLATES, list);
  },
};
