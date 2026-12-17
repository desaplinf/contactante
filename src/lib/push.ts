import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { supabase } from './supabase';

/** En Expo Go (Android) las notificaciones remotas no existen: no se carga nada. */
export const pushAvailable = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type NotificationsModule = typeof import('expo-notifications');
let mod: NotificationsModule | null = null;

function notifications(): NotificationsModule | null {
  if (!pushAvailable) return null;
  if (!mod) {
    // Carga diferida: en Expo Go ni se importa, así no aparecen avisos
    mod = require('expo-notifications') as NotificationsModule;
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
  return mod;
}

/**
 * Pide permiso de notificaciones y guarda el token de Expo Push en el perfil.
 * Solo funciona en el APK propio (EAS) con projectId; en Expo Go no hace nada.
 */
export async function registerForPush(userId: string): Promise<void> {
  const Notifications = notifications();
  if (!Notifications || !Device.isDevice) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Solicitudes y mensajes',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;

    const projectId =
      (Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
    if (!projectId) return;

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await supabase.from('profiles').update({ push_token: token }).eq('id', userId);
  } catch (e) {
    console.log('Push no disponible:', (e as Error).message);
  }
}

/** Llama a onOpen con los datos de la notificación que el usuario toca. Devuelve la función para dejar de escuchar. */
export function onNotificationOpened(onOpen: (data: { type?: string; request_id?: number }) => void): () => void {
  const Notifications = notifications();
  if (!Notifications) return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((resp) =>
    onOpen(resp.notification.request.content.data as { type?: string; request_id?: number }),
  );
  return () => sub.remove();
}
