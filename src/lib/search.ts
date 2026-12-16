import * as Location from 'expo-location';
import { supabase } from './supabase';

export type MySearch = {
  id: number;
  activity_id: number;
  mode: 'ahora' | 'fecha';
  starts_at: string;
  expires_at: string;
  radius_m: number;
  active: boolean;
};

export type Nearby = {
  search_id: number;
  profile_id: string;
  contact_code: string;
  id_color: string;
  display_name: string | null;
  age: number | null;
  photo_public_path: string | null;
  distance_km_approx: number;
  approx_lat: number;
  approx_lng: number;
  starts_at: string;
};

export type Coords = { lat: number; lng: number };

export async function getMyLocation(): Promise<Coords> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error('Necesitamos tu ubicación para encontrar gente cerca.');
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export async function loadMyActiveSearches(userId: string): Promise<MySearch[]> {
  const { data, error } = await supabase
    .from('searches')
    .select('id, activity_id, mode, starts_at, expires_at, radius_m, active')
    .eq('profile_id', userId)
    .eq('active', true)
    .gt('expires_at', new Date().toISOString())
    .order('starts_at');
  if (error) throw error;
  return data as MySearch[];
}

export async function activateSearch(
  userId: string,
  activityId: number,
  mode: 'ahora' | 'fecha',
  startsAt: Date,
  radiusM: number,
  coords: Coords,
): Promise<void> {
  // Una sola búsqueda activa por actividad: se desactiva la anterior
  await supabase.from('searches').update({ active: false }).eq('profile_id', userId).eq('activity_id', activityId);
  const expires = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
  const { error } = await supabase.from('searches').insert({
    profile_id: userId,
    activity_id: activityId,
    mode,
    starts_at: startsAt.toISOString(),
    expires_at: expires.toISOString(),
    radius_m: radiusM,
    // El servidor la redondea a una celda de ~500 m antes de guardarla
    approx_location: `SRID=4326;POINT(${coords.lng} ${coords.lat})`,
  });
  if (error) throw error;
}

export async function deactivateSearch(searchId: number) {
  const { error } = await supabase.from('searches').update({ active: false }).eq('id', searchId);
  if (error) throw error;
}

export async function findNearby(s: MySearch, coords: Coords): Promise<Nearby[]> {
  const { data, error } = await supabase.rpc('nearby_contactantes', {
    p_activity_id: s.activity_id,
    p_lat: coords.lat,
    p_lng: coords.lng,
    p_radius_m: s.radius_m,
    p_at: s.starts_at,
  });
  if (error) throw error;
  return data as Nearby[];
}
