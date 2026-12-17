'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Plus, Trash2, Upload } from 'lucide-react';
import { deleteProject, insertProject, listProjects, type ProjectListItem } from '@/lib/data/projects';
import { createDemoProject } from '@/lib/demo';
import { parseProjectBackup } from '@/lib/export/json';
import { formatMoney, formatNumber, relativeTime } from '@/lib/format';
import { useRequireAuth } from '@/lib/auth/useRequireAuth';
import { createClient } from '@/lib/supabase/client';
import type { ProjectStage } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Logo } from '@/components/ui/Logo';
import { Pill } from '@/components/ui/Pill';
import { Spinner } from '@/components/ui/Spinner';

type Tone = 'neutral' | 'accent' | 'positive' | 'negative' | 'warning';

function stageInfo(stage: ProjectStage): { label: string; tone: Tone } {
  switch (stage) {
    case 'brief':
      return { label: 'Brief', tone: 'neutral' };
    case 'alternatives':
      return { label: 'Elegir alternativa', tone: 'warning' };
    case 'building':
      return { label: 'En construcción', tone: 'accent' };
    case 'ready':
      return { label: 'Completo', tone: 'positive' };
  }
}

export default function HomePage() {
  const router = useRouter();
  const { user, checking } = useRequireAuth();
  const [projects, setProjects] = useState<ProjectListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [toDelete, setToDelete] = useState<ProjectListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const list = await listProjects();
      setProjects(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus proyectos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (checking || !user) return;
    setLoading(true);
    void refresh();
  }, [checking, user, refresh]);

  const handleDemo = async () => {
    if (!user || demoLoading) return;
    setDemoLoading(true);
    setError(null);
    try {
      const demo = createDemoProject();
      await insertProject(demo, user.id);
      router.push(`/proyecto/${demo.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? `No se pudo cargar el proyecto de ejemplo: ${err.message}`
          : 'No se pudo cargar el proyecto de ejemplo.',
      );
      setDemoLoading(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user || importing) return;
    setImporting(true);
    setError(null);
    try {
      if (file.size > 8 * 1024 * 1024) {
        throw new Error('El archivo supera 8 MB: no parece un respaldo de Progresio.');
      }
      const text = await file.text();
      const parsed = parseProjectBackup(text);
      if ('error' in parsed) throw new Error(parsed.error);
      await insertProject(parsed.project, user.id);
      router.push(`/proyecto/${parsed.project.id}`);
    } catch (err) {
      setError(err instanceof Error ? `No se pudo importar el respaldo: ${err.message}` : 'No se pudo importar el respaldo.');
      setImporting(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProject(toDelete.id);
      setProjects((prev) => prev.filter((p) => p.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar el proyecto.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await createClient().auth.signOut();
    } catch {
      // sesión local limpiada de todos modos
    }
    router.replace('/entrar');
  };

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ground text-[13px] text-muted">
        <span className="inline-flex items-center gap-2">
          <Spinner /> Verificando sesión…
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-ground">
      <header className="flex h-12 items-center justify-between gap-3 px-4 md:px-6">
        <Logo />
        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden max-w-[240px] truncate text-[12px] text-muted sm:inline" title={user?.email}>
            {user?.email}
          </span>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            <LogOut size={14} aria-hidden="true" />
            Salir
          </Button>
        </div>
      </header>

      <main className="mx-2 mb-2 min-h-[calc(100dvh-56px)] rounded-2xl border border-border bg-surface">
        <div className="page">
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <h1 className="page-title">Mis proyectos</h1>
              <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
                Cada proyecto es un expediente de Marco Lógico: alternativas, involucrados, árboles, matriz,
                actividades, cronograma y presupuesto. Todo queda guardado en tu cuenta.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void handleImportFile(e)}
              />
              <Button
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
                loading={importing}
                title="Restaurar un expediente exportado como JSON"
              >
                <Upload size={14} aria-hidden="true" />
                Importar respaldo
              </Button>
              <Button variant="secondary" onClick={handleDemo} loading={demoLoading}>
                Cargar ejemplo
              </Button>
              <Link href="/nuevo" className="btn btn-primary">
                <Plus size={15} aria-hidden="true" />
                Nuevo proyecto
              </Link>
            </div>
          </div>

          {error ? (
            <div className="alert alert-error mb-4 flex flex-wrap items-center justify-between gap-2" role="alert">
              <span>{error}</span>
              <Button variant="secondary" size="sm" onClick={() => void refresh()}>
                Reintentar
              </Button>
            </div>
          ) : null}

          {loading ? (
            <div className="flex items-center gap-2 py-10 text-[13px] text-muted">
              <Spinner /> Cargando proyectos…
            </div>
          ) : projects.length === 0 ? (
            <EmptyState
              title="Aún no tienes proyectos"
              description="Empieza con dos campos: el problema y lo que ya se ha hecho. La IA propone cuatro alternativas y construye el expediente contigo. Si quieres ver primero cómo queda, carga el proyecto de ejemplo."
              action={
                <>
                  <Link href="/nuevo" className="btn btn-primary">
                    <Plus size={15} aria-hidden="true" />
                    Crear mi primer proyecto
                  </Link>
                  <Button variant="secondary" onClick={handleDemo} loading={demoLoading}>
                    Ver proyecto de ejemplo
                  </Button>
                </>
              }
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {projects.map((p) => {
                const info = stageInfo(p.stage);
                return (
                  <li key={p.id} className="card">
                    <div className="card-body flex flex-col gap-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <Link
                            href={`/proyecto/${p.id}`}
                            className="text-[15px] font-medium leading-snug hover:underline"
                          >
                            {p.title}
                          </Link>
                          <p className="mt-1 text-[12.5px] text-muted">
                            {p.location ? `${p.location} · ` : ''}
                            Actualizado {relativeTime(new Date(p.updatedAt).getTime())}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Pill tone={info.tone}>{info.label}</Pill>
                          {p.activityCount > 0 ? (
                            <Pill>
                              {formatNumber(p.activityCount)} actividades · {p.totalMonths} meses
                            </Pill>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
                        <div className="min-w-0 text-[13px]">
                          {p.total > 0 ? (
                            <>
                              <span className="font-medium tabular">{formatMoney(p.total, p.currency)}</span>
                              <span className="text-muted"> · presupuesto total · {p.totalMonths} meses</span>
                            </>
                          ) : p.stage === 'building' && p.pendingStage ? (
                            <span className="text-muted">Construcción pendiente desde la etapa “{p.pendingStage}”.</span>
                          ) : p.stage === 'alternatives' ? (
                            <span className="text-muted">Alternativas listas para elegir.</span>
                          ) : (
                            <span className="text-muted">Sin presupuesto todavía.</span>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            iconOnly
                            aria-label={`Eliminar ${p.title}`}
                            title="Eliminar proyecto"
                            onClick={() => {
                              setDeleteError(null);
                              setToDelete(p);
                            }}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </Button>
                          <Link href={`/proyecto/${p.id}`} className="btn btn-secondary btn-sm">
                            Abrir
                          </Link>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar proyecto"
        description={
          <>
            <p>
              Se eliminará <span className="font-medium text-text">{toDelete?.title}</span> y todo su expediente.
              Esta acción no se puede deshacer.
            </p>
            {deleteError ? <p className="mt-2 text-[13px] text-negative">{deleteError}</p> : null}
          </>
        }
        confirmLabel="Eliminar"
        danger
        loading={deleting}
        onClose={() => {
          if (!deleting) setToDelete(null);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}
