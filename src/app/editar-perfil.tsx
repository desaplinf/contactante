import { router } from 'expo-router';
import { useAuth } from '../lib/auth';
import ProfileFormScreen from '../screens/ProfileFormScreen';

export default function EditarPerfil() {
  const { session, profile, reloadProfile } = useAuth();
  if (!session || !profile) return null;
  return (
    <ProfileFormScreen
      userId={session.user.id}
      existing={profile}
      embedded
      onSaved={async () => {
        await reloadProfile();
        router.back();
      }}
      onCancel={() => router.back()}
    />
  );
}
