import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

/**
 * Acepta la URL como venga copiada del panel: quita espacios, comillas, barras finales
 * y sufijos como /rest/v1 o /auth/v1, y añade https:// si falta.
 */
export function normalizeSupabaseUrl(raw: string): string {
  let u = raw.trim().replace(/^['"]|['"]$/g, '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  u = u.replace(/\/+$/, '');
  u = u.replace(/\/(rest|auth|storage|realtime|functions)\/v1.*$/i, '');
  return u.replace(/\/+$/, '');
}

const supabaseUrl = normalizeSupabaseUrl(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
const supabaseAnonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim().replace(/^['"]|['"]$/g, '');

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
  const endpoint = `${supabaseUrl}/auth/v1/health`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, { headers: { apikey: supabaseAnonKey }, signal: ctrl.signal });
    if (res.ok) return null;
    const body = (await res.text().catch(() => '')).slice(0, 160);
    console.log('[supabase] Comprobación fallida', res.status, endpoint, body);
    const hint =
      res.status === 401 || res.status === 403
        ? 'La clave anon no es válida para este proyecto.'
        : res.status === 404
          ? 'La URL no es la del proyecto. Debe ser exactamente https://<id-del-proyecto>.supabase.co'
          : res.status === 540 || res.status === 503
            ? 'El proyecto está en pausa o arrancando: ábrelo en supabase.com y espera a que esté activo.'
            : '';
    return `Respuesta ${res.status} de ${endpoint}. ${hint}${body ? `\nDetalle: ${body}` : ''}`;
  } catch (e: any) {
    console.log('[supabase] Sin conexión', endpoint, e?.message);
    return e?.name === 'AbortError'
      ? `${endpoint} no responde en ${timeoutMs / 1000} s. Revisa la URL y tu conexión.`
      : `No se puede conectar con ${endpoint}: ${e?.message ?? e}`;
  } finally {
    clearTimeout(t);
  }
}
