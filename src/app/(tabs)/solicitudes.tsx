import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Avatar from '../../components/Avatar';
import { ContactIdBadge } from '../../components/ui';
import { loadActivities, type Activity } from '../../lib/profile';
import { answerRequest, loadMyRequests, subscribeToMyActivity, type RequestRow } from '../../lib/requests';

export default function Solicitudes() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);

  const reload = useCallback(() => {
    loadMyRequests().then(setRows).catch(() => {});
  }, []);

  useEffect(() => {
    loadActivities().then(setActivities).catch(() => {});
    return subscribeToMyActivity(reload);
  }, [reload]);
  useFocusEffect(reload);

  const label = (aid: number) => {
    const a = activities.find((x) => x.id === aid);
    return a ? `${a.emoji ?? ''} ${a.label}`.trim() : '';
  };

  async function answer(r: RequestRow, accept: boolean) {
    try {
      await answerRequest(r.id, accept);
      reload();
      if (accept) router.push(`/chat/${r.id}`);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  }

  const received = rows.filter((r) => r.direction === 'recibida' && r.status === 'pendiente');
  const sent = rows.filter((r) => r.direction === 'enviada' && r.status !== 'aceptada');

  return (
    <SectionList
      contentContainerStyle={styles.container}
      sections={[
        { title: 'Recibidas', data: received },
        { title: 'Enviadas', data: sent },
      ]}
      keyExtractor={(r) => String(r.id)}
      renderSectionHeader={({ section }) => (
        <Text style={styles.h}>
          {section.title} ({section.data.length})
        </Text>
      )}
      renderSectionFooter={({ section }) =>
        section.data.length === 0 ? <Text style={styles.empty}>Nada por aquí.</Text> : null
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Pressable
            style={styles.rowMain}
            onPress={() => router.push({ pathname: '/contactante/[id]', params: { id: item.other_id, activity: String(item.activity_id) } })}
          >
            <Avatar path={item.other_photo} color={item.other_color} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <ContactIdBadge code={item.other_code} color={item.other_color} />
              <Text style={styles.name}>
                {item.other_name ?? 'Nombre oculto'} · {label(item.activity_id)}
              </Text>
              {item.direction === 'enviada' && (
                <Text style={styles.small}>{item.status === 'pendiente' ? 'Esperando respuesta' : 'No ha aceptado'}</Text>
              )}
            </View>
          </Pressable>
          {item.direction === 'recibida' && (
            <View style={styles.actions}>
              <Pressable style={[styles.btn, styles.yes]} onPress={() => answer(item, true)}>
                <Text style={styles.btnText}>Aceptar</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.no]} onPress={() => answer(item, false)}>
                <Text style={[styles.btnText, { color: '#333' }]}>Rechazar</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: '#fff', flexGrow: 1 },
  h: { fontSize: 16, fontWeight: '800', marginTop: 12, marginBottom: 6, backgroundColor: '#fff' },
  empty: { color: '#888', marginBottom: 8 },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  rowMain: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '700', marginTop: 6 },
  small: { color: '#666', fontSize: 13, marginTop: 2 },
  actions: { flexDirection: 'row', marginTop: 10 },
  btn: { flex: 1, borderRadius: 10, padding: 12, alignItems: 'center', marginRight: 8 },
  yes: { backgroundColor: '#111' },
  no: { backgroundColor: '#eee' },
  btnText: { color: '#fff', fontWeight: '700' },
});
