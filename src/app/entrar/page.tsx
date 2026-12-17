'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Logo } from '@/components/ui/Logo';

type Mode = 'signin' | 'signup';

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed')) {
    return 'Tu correo aún no está confirmado. Revisa tu bandeja de entrada o pide que activen tu cuenta.';
  }
  if (m.includes('already registered') || m.includes('already exists')) {
    return 'Ya existe una cuenta con ese correo. Inicia sesión.';
  }
  if (m.includes('password should be') || m.includes('password is too short')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (m.includes('unable to validate email') || m.includes('invalid email')) {
    return 'Escribe un correo electrónico válido.';
  }
  if (m.includes('rate limit') || m.includes('too many')) {
    return 'Demasiados intentos. Espera un momento y vuelve a probar.';
  }
  if (m.includes('failed to fetch') || m.includes('network')) {
    return 'No se pudo conectar con el servicio de autenticación. Revisa tu conexión.';
  }
  return message || 'No se pudo completar la operación.';
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    try {
      createClient()
        .auth.getUser()
        .then(({ data }) => {
          if (active && data.user) router.replace('/');
        })
        .catch(() => undefined);
    } catch {
      // sin variables de entorno: el formulario mostrará el error al enviar
    }
    return () => {
      active = false;
    };
  }, [router]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Escribe un correo electrónico válido.');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (err) throw new Error(translateAuthError(err.message));
        router.replace('/');
        router.refresh();
        return;
      }

      const { data, error: err } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { emailRedirectTo: `${window.location.origin}/` },
      });
      if (err) throw new Error(translateAuthError(err.message));
      if (data.session) {
        router.replace('/');
        router.refresh();
        return;
      }
      setNotice(
        `Te enviamos un correo de confirmación a ${cleanEmail}. Ábrelo y luego inicia sesión aquí. Si no llega en unos minutos, revisa la carpeta de spam.`,
      );
      setMode('signin');
      setPassword('');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'No se pudo completar la operación.';
      setError(raw.startsWith('No se pudo') || raw.includes(' ') ? raw : translateAuthError(raw));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh bg-ground">
      <section className="hidden flex-1 flex-col justify-between p-10 lg:flex" aria-hidden="true">
        <Logo size={26} />
        <div className="max-w-md">
          <p className="eyebrow">Formulación de proyectos con IA</p>
          <p className="mt-2 text-[28px] font-semibold leading-[1.2] tracking-[-0.02em]">
            De dos párrafos a un expediente completo de Marco Lógico.
          </p>
          <ol className="mt-7 flex flex-col gap-2 text-[13.5px] text-muted">
            <li className="flex gap-3">
              <span className="code">01</span> Describe el problema y lo que ya se ha intentado.
            </li>
            <li className="flex gap-3">
              <span className="code">02</span> Elige entre cuatro alternativas distintas y novedosas.
            </li>
            <li className="flex gap-3">
              <span className="code">03</span> La IA construye involucrados, árboles, matriz, actividades, cronograma y presupuesto.
            </li>
            <li className="flex gap-3">
              <span className="code">04</span> Edita cada cifra, revisa la coherencia y exporta el informe.
            </li>
          </ol>
        </div>
        <p className="text-[12px] text-muted">Progresio · Diseño de proyectos de inversión</p>
      </section>

      <section className="flex w-full flex-1 items-stretch justify-center lg:p-2 lg:pl-0">
        <div className="flex h-full w-full flex-col justify-center overflow-y-auto border-border bg-surface p-6 sm:p-10 lg:max-w-[520px] lg:rounded-2xl lg:border">
          <div className="mb-8 lg:hidden">
            <Logo size={24} />
          </div>

          <h1 className="page-title">{mode === 'signin' ? 'Entra a tu cuenta' : 'Crea tu cuenta'}</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
            {mode === 'signin'
              ? 'Inicia sesión para continuar con tus proyectos.'
              : 'Regístrate con tu correo. Tus proyectos quedan guardados en tu cuenta.'}
          </p>

          <div className="mt-6 inline-flex w-fit rounded-md border border-border bg-raised p-0.5" role="tablist" aria-label="Acceso">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={
                mode === 'signin'
                  ? 'h-7 rounded-[4px] border border-border bg-surface px-3 text-[13px] font-medium'
                  : 'h-7 rounded-[4px] border border-transparent px-3 text-[13px] text-muted hover:text-text'
              }
              onClick={() => switchMode('signin')}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={
                mode === 'signup'
                  ? 'h-7 rounded-[4px] border border-border bg-surface px-3 text-[13px] font-medium'
                  : 'h-7 rounded-[4px] border border-transparent px-3 text-[13px] text-muted hover:text-text'
              }
              onClick={() => switchMode('signup')}
            >
              Crear cuenta
            </button>
          </div>

          {notice ? (
            <div className="alert alert-info mt-5" role="status">
              {notice}
            </div>
          ) : null}
          {error ? (
            <div className="alert alert-error mt-5" role="alert">
              {error}
            </div>
          ) : null}

          <form className="mt-5 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <Field label="Correo electrónico" htmlFor="email">
              <input
                id="email"
                name="email"
                type="email"
                className="input"
                autoComplete="email"
                inputMode="email"
                placeholder="nombre@entidad.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Field
              label="Contraseña"
              htmlFor="password"
              hint={mode === 'signup' ? 'Mínimo 6 caracteres.' : undefined}
            >
              <input
                id="password"
                name="password"
                type="password"
                className="input"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" variant="primary" size="lg" loading={loading} className="mt-1 w-full">
              {mode === 'signin' ? 'Entrar' : 'Crear cuenta'}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
