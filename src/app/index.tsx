import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';

/** Punto de entrada: decide adónde ir según haya sesión y perfil. */
export default function Index() {
  const { session, profile } = useAuth();
  if (!session) return <Redirect href="/login" />;
  if (!profile) return <Redirect href="/crear-perfil" />;
  return <Redirect href="/buscar" />;
}
