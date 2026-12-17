'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

/**
 * Verifica la sesión en el navegador. Si no hay usuario redirige a /entrar.
 * La seguridad real de los datos la garantiza RLS y la de la IA el servidor.
 */
export function useRequireAuth(): { user: User | null; checking: boolean } {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    let supabase;
    try {
      supabase = createClient();
    } catch {
      router.replace('/entrar');
      return;
    }
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        if (!data.user) {
          router.replace('/entrar');
          return;
        }
        setUser(data.user);
        setChecking(false);
      })
      .catch(() => {
        if (active) router.replace('/entrar');
      });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        router.replace('/entrar');
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [router]);

  return { user, checking };
}
