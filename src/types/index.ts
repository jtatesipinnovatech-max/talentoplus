export type UserRole = 'GESTION_HUMANA' | 'JEFE_DIRECTO' | 'COLABORADOR';

export type CompetencyCategory = 'tecnica' | 'blanda' | 'liderazgo' | 'conocimiento';

export type EvaluationPerspective = 'AUTOEVALUACION' | 'JEFE' | 'PAR' | 'SUBORDINADO';

export type CycleStatus = 'BORRADOR' | 'ACTIVO' | 'CERRADO';

export type EvaluationStatus = 'PENDIENTE' | 'BORRADOR' | 'ENVIADA';

export type PerformanceTier = 'BAJO' | 'MEDIO' | 'ALTO' | 'SIN_DATOS';

export type FindingType =
  | 'BRECHA_CONOCIMIENTO'
  | 'COMPORTAMIENTO'
  | 'OPORTUNIDAD_MEJORA'
  | 'FORTALEZA';

export type FindingSeverity = 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA';

export type ActionTaskStatus = 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'VENCIDA';

export type ActionPlanStatus = 'PENDIENTE' | 'EN_PROGRESO' | 'VENCIDO' | 'COMPLETADO';

export type ResourceType = 'capacitacion' | 'curso' | 'mentoria' | 'lectura';

export interface Company {
  id: string;
  name: string;
  industry: string;
  nit: string;
  city: string;
}

export interface Area {
  id: string;
  name: string;
  description: string;
  leaderId?: string;
}

export interface Position {
  id: string;
  name: string;
  areaId: string;
  level: 'Operativo' | 'Profesional' | 'Liderazgo' | 'Directivo';
}

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  areaId: string;
  positionId: string;
  managerId?: string;
  hireDate: string; // YYYY-MM-DD
  active: boolean;
  avatarInitials: string;
}

export interface Competency {
  id: string;
  name: string;
  description: string;
  category: CompetencyCategory;
  defaultWeight: number; // percentage
  scaleDescriptions: Record<1 | 2 | 3 | 4 | 5, string>;
}

export interface TemplateCompetencyItem {
  competencyId: string;
  weight: number; // sum = 100 in a template
}

export interface EvaluationTemplate {
  id: string;
  name: string;
  description: string;
  areaIds: string[];
  positionIds: string[];
  items: TemplateCompetencyItem[];
  createdAt: string;
}

export interface PerspectiveWeights {
  AUTOEVALUACION: number;
  JEFE: number;
  PAR: number;
  SUBORDINADO: number;
}

export interface EvaluationCycle {
  id: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  status: CycleStatus;
  areaIds: string[];
  templateId: string;
  activePerspectives: EvaluationPerspective[];
  perspectiveWeights: PerspectiveWeights;
  peerAssignments: Record<string, string[]>; // evaluateeId -> peerEvaluatorIds[]
  createdAt: string;
}

export interface CompetencyScore {
  competencyId: string;
  score: number; // 1 to 5
  comment: string;
}

export interface Evaluation360 {
  id: string;
  cycleId: string;
  evaluateeId: string;
  evaluatorId: string;
  perspective: EvaluationPerspective;
  status: EvaluationStatus;
  scores: CompetencyScore[];
  generalComment: string;
  submittedAt?: string;
  updatedAt: string;
  reopenedBy?: string;
  reopenedAt?: string;
}

export interface Finding {
  id: string;
  collaboratorId: string;
  cycleId: string;
  competencyId: string;
  title: string;
  description: string;
  type: FindingType;
  severity: FindingSeverity;
  createdById: string;
  createdAt: string;
}

export interface ActionTask {
  id: string;
  description: string;
  responsibleId: string;
  dueDate: string; // YYYY-MM-DD
  status: ActionTaskStatus;
  completedAt?: string;
}

export interface SuggestedResource {
  id: string;
  title: string;
  type: ResourceType;
  url?: string;
}

export interface FollowUpComment {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface ActionPlan {
  id: string;
  findingId: string;
  collaboratorId: string;
  createdById: string;
  objective: string;
  dueDate: string;
  status: ActionPlanStatus;
  tasks: ActionTask[];
  resources: SuggestedResource[];
  comments: FollowUpComment[];
  effectivenessRating?: number; // 1-5 on closure
  closureSummary?: string;
  closedAt?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'EVALUACION' | 'PLAN_ACCION' | 'SISTEMA';
  linkTo: string;
  read: boolean;
  createdAt: string;
}

export interface Collaborator360Summary {
  collaboratorId: string;
  cycleId: string;
  finalScore: number | null;
  tier: PerformanceTier;
  byPerspective: Record<EvaluationPerspective, number | null>;
  byCompetency: {
    competencyId: string;
    competencyName: string;
    weight: number;
    auto: number | null;
    jefe: number | null;
    par: number | null;
    subordinado: number | null;
    weighted: number | null;
    maxGap: number;
  }[];
  largeGapsCount: number;
  completedCount: number;
  totalAssignedCount: number;
}
