import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';

type Mode = 'entrar' | 'registro';

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdult, setIsAdult] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim() || password.length < 8) {
      Alert.alert('Revisa los datos', 'Introduce un email y una contraseña de al menos 8 caracteres.');
      return;
    }
    if (mode === 'registro' && !isAdult) {
      Alert.alert('Solo mayores de 18', 'Debes confirmar que tienes 18 años o más.');
      return;
    }
    setLoading(true);
    const { error } =
      mode === 'entrar'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { declared_adult: true } },
          });
    setLoading(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else if (mode === 'registro') {
      Alert.alert('Cuenta creada', 'Revisa tu correo para confirmar la cuenta y después entra.');
      setMode('entrar');
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={styles.title}>CONTACTANTE</Text>
      <Text style={styles.subtitle}>Gente cerca, ahora, para lo mismo que tú.</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Contraseña (mín. 8)"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      {mode === 'registro' && (
        <View style={styles.row}>
          <Switch value={isAdult} onValueChange={setIsAdult} />
          <Text style={styles.rowText}>Confirmo que tengo 18 años o más y acepto las condiciones de uso</Text>
        </View>
      )}

      <Pressable style={styles.button} onPress={submit} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{mode === 'entrar' ? 'Entrar' : 'Crear cuenta'}</Text>
        )}
      </Pressable>

      <Pressable onPress={() => setMode(mode === 'entrar' ? 'registro' : 'entrar')}>
        <Text style={styles.link}>
          {mode === 'entrar' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Entra'}
        </Text>
      </Pressable>
      <Pressable onPress={() => router.push('/legal')}>
        <Text style={[styles.link, { color: '#888', fontSize: 13 }]}>Privacidad y condiciones de uso</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 32, fontWeight: '800', textAlign: 'center', letterSpacing: 2 },
  subtitle: { fontSize: 15, color: '#666', textAlign: 'center', marginBottom: 32, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  rowText: { marginLeft: 10, fontSize: 15, flex: 1 },
  button: {
    backgroundColor: '#111',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  link: { textAlign: 'center', marginTop: 18, color: '#1E88E5', fontSize: 15 },
});
