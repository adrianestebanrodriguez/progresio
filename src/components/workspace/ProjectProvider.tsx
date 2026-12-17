'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetchProject, updateProject } from '@/lib/data/projects';
import { normalizeProject } from '@/lib/project';
import { useProjectStore } from '@/lib/store/projectStore';
import { useRequireAuth } from '@/lib/auth/useRequireAuth';
import type { Project } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { Spinner } from '@/components/ui/Spinner';

type LoadState = 'loading' | 'ready' | 'not-found' | 'error';

function FullScreenMessage({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ground px-4">
      <div className="w-full max-w-md">
        <div className="mb-4 flex justify-center">
          <Logo />
        </div>
        <div className="card card-body text-center">
          <p className="text-[15px] font-medium">{title}</p>
          {description ? <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p> : null}
          {children ? <div className="mt-4 flex justify-center gap-2">{children}</div> : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Carga el proyecto desde Supabase, lo mantiene en el store y lo autoguarda
 * con debounce. Si el usuario cierra o cambia de pestaña, vacía el guardado pendiente.
 */
export function ProjectProvider({ id, children }: { id: string; children: ReactNode }) {
  const router = useRouter();
  const { user, checking } = useRequireAuth();
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const rev = useProjectStore((s) => s.rev);
  const saveStatus = useProjectStore((s) => s.saveStatus);

  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{ snapshot: Project; rev: number } | null>(null);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const saveStatusRef = useRef(saveStatus);
  saveStatusRef.current = saveStatus;
  const projectId = useProjectStore((s) => s.project?.id ?? null);

  /* ------------------------------- Carga ------------------------------- */

  useEffect(() => {
    if (checking || !user) return;
    let cancelled = false;
    setLoadState('loading');
    setLoadError(null);
    useProjectStore.getState().load(null);

    fetchProject(id)
      .then((raw) => {
        if (cancelled) return;
        if (!raw) {
          setLoadState('not-found');
          return;
        }
        useProjectStore.getState().load(normalizeProject(raw, id));
        setLoadState('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'No se pudo cargar el proyecto.');
        setLoadState('error');
      });

    return () => {
      cancelled = true;
    };
  }, [id, checking, user, attempt]);

  /* ----------------------------- Autoguardado --------------------------- */

  const saveNow = useCallback((snapshot: Project, revAtCall: number) => {
    chainRef.current = chainRef.current.then(async () => {
      const store = useProjectStore.getState();
      if (!store.project || store.project.id !== snapshot.id) return;
      store.setSaveStatus('saving');
      try {
        const existed = await updateProject(snapshot);
        if (!existed) {
          store.setSaveStatus('error', 'El proyecto ya no existe en la nube.');
          return;
        }
        store.markSaved(Date.now());
        const currentRev = useProjectStore.getState().rev;
        store.setSaveStatus(currentRev === revAtCall ? 'saved' : 'pending');
      } catch (err) {
        store.setSaveStatus(
          'error',
          err instanceof Error ? err.message : 'No se pudo guardar en la nube.',
        );
      }
    });
  }, []);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    if (pending) {
      pendingRef.current = null;
      saveNow(pending.snapshot, pending.rev);
    }
  }, [saveNow]);

  useEffect(() => {
    if (loadState !== 'ready' || rev === 0 || !projectId) return;
    const snapshot = useProjectStore.getState().project;
    if (!snapshot) return;
    pendingRef.current = { snapshot, rev };
    useProjectStore.getState().setSaveStatus('pending');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const p = pendingRef.current;
      pendingRef.current = null;
      if (p) saveNow(p.snapshot, p.rev);
    }, 900);
  }, [rev, loadState, projectId, saveNow]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      flush();
    };
  }, [flush]);

  /* ------------------------------- Render ------------------------------- */

  if (checking || loadState === 'loading') {
    if (loadState === 'loading' && !checking) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-ground text-[13px] text-muted">
          <span className="inline-flex items-center gap-2">
            <Spinner /> Cargando proyecto…
          </span>
        </div>
      );
    }
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ground text-[13px] text-muted">
        <span className="inline-flex items-center gap-2">
          <Spinner /> Verificando sesión…
        </span>
      </div>
    );
  }

  if (loadState === 'not-found') {
    return (
      <FullScreenMessage
        title="No encontramos este proyecto"
        description="Puede que se haya eliminado o que pertenezca a otra cuenta."
      >
        <Link href="/" className="btn btn-primary">
          Volver a mis proyectos
        </Link>
      </FullScreenMessage>
    );
  }

  if (loadState === 'error') {
    return (
      <FullScreenMessage
        title="No se pudo cargar el proyecto"
        description={loadError ?? 'Revisa tu conexión e inténtalo de nuevo.'}
      >
        <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
          Reintentar
        </Button>
        <Button variant="primary" onClick={() => router.push('/')}>
          Mis proyectos
        </Button>
      </FullScreenMessage>
    );
  }

  return <>{children}</>;
}
