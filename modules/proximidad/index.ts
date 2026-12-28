import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

type ProximidadNative = {
  isSupported(): boolean;
  isEnabled(): boolean;
  start(tokenHex: string): void;
  stop(): void;
  addListener(event: 'onTokenSeen', listener: (e: { token: string; rssi: number }) => void): EventSubscription;
};

// null en Expo Go y en iOS: la función "Muy cerca" simplemente no se muestra
const native = requireOptionalNativeModule<ProximidadNative>('Proximidad');

export const proximidadDisponible = (): boolean => {
  try {
    return !!native && native.isSupported();
  } catch {
    return false;
  }
};

export async function pedirPermisosBluetooth(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const v = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);
  if (v < 31) {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return r === PermissionsAndroid.RESULTS.GRANTED;
  }
  const r = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
  ]);
  return Object.values(r).every((x) => x === PermissionsAndroid.RESULTS.GRANTED);
}

export function bluetoothActivado(): boolean {
  return !!native && native.isEnabled();
}

export function empezar(tokenHex: string, onToken: (token: string, rssi: number) => void): () => void {
  if (!native) throw new Error('Bluetooth no disponible en esta versión de la app');
  const sub = native.addListener('onTokenSeen', (e) => onToken(e.token, e.rssi));
  native.start(tokenHex);
  return () => {
    sub.remove();
    native.stop();
  };
}
