import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ContactIdBadge } from '../components/ui';
import { signedPhotoUrl } from '../lib/photos';
import { loadActivities, type Activity } from '../lib/profile';
import { supabase } from '../lib/supabase';

type PublicProfile = {
  id: string;
  contact_code: string;
  id_color: string;
  display_name: string | null;
  age: number | null;
  bio: string | null;
  photo_mode: string;
  photo_public_path: string | null;
  interests: number[] | null;
};

/** Muestra tu tarjeta exactamente como la verán los demás (vista public_profiles). */
export default function HomeScreen({ userId, onEdit }: { userId: string; onEdit: () => void }) {
  const [card, setCard] = useState<PublicProfile | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);

  useEffect(() => {
    supabase
      .from('public_profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then(async ({ data }) => {
        setCard(data as PublicProfile);
        setPhotoUrl(await signedPhotoUrl((data as PublicProfile | null)?.photo_public_path ?? null));
      });
    loadActivities().then(setActivities).catch(() => {});
  }, [userId]);

  if (!card) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  const interestLabels = (card.interests ?? [])
    .map((id) => activities.find((a) => a.id === id))
    .filter(Boolean)
    .map((a) => `${a!.emoji ?? ''} ${a!.label}`.trim());

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Así te ven los demás</Text>
      <View style={styles.card}>
        <View style={styles.photoBox}>
          {photoUrl ? <Image source={{ uri: photoUrl }} style={styles.photo} /> : <Text style={styles.hidden}>Foto oculta</Text>}
        </View>
        <View style={{ padding: 16 }}>
          <ContactIdBadge code={card.contact_code} color={card.id_color} />
          <Text style={styles.name}>
            {card.display_name ?? 'Nombre oculto'}
            {card.age != null ? `, ${card.age}` : ''}
          </Text>
          {card.bio ? <Text style={styles.bio}>{card.bio}</Text> : null}
          {interestLabels.length > 0 && <Text style={styles.interests}>{interestLabels.join(' · ')}</Text>}
        </View>
      </View>

      <Text style={styles.next}>Próximamente: buscar gente cerca para una actividad, en mapa o en lista.</Text>

      <Pressable style={styles.button} onPress={onEdit}>
        <Text style={styles.buttonText}>Editar perfil</Text>
      </Pressable>
      <Pressable onPress={() => supabase.auth.signOut()}>
        <Text style={styles.link}>Salir</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, paddingTop: 56, backgroundColor: '#fff', flexGrow: 1 },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 16 },
  card: { borderRadius: 16, backgroundColor: '#fafafa', borderWidth: 1, borderColor: '#eee', overflow: 'hidden' },
  photoBox: { width: '100%', aspectRatio: 1, backgroundColor: '#eee', alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  hidden: { color: '#999', fontSize: 16 },
  name: { fontSize: 22, fontWeight: '700', marginTop: 12 },
  bio: { fontSize: 15, color: '#444', marginTop: 6 },
  interests: { fontSize: 14, color: '#555', marginTop: 10 },
  next: { color: '#888', marginTop: 20, textAlign: 'center' },
  button: { backgroundColor: '#111', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 20 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  link: { textAlign: 'center', marginTop: 16, color: '#1E88E5', fontSize: 15 },
});
