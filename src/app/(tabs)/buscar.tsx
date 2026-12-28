import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Avatar from '../../components/Avatar';
import MuyCerca from '../../components/MuyCerca';
import OsmMap from '../../components/OsmMap';
import { Chip, ContactIdBadge } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { ID_COLOR_HEX, type IdColor } from '../../lib/idColor';
import { loadActivities, type Activity } from '../../lib/profile';
import {
  activateSearch,
  deactivateSearch,
  findNearby,
  getMyLocation,
  loadMyActiveSearches,
  type Coords,
  type MySearch,
  type Nearby,
} from '../../lib/search';

const RADII = [1000, 3000, 10000, 25000];

function formatWhen(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function Buscar() {
  const { session, profile } = useAuth();
  const userId = session!.user.id;
  const myColor = ID_COLOR_HEX[(profile?.id_color ?? 'amarillo') as IdColor];

  const [activities, setActivities] = useState<Activity[]>([]);
  const [activityId, setActivityId] = useState<number | null>(null);
  const [mode, setMode] = useState<'ahora' | 'fecha'>('ahora');
  const [date, setDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    return d;
  });
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [radius, setRadius] = useState(3000);

  const [searches, setSearches] = useState<MySearch[]>([]);
  const [current, setCurrent] = useState<MySearch | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [results, setResults] = useState<Nearby[]>([]);
  const [view, setView] = useState<'mapa' | 'lista'>('lista');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadActivities().then(setActivities).catch((e) => Alert.alert('Error', e.message));
  }, []);

  const refreshSearches = useCallback(async () => {
    const list = await loadMyActiveSearches(userId);
    setSearches(list);
    setCurrent((c) => list.find((s) => s.id === c?.id) ?? list[0] ?? null);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      refreshSearches().catch(() => {});
    }, [refreshSearches]),
  );

  const refreshResults = useCallback(async () => {
    if (!current) {
      setResults([]);
      return;
    }
    try {
      const c = coords ?? (await getMyLocation());
      setCoords(c);
      setResults(await findNearby(current, c));
    } catch (e: any) {
      Alert.alert('No se pudo buscar', e.message);
    }
  }, [current, coords]);

  useEffect(() => {
    refreshResults();
    const t = setInterval(refreshResults, 60_000);
    return () => clearInterval(t);
  }, [refreshResults]);

  function pickDate() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        minimumDate: new Date(),
        onChange: (ev, d) => {
          if (ev.type !== 'set' || !d) return;
          DateTimePickerAndroid.open({
            value: d,
            mode: 'time',
            is24Hour: true,
            onChange: (ev2, t) => {
              if (ev2.type === 'set' && t) setDate(t);
            },
          });
        },
      });
    } else {
      setShowIosPicker((v) => !v);
    }
  }

  async function activate() {
    if (!activityId) return Alert.alert('Elige una actividad');
    if (mode === 'fecha' && date.getTime() < Date.now()) return Alert.alert('La fecha ya ha pasado');
    setBusy(true);
    try {
      const c = await getMyLocation();
      setCoords(c);
      await activateSearch(userId, activityId, mode, mode === 'ahora' ? new Date() : date, radius, c);
      const list = await loadMyActiveSearches(userId);
      setSearches(list);
      setCurrent(list.find((s) => s.activity_id === activityId) ?? list[0] ?? null);
    } catch (e: any) {
      Alert.alert('No se pudo activar', e.message);
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(s: MySearch) {
    await deactivateSearch(s.id);
    if (current?.id === s.id) setCurrent(null);
    await refreshSearches();
  }

  const act = (id: number) => activities.find((a) => a.id === id);
  const actLabel = (id: number) => {
    const a = act(id);
    return a ? `${a.emoji ?? ''} ${a.label}`.trim() : '';
  };

  const points = useMemo(
    () =>
      results.map((r) => ({
        id: r.profile_id,
        lat: r.approx_lat,
        lng: r.approx_lng,
        color: r.id_color,
        label: r.contact_code,
      })),
    [results],
  );

  const openProfile = (profileId: string) =>
    router.push({ pathname: '/contactante/[id]', params: { id: profileId, activity: String(current?.activity_id ?? '') } });

  const header = (
    <View>
      <Text style={styles.h}>¿Qué te apetece?</Text>
      <View style={styles.wrap}>
        {activities.map((a) => (
          <Chip
            key={a.id}
            label={`${a.emoji ?? ''} ${a.label}`.trim()}
            selected={activityId === a.id}
            onPress={() => setActivityId(a.id)}
            color={myColor}
          />
        ))}
      </View>

      <Text style={styles.h}>¿Cuándo?</Text>
      <View style={styles.wrap}>
        <Chip label="Ahora" selected={mode === 'ahora'} onPress={() => setMode('ahora')} />
        <Chip
          label={mode === 'fecha' ? formatWhen(date.toISOString()) : 'Elegir fecha'}
          selected={mode === 'fecha'}
          onPress={() => {
            setMode('fecha');
            pickDate();
          }}
        />
      </View>
      {Platform.OS === 'ios' && showIosPicker && mode === 'fecha' && (
        <DateTimePicker value={date} mode="datetime" minimumDate={new Date()} onChange={(_e, d) => d && setDate(d)} />
      )}

      <Text style={styles.h}>Distancia</Text>
      <View style={styles.wrap}>
        {RADII.map((r) => (
          <Chip key={r} label={`${r / 1000} km`} selected={radius === r} onPress={() => setRadius(r)} />
        ))}
      </View>

      <Pressable style={styles.button} onPress={activate} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Activar búsqueda</Text>}
      </Pressable>
      <Text style={styles.small}>Solo publicamos tu zona aproximada (unos 500 m), nunca tu ubicación exacta.</Text>

      {searches.length > 0 && (
        <>
          <Text style={styles.h}>Mis búsquedas activas</Text>
          {searches.map((s) => (
            <Pressable key={s.id} onPress={() => setCurrent(s)} style={[styles.searchRow, current?.id === s.id && styles.searchRowOn]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.searchTitle}>{actLabel(s.activity_id)}</Text>
                <Text style={styles.small}>
                  {s.mode === 'ahora' ? 'Ahora' : formatWhen(s.starts_at)} · {s.radius_m / 1000} km · hasta{' '}
                  {new Date(s.expires_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <Pressable onPress={() => deactivate(s)} hitSlop={8} style={styles.off}>
                <Text style={styles.offText}>Desactivar</Text>
              </Pressable>
            </Pressable>
          ))}
        </>
      )}

      {searches.length > 0 && <MuyCerca label={actLabel} />}

      {current && (
        <View style={styles.resultsHeader}>
          <Text style={styles.h}>
            {results.length} {results.length === 1 ? 'persona' : 'personas'} · {actLabel(current.activity_id)}
          </Text>
          <View style={styles.wrap}>
            <Chip label="Lista" selected={view === 'lista'} onPress={() => setView('lista')} />
            <Chip label="Mapa" selected={view === 'mapa'} onPress={() => setView('mapa')} />
            <Chip label="↻" selected={false} onPress={refreshResults} />
          </View>
        </View>
      )}
    </View>
  );

  if (current && view === 'mapa' && coords) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        {header}
        <View style={{ height: 420 }}>
          <OsmMap center={coords} points={points} radiusM={current.radius_m} onSelect={openProfile} />
        </View>
      </ScrollView>
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.container}
      ListHeaderComponent={header}
      data={current ? results : []}
      keyExtractor={(r) => String(r.search_id)}
      ListEmptyComponent={
        current ? <Text style={styles.empty}>Nadie cerca todavía. Te avisaremos si alguien te escribe.</Text> : undefined
      }
      renderItem={({ item }) => (
        <Pressable style={styles.person} onPress={() => openProfile(item.profile_id)}>
          <Avatar path={item.photo_public_path} color={item.id_color} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <ContactIdBadge code={item.contact_code} color={item.id_color} />
            <Text style={styles.personName}>
              {item.display_name ?? 'Nombre oculto'}
              {item.age != null ? `, ${item.age}` : ''}
            </Text>
            <Text style={styles.small}>
              {item.distance_km_approx <= 0.5 ? 'a menos de 1 km' : `a unos ${item.distance_km_approx} km`}
              {current?.mode === 'fecha' ? ` · ${formatWhen(item.starts_at)}` : ''}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40, backgroundColor: '#fff', flexGrow: 1 },
  h: { fontSize: 16, fontWeight: '800', marginTop: 16, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  button: { backgroundColor: '#111', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 12 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  small: { color: '#666', fontSize: 13, marginTop: 6 },
  searchRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#eee', marginBottom: 8 },
  searchRowOn: { borderColor: '#111', backgroundColor: '#fafafa' },
  searchTitle: { fontWeight: '700', fontSize: 15 },
  off: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#fdecea' },
  offText: { color: '#c62828', fontWeight: '700' },
  resultsHeader: { marginTop: 8 },
  empty: { textAlign: 'center', color: '#888', marginTop: 24 },
  person: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  personName: { fontSize: 16, fontWeight: '700', marginTop: 6 },
});
