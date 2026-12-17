import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { checkSupabase, isSupabaseConfigured, supabase } from './supabase';
import { loadMyProfile, type Profile } from './profile';

type AuthState = {
  ready: boolean;
  error: string | null;
  session: Session | null;
  profile: Profile | null;
  reloadProfile: () => Promise<void>;
  retry: () => void;
};

const AuthContext = createContext<AuthState>({
  ready: false,
  error: null,
  session: null,
  profile: null,
  reloadProfile: async () => {},
  retry: () => {},
});

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${what}: sin respuesta en ${ms / 1000} s`)), ms)),
  ]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [profileReady, setProfileReady] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setError('Falta configurar Supabase: copia .env.example a .env, rellena la URL y la clave anon y reinicia con "npx expo start -c".');
      return;
    }
    let alive = true;
    setError(null);
    (async () => {
      const problem = await checkSupabase();
      if (problem) {
        console.log('[auth] Supabase no disponible:', problem);
        if (alive) setError(`No se puede conectar con Supabase. ${problem}`);
        return;
      }
      try {
        const { data, error: e } = await withTimeout(supabase.auth.getSession(), 8000, 'Leer la sesión');
        if (e) throw e;
        if (alive) setSession(data.session);
      } catch (e: any) {
        console.log('[auth] Error al leer la sesión:', e?.message);
        // Sesión guardada corrupta o caducada: se empieza sin sesión
        await supabase.auth.signOut().catch(() => {});
        if (alive) setSession(null);
      } finally {
        if (alive) setSessionReady(true);
      }
    })();
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [attempt]);

  const userId = session?.user.id;

  const reloadProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      return;
    }
    try {
      setProfile(await withTimeout(loadMyProfile(userId), 8000, 'Cargar el perfil'));
    } catch (e: any) {
      console.log('[auth] Error al cargar el perfil:', e?.message);
      const msg = String(e?.message ?? e);
      if (/relation .*profiles.* does not exist|Could not find the table/i.test(msg)) {
        setError('La base de datos está vacía: ejecuta en Supabase > SQL Editor los ficheros de supabase/migrations en orden.');
      } else {
        setError(`Error al cargar tu perfil: ${msg}`);
      }
      setProfile(null);
    }
  }, [userId]);

  useEffect(() => {
    setProfileReady(false);
    reloadProfile().finally(() => setProfileReady(true));
  }, [reloadProfile]);

  return (
    <AuthContext.Provider
      value={{
        ready: sessionReady && profileReady && !error,
        error,
        session,
        profile,
        reloadProfile,
        retry: () => setAttempt((a) => a + 1),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
