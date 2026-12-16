import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Avatar from '../../components/Avatar';
import { loadActivities, type Activity } from '../../lib/profile';
import { loadMyRequests, subscribeToMyActivity, type RequestRow } from '../../lib/requests';

export default function Chats() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const reload = useCallback(() => {
    loadMyRequests()
      .then((r) => setRows(r.filter((x) => x.status === 'aceptada')))
      .catch(() => {});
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

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={rows}
      keyExtractor={(r) => String(r.id)}
      ListEmptyComponent={<Text style={styles.empty}>Cuando alguien acepte tu solicitud, o tú aceptes una, el chat aparecerá aquí.</Text>}
      renderItem={({ item }) => (
        <Pressable style={styles.row} onPress={() => router.push(`/chat/${item.id}`)}>
          <Avatar path={item.other_photo} color={item.other_color} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.name}>
              {item.other_name ?? item.other_code} · {label(item.activity_id)}
            </Text>
            <Text style={styles.last} numberOfLines={1}>
              {item.last_message ?? 'Di hola y concretad el plan'}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: '#fff', flexGrow: 1 },
  empty: { color: '#888', textAlign: 'center', marginTop: 40, paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  name: { fontSize: 16, fontWeight: '700' },
  last: { color: '#666', marginTop: 3 },
});
