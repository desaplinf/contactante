import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ContactIdBadge } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { signedPhotoUrl } from '../../lib/photos';
import { loadActivities, loadMyInterests, type Activity } from '../../lib/profile';
import { blockUser, reportUser, sendRequest } from '../../lib/requests';
import { supabase } from '../../lib/supabase';

type PublicProfile = {
  id: string;
  contact_code: string;
  id_color: string;
  display_name: string | null;
  age: number | null;
  bio: string | null;
  photo_public_path: string | null;
  interests: number[] | null;
};

const REPORT_REASONS = ['Perfil falso', 'Acoso o insultos', 'Contenido inapropiado', 'Pide dinero o es comercial', 'Parece menor de edad'];

export default function ContactanteScreen() {
  const { id, activity } = useLocalSearchParams<{ id: string; activity?: string }>();
  const { session } = useAuth();
  const me = session!.user.id;

  const [p, setP] = useState<PublicProfile | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [mine, setMine] = useState<number[]>([]);
  const [sent, setSent] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('public_profiles').select('*').eq('id', id).maybeSingle();
      if (!data) {
        Alert.alert('Perfil no disponible');
        router.back();
        return;
      }
      setP(data as PublicProfile);
      setPhoto(await signedPhotoUrl((data as PublicProfile).photo_public_path));
      setActivities(await loadActivities());
      setMine(await loadMyInterests(me));
      const { data: reqs } = await supabase
        .from('contact_requests')
        .select('activity_id, status, from_id')
        .or(`and(from_id.eq.${me},to_id.eq.${id}),and(from_id.eq.${id},to_id.eq.${me})`);
      const map: Record<number, string> = {};
      (reqs ?? []).forEach((r: any) => (map[r.activity_id] = r.from_id === me ? r.status : `recibida-${r.status}`));
      setSent(map);
    })();
  }, [id, me]);

  if (!p) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  // Gustos comunes: la actividad de la búsqueda actual + los gustos que compartimos
  const searchActivity = activity ? Number(activity) : null;
  const theirs = p.interests ?? [];
  const common = Array.from(
    new Set([...(searchActivity ? [searchActivity] : []), ...theirs.filter((a) => mine.includes(a))]),
  );
  const label = (aid: number) => {
    const a = activities.find((x) => x.id === aid);
    return a ? `${a.emoji ?? ''} ${a.label}`.trim() : '';
  };

  async function send(aid: number) {
    setBusy(aid);
    try {
      await sendRequest(me, p!.id, aid);
      setSent((s) => ({ ...s, [aid]: 'pendiente' }));
      Alert.alert('Solicitud enviada', `Le avisaremos. Si acepta, podréis chatear.`);
    } catch (e: any) {
      Alert.alert('No se pudo enviar', e.message);
    } finally {
      setBusy(null);
    }
  }

  function block() {
    Alert.alert('Bloquear', 'No os volveréis a ver ni podréis escribiros.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Bloquear',
        style: 'destructive',
        onPress: async () => {
          await blockUser(me, p!.id);
          router.back();
        },
      },
    ]);
  }

  function report() {
    Alert.alert('Denunciar', '¿Qué ocurre?', [
      ...REPORT_REASONS.map((reason) => ({
        text: reason,
        onPress: async () => {
          try {
            await reportUser(me, p!.id, reason);
            Alert.alert('Gracias', 'Lo revisaremos. ¿Quieres bloquear también a esta persona?', [
              { text: 'No', style: 'cancel' },
              { text: 'Bloquear', style: 'destructive', onPress: () => blockUser(me, p!.id).then(() => router.back()) },
            ]);
          } catch (e: any) {
            Alert.alert('Error', e.message);
          }
        },
      })),
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }

  const statusText = (s: string) =>
    s === 'pendiente'
      ? 'Enviada, esperando respuesta'
      : s === 'aceptada'
        ? 'Aceptada: ya podéis chatear'
        : s === 'rechazada'
          ? 'No ha aceptado'
          : 'Te ha enviado una solicitud: mira Solicitudes';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: p.contact_code }} />
      <View style={styles.photoBox}>
        {photo ? <Image source={{ uri: photo }} style={styles.photo} /> : <Text style={styles.hidden}>Foto oculta</Text>}
      </View>
      <View style={{ padding: 16 }}>
        <ContactIdBadge code={p.contact_code} color={p.id_color} />
        <Text style={styles.name}>
          {p.display_name ?? 'Nombre oculto'}
          {p.age != null ? `, ${p.age}` : ''}
        </Text>
        {p.bio ? <Text style={styles.bio}>{p.bio}</Text> : null}
        {theirs.length > 0 && <Text style={styles.interests}>{theirs.map(label).join(' · ')}</Text>}

        <Text style={styles.h}>Proponer un plan en común</Text>
        {common.length === 0 && <Text style={styles.small}>No tenéis gustos en común marcados.</Text>}
        {common.map((aid) =>
          sent[aid] ? (
            <View key={aid} style={styles.sentBox}>
              <Text style={styles.sentTitle}>{label(aid)}</Text>
              <Text style={styles.small}>{statusText(sent[aid])}</Text>
            </View>
          ) : (
            <Pressable key={aid} style={styles.button} onPress={() => send(aid)} disabled={busy !== null}>
              {busy === aid ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label(aid)}</Text>}
            </Pressable>
          ),
        )}

        <View style={styles.safety}>
          <Pressable onPress={block}>
            <Text style={styles.danger}>Bloquear</Text>
          </Pressable>
          <Pressable onPress={report}>
            <Text style={styles.danger}>Denunciar</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { backgroundColor: '#fff', paddingBottom: 40 },
  photoBox: { width: '100%', aspectRatio: 1, backgroundColor: '#eee', alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  hidden: { color: '#999', fontSize: 16 },
  name: { fontSize: 24, fontWeight: '800', marginTop: 12 },
  bio: { fontSize: 15, color: '#444', marginTop: 6 },
  interests: { fontSize: 14, color: '#555', marginTop: 10 },
  h: { fontSize: 16, fontWeight: '800', marginTop: 24, marginBottom: 4 },
  small: { color: '#666', fontSize: 13, marginTop: 4 },
  button: { backgroundColor: '#111', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 10 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  sentBox: { borderWidth: 1, borderColor: '#eee', borderRadius: 10, padding: 12, marginTop: 10 },
  sentTitle: { fontWeight: '700', fontSize: 15 },
  safety: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 36 },
  danger: { color: '#c62828', fontWeight: '700', fontSize: 15 },
});
