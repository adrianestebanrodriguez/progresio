'use client';

import { computeBudget } from '../budget';
import { createClient } from '../supabase/client';
import type { Project } from '../types';

export interface ProjectRow {
  id: string;
  user_id?: string;
  title: string;
  data: Project;
  created_at: string;
  updated_at: string;
}

export interface ProjectListItem {
  id: string;
  title: string;
  stage: Project['stage'];
  updatedAt: string;
  createdAt: string;
  currency: Project['meta']['currency'];
  location: string;
  build: Project['build'];
  hasAlternative: boolean;
  activityCount: number;
  total: number;
  totalMonths: number;
  pendingStage: Project['build']['currentStage'];
}

function rowToMeta(row: ProjectRow): ProjectListItem {
  const data = row.data ?? ({} as Project);
  const activities = Array.isArray(data.activities) ? data.activities : [];
  const components = data.logframe?.components ?? [];
  const budget = computeBudget({
    activities,
    components,
    contingencyPct:
      typeof data.budgetSettings?.contingencyPct === 'number' ? data.budgetSettings.contingencyPct : 5,
    startDate: data.meta?.startDate || '2027-01-01',
  });
  return {
    id: row.id,
    title: row.title || data.meta?.title || 'Proyecto sin título',
    stage: data.stage ?? 'brief',
    updatedAt: row.updated_at,
    createdAt: row.created_at,
    currency: data.meta?.currency ?? 'COP',
    location: data.meta?.location ?? '',
    build: data.build,
    hasAlternative: Boolean(data.selectedAlternativeId),
    activityCount: activities.length,
    total: budget.total,
    totalMonths: budget.totalMonths,
    pendingStage: data.build?.currentStage ?? null,
  };
}

/** Lista los proyectos del usuario actual (RLS filtra por user_id). */
export async function listProjects(): Promise<ProjectListItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .select('id, title, data, created_at, updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as ProjectRow[]).map(rowToMeta);
}

export async function fetchProject(id: string): Promise<Project | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .select('id, title, data')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as ProjectRow;
  const doc = row.data as Project;
  return { ...doc, id: row.id };
}

export async function insertProject(project: Project, userId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('projects').insert({
    id: project.id,
    user_id: userId,
    title: project.meta.title || 'Proyecto sin título',
    data: project,
    created_at: project.createdAt,
    updated_at: project.updatedAt,
  });
  if (error) throw new Error(error.message);
}

/** Guarda el documento completo. Devuelve false si el proyecto ya no existe (p. ej. fue eliminado). */
export async function updateProject(project: Project): Promise<boolean> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .update({
      title: project.meta.title || 'Proyecto sin título',
      data: project,
      updated_at: new Date().toISOString(),
    })
    .eq('id', project.id)
    .select('id');
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export async function deleteProject(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
