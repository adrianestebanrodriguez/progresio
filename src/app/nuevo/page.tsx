'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { CURRENCIES } from '@/lib/constants';
import { insertProject } from '@/lib/data/projects';
import { newProject } from '@/lib/project';
import { useProjectStore } from '@/lib/store/projectStore';
import { useRequireAuth } from '@/lib/auth/useRequireAuth';
import type { Currency } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Logo } from '@/components/ui/Logo';
import { Spinner } from '@/components/ui/Spinner';

const MIN_SITUATION = 40;
const MIN_SOLUTIONS = 20;

function currentMonthValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function NewProjectPage() {
  const router = useRouter();
  const { user, checking } = useRequireAuth();

  const [situation, setSituation] = useState('');
  const [solutions, setSolutions] = useState('');
  const [currency, setCurrency] = useState<Currency>('COP');
  const [month, setMonth] = useState(currentMonthValue());
  const [title, setTitle] = useState('');
  const [errors, setErrors] = useState<{ situation?: string; solutions?: string; month?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const nextErrors: typeof errors = {};
    if (situation.trim().length < MIN_SITUATION) {
      nextErrors.situation = `Cuéntanos un poco más: mínimo ${MIN_SITUATION} caracteres (llevas ${situation.trim().length}).`;
    }
    if (solutions.trim().length < MIN_SOLUTIONS) {
      nextErrors.solutions = `Cuéntanos un poco más: mínimo ${MIN_SOLUTIONS} caracteres (llevas ${solutions.trim().length}).`;
    }
    if (!/^\d{4}-\d{2}$/.test(month)) {
      nextErrors.month = 'Elige el mes en que iniciaría el proyecto.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (!user) {
      setSubmitError('Tu sesión expiró. Vuelve a iniciar sesión.');
      return;
    }

    setSaving(true);
    try {
      const project = newProject({
        brief: { situation, currentSolutions: solutions },
        currency,
        startDate: `${month}-01`,
        title,
      });
      await insertProject(project, user.id);
      useProjectStore.getState().load(project);
      router.push(`/proyecto/${project.id}/alternativas?generar=1`);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `No se pudo guardar el proyecto: ${err.message}`
          : 'No se pudo guardar el proyecto. Inténtalo de nuevo.',
      );
      setSaving(false);
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-[13px] text-muted">
        <span className="inline-flex items-center gap-2">
          <Spinner /> Verificando sesión…
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-ground">
      <header className="flex h-12 items-center justify-between px-4 md:px-6">
        <Link href="/" aria-label="Progresio — Mis proyectos">
          <Logo />
        </Link>
        <Link href="/" className="btn btn-ghost btn-sm">
          <ArrowLeft size={14} aria-hidden="true" />
          Mis proyectos
        </Link>
      </header>

      <main className="mx-2 mb-2 min-h-[calc(100dvh-56px)] rounded-2xl border border-border bg-surface">
        <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-8 md:px-8 md:pt-10">
          <p className="eyebrow">Nuevo proyecto</p>
          <h1 className="page-title mt-1">Cuéntanos el problema en dos campos</h1>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
            Con esta información la IA propondrá cuatro alternativas de solución distintas y novedosas. Después
            construirás el expediente completo paso a paso.
          </p>

          {submitError ? (
            <div className="alert alert-error mt-5" role="alert">
              {submitError}
            </div>
          ) : null}

          <form className="mt-7 flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
            <div className="card">
              <div className="card-body flex flex-col gap-6">
                <div>
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <label htmlFor="situation" className="text-[14px] font-medium">
                      1 · Situación problemática, población objetivo y ubicación
                    </label>
                    <span className="text-[12px] text-muted tabular">{situation.trim().length}</span>
                  </div>
                  <textarea
                    id="situation"
                    className={`textarea min-h-[148px] text-[14px] ${errors.situation ? 'input-error' : ''}`}
                    placeholder="Ej.: En los corregimientos rurales de Turbo, Antioquia, los niños y niñas menores de cinco años presentan altos niveles de desnutrición crónica. Las familias campesinas tienen ingresos inestables y poca disponibilidad de alimentos frescos…"
                    value={situation}
                    onChange={(e) => {
                      setSituation(e.target.value);
                      if (errors.situation) setErrors((p) => ({ ...p, situation: undefined }));
                    }}
                    aria-invalid={Boolean(errors.situation)}
                    aria-describedby="situation-help"
                  />
                  {errors.situation ? (
                    <p className="mt-1.5 text-[12px] text-negative" role="alert">
                      {errors.situation}
                    </p>
                  ) : null}
                  <p id="situation-help" className="hint mt-1.5">
                    Describe qué está pasando, a quién afecta (población objetivo) y dónde ocurre. Sé concreto con
                    el territorio y los grupos de población.
                  </p>
                </div>

                <div className="border-t border-rule pt-6">
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <label htmlFor="solutions" className="text-[14px] font-medium">
                      2 · Soluciones actuales y resultados o cambios en la población
                    </label>
                    <span className="text-[12px] text-muted tabular">{solutions.trim().length}</span>
                  </div>
                  <textarea
                    id="solutions"
                    className={`textarea min-h-[132px] text-[14px] ${errors.solutions ? 'input-error' : ''}`}
                    placeholder="Ej.: La ESE municipal hace controles de crecimiento y el departamento entrega paquetes alimentarios dos veces al año. La cobertura de tamizaje en zona rural es baja y los casos se detectan tarde…"
                    value={solutions}
                    onChange={(e) => {
                      setSolutions(e.target.value);
                      if (errors.solutions) setErrors((p) => ({ ...p, solutions: undefined }));
                    }}
                    aria-invalid={Boolean(errors.solutions)}
                    aria-describedby="solutions-help"
                  />
                  {errors.solutions ? (
                    <p className="mt-1.5 text-[12px] text-negative" role="alert">
                      {errors.solutions}
                    </p>
                  ) : null}
                  <p id="solutions-help" className="hint mt-1.5">
                    Qué se ha hecho hasta ahora, quién lo hace y qué cambios (o no) ha tenido en la población. La IA
                    usará esto para diferenciar las alternativas.
                  </p>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <h2 className="section-title">Ajustes del proyecto</h2>
              </div>
              <div className="card-body grid gap-4 sm:grid-cols-2">
                <Field label="Moneda" htmlFor="currency" hint="Se usa en todo el presupuesto y los informes.">
                  <select
                    id="currency"
                    className="select"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as Currency)}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Inicio del cronograma"
                  htmlFor="month"
                  hint="Primer mes de ejecución. Las fechas se calculan desde aquí."
                  error={errors.month}
                >
                  <input
                    id="month"
                    type="month"
                    className={`input ${errors.month ? 'input-error' : ''}`}
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                </Field>
                <Field
                  label="Nombre del proyecto"
                  htmlFor="title"
                  optional
                  className="sm:col-span-2"
                  hint="Si lo dejas vacío, la IA propondrá el título a partir de la alternativa elegida."
                >
                  <input
                    id="title"
                    type="text"
                    className="input"
                    maxLength={140}
                    placeholder="Se completa automáticamente"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </Field>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-muted">
                El proyecto se guarda en tu cuenta. Luego podrás editarlo todo.
              </p>
              <Button type="submit" variant="primary" size="lg" loading={saving}>
                Crear proyecto y proponer alternativas
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
