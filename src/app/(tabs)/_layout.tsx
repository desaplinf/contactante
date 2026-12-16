import { Text } from 'react-native';
import { Tabs } from 'expo-router/tabs';

const icon = (emoji: string) => () => <Text style={{ fontSize: 20 }}>{emoji}</Text>;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#111', headerTitleStyle: { fontWeight: '800' } }}>
      <Tabs.Screen name="buscar" options={{ title: 'Buscar', tabBarIcon: icon('📍') }} />
      <Tabs.Screen name="solicitudes" options={{ title: 'Solicitudes', tabBarIcon: icon('🔔') }} />
      <Tabs.Screen name="chats" options={{ title: 'Chats', tabBarIcon: icon('💬') }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
