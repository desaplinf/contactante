import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { Session } from '@supabase/supabase-js';
import { loadMyProfile, type Profile } from './src/lib/profile';
import ProfileFormScreen from './src/screens/ProfileFormScreen';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';
import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) {
      setProfile(undefined);
      return;
    }
    loadMyProfile(userId).then(setProfile).catch(() => setProfile(null));
  }, [userId]);

  const reloadProfile = () => {
    setEditing(false);
    if (userId) loadMyProfile(userId).then(setProfile);
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.warn}>
          Falta configurar Supabase: copia .env.example a .env y rellena la URL y la clave anon.
        </Text>
      </View>
    );
  }

  if (!ready || (session && profile === undefined)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <>
      {!session ? (
        <AuthScreen />
      ) : !profile || editing ? (
        <ProfileFormScreen
          key={profile?.updated_at ?? 'new'}
          userId={session.user.id}
          existing={profile ?? null}
          onSaved={reloadProfile}
          onCancel={profile ? () => setEditing(false) : undefined}
        />
      ) : (
        <HomeScreen key={profile.updated_at} userId={session.user.id} onEdit={() => setEditing(true)} />
      )}
      <StatusBar style="dark" />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  warn: { fontSize: 16, textAlign: 'center' },
});
