import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useAuth } from '../lib/auth';
import { SUPABASE_URL } from '../lib/supabase';

/** Pantalla de arranque: muestra el estado y lleva a login, crear perfil o buscar. */
export default function Index() {
  const { ready, error, session, profile, retry } = useAuth();

  useEffect(() => {
    if (!ready) return;
    router.replace(!session ? '/login' : !profile ? '/crear-perfil' : '/buscar');
  }, [ready, session, profile]);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <Text style={styles.title}>CONTACTANTE</Text>
      {error ? (
        <>
          <Text style={styles.error}>{error}</Text>
          <Text style={styles.small}>Servidor: {SUPABASE_URL || '(vacío)'}</Text>
          <Pressable style={styles.button} onPress={retry}>
            <Text style={styles.buttonText}>Reintentar</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator style={{ marginTop: 24 }} />
          <Text style={styles.small}>Conectando…</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: 2 },
  error: { marginTop: 24, fontSize: 16, color: '#c62828', textAlign: 'center' },
  small: { marginTop: 12, fontSize: 12, color: '#888', textAlign: 'center' },
  button: { marginTop: 24, backgroundColor: '#111', borderRadius: 10, paddingVertical: 14, paddingHorizontal: 28 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
