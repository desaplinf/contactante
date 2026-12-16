import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ID_COLOR_HEX, type IdColor } from '../lib/idColor';

/** Botón ojo: abierto = los demás lo ven; tachado = oculto */
export function EyeToggle({ visible, onChange }: { visible: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onChange(!visible)}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityState={{ checked: visible }}
      accessibilityLabel={visible ? 'Visible para los demás' : 'Oculto para los demás'}
      style={[styles.eye, !visible && styles.eyeOff]}
    >
      <Text style={styles.eyeText}>{visible ? '👁' : '🙈'}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && { backgroundColor: color ?? '#111', borderColor: color ?? '#111' }]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function ContactIdBadge({ code, color }: { code: string; color: string }) {
  const bg = ID_COLOR_HEX[color as IdColor] ?? ID_COLOR_HEX.amarillo;
  const dark = color === 'amarillo';
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, dark && { color: '#222' }]}>{code}</Text>
    </View>
  );
}

export function FieldLabel({ text, eye }: { text: string; eye?: React.ReactNode }) {
  return (
    <View style={styles.labelRow}>
      <Text style={styles.label}>{text}</Text>
      {eye}
    </View>
  );
}

const styles = StyleSheet.create({
  eye: { padding: 6, borderRadius: 16, backgroundColor: '#eef6ff' },
  eyeOff: { backgroundColor: '#f1f1f1' },
  eyeText: { fontSize: 18 },
  chip: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: { fontSize: 15, color: '#333' },
  chipTextOn: { color: '#fff', fontWeight: '700' },
  badge: { alignSelf: 'flex-start', borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12 },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: 1.5 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 },
  label: { fontSize: 15, fontWeight: '700', color: '#222' },
});
