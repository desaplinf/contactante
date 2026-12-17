import { useEffect } from 'react';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth';
import { onNotificationOpened, registerForPush } from '../lib/push';

function RootStack() {
  const { ready, session, profile } = useAuth();
  // Mientras carga, solo está disponible la pantalla de arranque (index)
  const isGuest = ready && !session;
  const needsProfile = ready && !!session && !profile;
  const isMember = ready && !!session && !!profile;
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

  return (
    <Stack screenOptions={{ headerBackTitle: 'Atrás' }}>
      {/* index no está protegido: redirige a login, crear perfil o buscar */}
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Protected guard={isGuest} redirectTo="/">
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={needsProfile} redirectTo="/">
        <Stack.Screen name="crear-perfil" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={isMember} redirectTo="/">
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
