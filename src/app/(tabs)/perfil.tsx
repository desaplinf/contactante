import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ContactIdBadge } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { signedPhotoUrl } from '../../lib/photos';
import { loadActivities, type Activity } from '../../lib/profile';
import { supabase } from '../../lib/supabase';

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

/** Tu tarjeta exactamente como la ven los demás (vista public_profiles). */
export default function Perfil() {
  const { session, profile } = useAuth();
  const userId = session!.user.id;
  const [card, setCard] = useState<PublicProfile | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);

  const loadCard = useCallback(() => {
    supabase
      .from('public_profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then(async ({ data }) => {
        setCard(data as PublicProfile);
        setPhotoUrl(await signedPhotoUrl((data as PublicProfile | null)?.photo_public_path ?? null));
      });
  }, [userId]);

  useFocusEffect(loadCard);
  useEffect(() => {
    loadActivities().then(setActivities).catch(() => {});
  }, [profile?.updated_at]);

  function deleteAccount() {
    Alert.alert(
      'Borrar mi cuenta',
      'Se borrarán para siempre tu perfil, fotos, búsquedas, solicitudes y chats. No se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar todo',
          style: 'destructive',
          onPress: async () => {
            try {
              const { data: files } = await supabase.storage.from('photos').list(userId);
              if (files?.length) await supabase.storage.from('photos').remove(files.map((f) => `${userId}/${f.name}`));
              const { error } = await supabase.rpc('delete_my_account');
              if (error) throw error;
              await supabase.auth.signOut();
            } catch (e: any) {
              Alert.alert('No se pudo borrar', e.message);
            }
          },
        },
      ],
    );
  }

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

      <Pressable style={styles.button} onPress={() => router.push('/editar-perfil')}>
        <Text style={styles.buttonText}>Editar perfil</Text>
      </Pressable>
      <Pressable onPress={() => supabase.auth.signOut()}>
        <Text style={styles.link}>Salir</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/legal')}>
        <Text style={styles.link}>Privacidad y condiciones</Text>
      </Pressable>
      <Pressable onPress={deleteAccount}>
        <Text style={[styles.link, { color: '#c62828' }]}>Borrar mi cuenta y mis datos</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, paddingBottom: 40, backgroundColor: '#fff', flexGrow: 1 },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 16 },
  card: { borderRadius: 16, backgroundColor: '#fafafa', borderWidth: 1, borderColor: '#eee', overflow: 'hidden' },
  photoBox: { width: '100%', aspectRatio: 1, backgroundColor: '#eee', alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  hidden: { color: '#999', fontSize: 16 },
  name: { fontSize: 22, fontWeight: '700', marginTop: 12 },
  bio: { fontSize: 15, color: '#444', marginTop: 6 },
  interests: { fontSize: 14, color: '#555', marginTop: 10 },
  button: { backgroundColor: '#111', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 20 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  link: { textAlign: 'center', marginTop: 16, color: '#1E88E5', fontSize: 15 },
});
