import { ScrollView, StyleSheet, Text } from 'react-native';
import { CONDICIONES, PRIVACIDAD } from '../lib/legalText';

export default function Legal() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.text}>{PRIVACIDAD}</Text>
      <Text style={[styles.text, { marginTop: 32 }]}>{CONDICIONES}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 60, backgroundColor: '#fff' },
  text: { fontSize: 14, lineHeight: 21, color: '#222' },
});
