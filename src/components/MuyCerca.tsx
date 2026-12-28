import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  bluetoothActivado,
  empezar,
  pedirPermisosBluetooth,
  proximidadDisponible,
} from '../../modules/proximidad';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import { ContactIdBadge } from './ui';

type Cercano = {
  profile_id: string;
  token: string;
  contact_code: string;
  id_color: string;
  display_name: string | null;
  age: number | null;
  photo_public_path: string | null;
  common_activities: number[];
};

const RENOVAR_CODIGO_MS = 5 * 60_000;
const CONSULTAR_MS = 15_000;
const OLVIDAR_MS = 2 * 60_000;

/**
 * "Muy cerca": detecta por Bluetooth a contactantes a pocos metros (bares, conciertos,
 * eventos) que tienen activa una búsqueda en común contigo. Solo con la app abierta.
 * Solo aparece en el APK propio de Android; en Expo Go y iOS no se muestra.
 */
export default function MuyCerca({ label }: { label: (activityId: number) => string }) {
  const [on, setOn] = useState(false);
  const [cercanos, setCercanos] = useState<Cercano[]>([]);
  const vistos = useRef(new Map<string, { rssi: number; at: number }>());
  const disponible = proximidadDisponible();

  useEffect(() => {
    if (!on) return;
    let parar: (() => void) | null = null;
    let vivo = true;

    const arrancar = async () => {
      const { data: token, error } = await supabase.rpc('new_proximity_token');
      if (error || !token) throw error ?? new Error('Sin código');
      parar?.();
      parar = empezar(token as string, (t, rssi) => vistos.current.set(t, { rssi, at: Date.now() }));
    };

    const consultar = async () => {
      const ahora = Date.now();
      for (const [t, v] of vistos.current) if (ahora - v.at > OLVIDAR_MS) vistos.current.delete(t);
      const tokens = [...vistos.current.keys()];
      if (tokens.length === 0) {
        if (vivo) setCercanos([]);
        return;
      }
      const { data } = await supabase.rpc('resolve_proximity', { p_tokens: tokens });
      if (vivo) setCercanos((data as Cercano[]) ?? []);
    };

    arrancar().catch((e) => {
      Alert.alert('No se pudo activar el Bluetooth', e?.message ?? String(e));
      setOn(false);
    });
    const renovar = setInterval(() => arrancar().catch(() => {}), RENOVAR_CODIGO_MS);
    const poll = setInterval(consultar, CONSULTAR_MS);
    setTimeout(consultar, 4000);

    return () => {
      vivo = false;
      clearInterval(renovar);
      clearInterval(poll);
      parar?.();
      vistos.current.clear();
      supabase.rpc('clear_proximity_tokens').then(() => {});
    };
  }, [on]);

  if (!disponible) return null;

  async function toggle(v: boolean) {
    if (!v) return setOn(false);
    if (!(await pedirPermisosBluetooth())) {
      return Alert.alert('Permiso necesario', 'Sin permiso de Bluetooth no podemos detectar quién está cerca.');
    }
    if (!bluetoothActivado()) return Alert.alert('Activa el Bluetooth', 'Enciéndelo en los ajustes del móvil y vuelve a intentarlo.');
    setOn(true);
  }

  // El nivel de señal (RSSI) da una idea aproximada de la distancia
  const distancia = (rssi?: number) =>
    rssi == null ? 'cerca' : rssi > -60 ? 'a pocos metros' : rssi > -75 ? 'muy cerca' : 'cerca';

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>📶 Muy cerca (Bluetooth)</Text>
          <Text style={styles.small}>
            Para sitios concurridos. Detecta a quien está a unos metros con un plan en común. No se comparte tu ubicación.
          </Text>
        </View>
        <Switch value={on} onValueChange={toggle} />
      </View>

      {on &&
        (cercanos.length === 0 ? (
          <Text style={styles.small}>Buscando… Necesitas una búsqueda activa y que la otra persona también tenga esto encendido.</Text>
        ) : (
          cercanos.map((c) => (
            <Pressable
              key={c.profile_id}
              style={styles.person}
              onPress={() =>
                router.push({
                  pathname: '/contactante/[id]',
                  params: { id: c.profile_id, activity: String(c.common_activities[0] ?? '') },
                })
              }
            >
              <Avatar path={c.photo_public_path} color={c.id_color} size={48} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <ContactIdBadge code={c.contact_code} color={c.id_color} />
                <Text style={styles.name}>
                  {c.display_name ?? 'Nombre oculto'}
                  {c.age != null ? `, ${c.age}` : ''}
                </Text>
                <Text style={styles.small}>
                  {distancia(vistos.current.get(c.token)?.rssi)} · {c.common_activities.map(label).join(', ')}
                </Text>
              </View>
            </Pressable>
          ))
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 20, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#e3e3e3', backgroundColor: '#fafcff' },
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '800' },
  small: { color: '#666', fontSize: 13, marginTop: 4 },
  person: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#eee', marginTop: 8 },
  name: { fontSize: 15, fontWeight: '700', marginTop: 4 },
});
