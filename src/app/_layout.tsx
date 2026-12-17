import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { onNotificationOpened, registerForPush } from '../lib/push';

function RootStack() {
  const { ready, session, profile } = useAuth();
  const userId = session?.user.id;
  const hasProfile = !!profile;

  useEffect(() => {
    if (userId && hasProfile) registerForPush(userId);
  }, [userId, hasProfile]);

  // Al tocar una notificación, abrir el chat o las solicitudes
  useEffect(() => {
    return onNotificationOpened((data) => {
      if (data?.type === 'chat' && data.request_id) router.push(`/chat/${data.request_id}`);
      else if (data?.type === 'request') router.push('/solicitudes');
    });
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <View style={styles.center}>
        <Text style={styles.warn}>Falta configurar Supabase: copia .env.example a .env y rellena la URL y la clave anon.</Text>
      </View>
    );
  }
  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerBackTitle: 'Atrás' }}>
      {/* index no está protegido: redirige a login, crear perfil o buscar */}
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Protected guard={!session} redirectTo="/">
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !profile} redirectTo="/">
        <Stack.Screen name="crear-perfil" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !!profile} redirectTo="/">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="contactante/[id]" options={{ title: 'Contactante' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
        <Stack.Screen name="editar-perfil" options={{ title: 'Editar perfil' }} />
      </Stack.Protected>
      <Stack.Screen name="legal" options={{ title: 'Privacidad y condiciones' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootStack />
      <StatusBar style="dark" />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  warn: { fontSize: 16, textAlign: 'center' },
});
