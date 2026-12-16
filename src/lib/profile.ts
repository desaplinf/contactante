import type { Interest, Sex } from './idColor';
import type { PhotoMode } from './photos';
import { supabase } from './supabase';

export type Profile = {
  id: string;
  contact_code: string;
  display_name: string;
  birth_date: string; // AAAA-MM-DD
  sex: Sex;
  interest: Interest;
  bio: string | null;
  photo_path: string | null;
  photo_mode: PhotoMode;
  show_name: boolean;
  show_age: boolean;
  show_bio: boolean;
  show_interests: boolean;
  show_orientation: boolean;
  id_color: string;
  sensitive_consent_at: string | null;
  updated_at: string;
};

export type Activity = { id: number; slug: string; label: string; emoji: string | null; adult_only: boolean };

export async function loadMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function loadActivities(): Promise<Activity[]> {
  const { data, error } = await supabase.from('activities').select('*').order('sort_order');
  if (error) throw error;
  return data as Activity[];
}

export async function loadMyInterests(userId: string): Promise<number[]> {
  const { data, error } = await supabase.from('user_interests').select('activity_id').eq('profile_id', userId);
  if (error) throw error;
  return (data ?? []).map((r) => r.activity_id as number);
}

export async function saveMyInterests(userId: string, activityIds: number[]) {
  const del = await supabase.from('user_interests').delete().eq('profile_id', userId);
  if (del.error) throw del.error;
  if (activityIds.length === 0) return;
  const ins = await supabase
    .from('user_interests')
    .insert(activityIds.map((activity_id) => ({ profile_id: userId, activity_id })));
  if (ins.error) throw ins.error;
}

/** "31/12/1990" -> "1990-12-31", o null si no es válida */
export function parseBirthDate(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function formatBirthDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function ageFrom(iso: string, now = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}
