'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AlertCircle, Check, Download, FileText, LogOut, Menu, X } from 'lucide-react';
import { useProjectStore } from '@/lib/store/projectStore';
import { useRequireAuth } from '@/lib/auth/useRequireAuth';
import { createClient } from '@/lib/supabase/client';
import {
  NAV_GROUPS,
  SECTION_LABEL,
  projectPath,
  sectionKeyFromSegment,
  sectionStatus,
  type NavItem,
  type SectionDot,
} from '@/lib/status';
import type { Project } from '@/lib/types';
import { Logo } from '@/components/ui/Logo';
import { Spinner } from '@/components/ui/Spinner';

function SidebarContent({
  project,
  pathname,
  userEmail,
  onNavigate,
  onSignOut,
}: {
  project: Project;
  pathname: string;
  userEmail: string;
  onNavigate?: () => void;
  onSignOut: () => void;
}) {
  const base = `/proyecto/${project.id}`;

  return (
    <>
      <div className="brand">
        <Link href="/" aria-label="Progresio — Mis proyectos" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>

      <div className="px-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-[12.5px] text-muted transition-colors hover:text-text"
          onClick={onNavigate}
        >
          ← Mis proyectos
        </Link>
        <p
          className="mt-2 line-clamp-2 text-[13px] font-medium leading-snug"
          title={project.meta.title}
        >
          {project.meta.title}
        </p>
        <p className="mt-0.5 truncate text-[12px] text-muted">
          {project.meta.currency}
          {project.meta.startDate ? ` · inicia ${project.meta.startDate.slice(5, 7)}/${project.meta.startDate.slice(0, 4)}` : ''}
        </p>
      </div>

      <nav aria-label="Cadena causal del proyecto" className="mt-2 flex-1">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="nav-group-label">{group.label}</p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const href = projectPath(project.id, item);
                const active = item.path
                  ? pathname === `${base}/${item.path}`
                  : pathname === base || pathname === `${base}/`;
                const dot: SectionDot = sectionStatus(project, item.key);
                return (
                  <li key={item.key}>
                    <Link
                      href={href}
                      className="nav-item"
                      data-active={active ? 'true' : undefined}
                      aria-current={active ? 'page' : undefined}
                      onClick={onNavigate}
                    >
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      <span
                        className="nav-dot"
                        data-state={dot === 'todo' ? undefined : dot}
                        title={dotLabel(dot)}
                        aria-label={dotLabel(dot)}
                        role="img"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-4 border-t border-border px-2 pt-3">
        <p className="truncate text-[12px] text-muted" title={userEmail || 'Sesión activa'}>
          {userEmail || 'Sesión activa'}
        </p>
        <button type="button" className="btn btn-ghost btn-sm mt-1.5 -ml-2" onClick={onSignOut}>
          <LogOut size={14} aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </>
  );
}

function dotLabel(dot: SectionDot): string {
  switch (dot) {
    case 'done':
      return 'Completa';
    case 'running':
      return 'Generando con IA';
    case 'error':
      return 'Error al generar';
    case 'partial':
      return 'Incompleta';
    default:
      return 'Pendiente';
  }
}

function SaveIndicator() {
  const status = useProjectStore((s) => s.saveStatus);
  const error = useProjectStore((s) => s.saveError);

  if (status === 'pending') {
    return <span className="hidden text-[12px] text-muted sm:inline">Cambios sin guardar</span>;
  }
  if (status === 'saving') {
    return (
      <span className="hidden items-center gap-1.5 text-[12px] text-muted sm:inline-flex">
        <Spinner /> Guardando…
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span
        className="hidden items-center gap-1 text-[12px] text-negative sm:inline-flex"
        title={error ?? 'No se pudo guardar'}
      >
        <AlertCircle size={13} aria-hidden="true" />
        Error al guardar
      </span>
    );
  }
  return (
    <span className="hidden items-center gap-1 text-[12px] text-muted sm:inline-flex">
      <Check size={13} aria-hidden="true" />
      Guardado
    </span>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const project = useProjectStore((s) => s.project);
  const { user } = useRequireAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  if (!project) return null;

  const base = `/proyecto/${project.id}`;
  const segment = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1).split('/')[0] : '';
  const sectionKey = sectionKeyFromSegment(segment);
  const hasData = project.activities.length > 0;

  const handleSignOut = async () => {
    try {
      await createClient().auth.signOut();
    } catch {
      // si falla la red, de todas formas se limpia la sesión local
    }
    useProjectStore.getState().load(null);
    router.replace('/entrar');
  };

  const userEmail = user?.email ?? '';

  return (
    <div className="app-shell">
      <aside className="app-sidebar" aria-label="Navegación del proyecto">
        <SidebarContent
          project={project}
          pathname={pathname}
          userEmail={userEmail}
          onSignOut={handleSignOut}
        />
      </aside>

      <div className="app-column">
        <header className="app-topbar">
          <button
            type="button"
            className="btn btn-ghost btn-icon only-mobile shrink-0"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir navegación"
            aria-expanded={drawerOpen}
          >
            <Menu size={18} aria-hidden="true" />
          </button>

          <div className="flex min-w-0 flex-1 items-baseline gap-2">
            <span className="hidden truncate text-[13px] text-muted md:inline" title={project.meta.title}>
              {project.meta.title}
            </span>
            <span className="hidden text-muted md:inline" aria-hidden="true">
              /
            </span>
            <span className="truncate text-[13px] font-medium">{SECTION_LABEL[sectionKey]}</span>
          </div>

          <SaveIndicator />

          {hasData ? (
            <a
              href={`/api/proyectos/${project.id}/excel`}
              className="btn btn-secondary btn-sm shrink-0"
              title="Descargar el expediente en Excel"
            >
              <Download size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Excel</span>
              <span className="sr-only sm:hidden">Descargar Excel</span>
            </a>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm shrink-0"
              disabled
              title="Disponible cuando el proyecto tenga actividades y presupuesto"
            >
              <Download size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Excel</span>
              <span className="sr-only sm:hidden">Descargar Excel</span>
            </button>
          )}

          <Link href={`${base}/informe`} className="btn btn-primary btn-sm shrink-0">
            <FileText size={14} aria-hidden="true" />
            Informe
          </Link>
        </header>

        <main className="app-sheet" id="sheet">
          {children}
        </main>
      </div>

      {drawerOpen ? (
        <div
          className="drawer-overlay lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navegación del proyecto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="drawer-panel">
            <div className="flex items-center justify-end">
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar navegación"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <SidebarContent
              project={project}
              pathname={pathname}
              userEmail={userEmail}
              onNavigate={() => setDrawerOpen(false)}
              onSignOut={handleSignOut}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
