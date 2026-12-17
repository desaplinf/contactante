import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const SUPABASE_URL = supabaseUrl;

export const isSupabaseConfigured = supabaseUrl.length > 0 && supabaseAnonKey.length > 0;

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

/** Comprueba que el servidor de Supabase responde. Devuelve null si va bien o el motivo del fallo. */
export async function checkSupabase(timeoutMs = 8000): Promise<string | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: supabaseAnonKey },
      signal: ctrl.signal,
    });
    if (!res.ok) return `El servidor respondió ${res.status}. Revisa la URL y la clave anon del .env.`;
    return null;
  } catch (e: any) {
    return e?.name === 'AbortError'
      ? 'No responde en 8 segundos. Revisa la URL del .env y tu conexión.'
      : `No se puede conectar: ${e?.message ?? e}`;
  } finally {
    clearTimeout(t);
  }
}
