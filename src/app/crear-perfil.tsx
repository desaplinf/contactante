import { useAuth } from '../lib/auth';
import ProfileFormScreen from '../screens/ProfileFormScreen';

export default function CrearPerfil() {
  const { session, reloadProfile } = useAuth();
  if (!session) return null;
  return <ProfileFormScreen userId={session.user.id} existing={null} onSaved={reloadProfile} />;
}
