import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Chip, ContactIdBadge, EyeToggle, FieldLabel } from '../components/ui';
import { computeIdColor, ID_COLOR_HEX, type Interest, type Sex } from '../lib/idColor';
import { buildPhotoVariants, PHOTO_MODES, signedPhotoUrl, uploadPhotoVariants, type PhotoMode, type PhotoVariants } from '../lib/photos';
import {
  ageFrom,
  formatBirthDate,
  loadActivities,
  loadMyInterests,
  parseBirthDate,
  saveMyInterests,
  type Activity,
  type Profile,
} from '../lib/profile';
import { supabase } from '../lib/supabase';

const SEXES: { value: Sex; label: string }[] = [
  { value: 'mujer', label: 'Chica' },
  { value: 'hombre', label: 'Chico' },
  { value: 'no_definido', label: 'Prefiero no decirlo' },
];
const INTERESTS: { value: Interest; label: string }[] = [
  { value: 'hombres', label: 'Chicos' },
  { value: 'mujeres', label: 'Chicas' },
  { value: 'indistinto', label: 'Indistinto' },
  { value: 'no_definido', label: 'No lo defino' },
];

type Props = {
  userId: string;
  existing: Profile | null;
  onSaved: () => void | Promise<void>;
  onCancel?: () => void;
  embedded?: boolean; // dentro de una pantalla con cabecera
};

export default function ProfileFormScreen({ userId, existing, onSaved, onCancel, embedded }: Props) {
  const [name, setName] = useState(existing?.display_name ?? '');
  const [birth, setBirth] = useState(existing ? formatBirthDate(existing.birth_date) : '');
  const [sex, setSex] = useState<Sex>(existing?.sex ?? 'no_definido');
  const [interest, setInterest] = useState<Interest>(existing?.interest ?? 'no_definido');
  const [bio, setBio] = useState(existing?.bio ?? '');
  const [photoMode, setPhotoMode] = useState<PhotoMode>(existing?.photo_mode ?? 'mostrar');
  const [showName, setShowName] = useState(existing?.show_name ?? true);
  const [showAge, setShowAge] = useState(existing?.show_age ?? true);
  const [showBio, setShowBio] = useState(existing?.show_bio ?? true);
  const [showInterests, setShowInterests] = useState(existing?.show_interests ?? true);
  const [showOrientation, setShowOrientation] = useState(existing?.show_orientation ?? true);
  const [consent, setConsent] = useState(!!existing?.sensitive_consent_at);

  const [activities, setActivities] = useState<Activity[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [variants, setVariants] = useState<PhotoVariants | null>(null);
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadActivities().then(setActivities).catch((e) => Alert.alert('Error', e.message));
    loadMyInterests(userId).then(setSelected).catch(() => {});
    if (existing?.photo_path) signedPhotoUrl(existing.photo_path).then(setExistingPhotoUrl);
  }, [userId, existing?.photo_path]);

  const color = useMemo(() => computeIdColor(sex, interest, showOrientation), [sex, interest, showOrientation]);
  const needsConsent = sex !== 'no_definido' || interest !== 'no_definido';

  const previewUri = useMemo(() => {
    if (photoMode === 'ocultar') return null;
    if (variants) {
      if (photoMode === 'difuminar') return variants.blur.uri;
      if (photoMode === 'pixelar') return variants.pixel.uri;
      return variants.original.uri;
    }
    return existingPhotoUrl;
  }, [photoMode, variants, existingPhotoUrl]);

  async function pickPhoto(fromCamera: boolean) {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso necesario', 'Necesitamos acceso para elegir tu foto.');
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    try {
      setVariants(await buildPhotoVariants(res.assets[0].uri));
    } catch (e: any) {
      Alert.alert('Error con la foto', e.message);
    } finally {
      setBusy(false);
    }
  }

  function toggleActivity(id: number) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function save() {
    const birthIso = parseBirthDate(birth);
    if (!name.trim()) return Alert.alert('Falta el nombre');
    if (!birthIso) return Alert.alert('Fecha no válida', 'Escríbela como DD/MM/AAAA.');
    if (ageFrom(birthIso) < 18) return Alert.alert('Solo mayores de 18 años');
    if (!variants && !existing?.photo_path) return Alert.alert('La foto es obligatoria', 'Luego puedes difuminarla, pixelarla u ocultarla.');
    if (needsConsent && !consent)
      return Alert.alert('Consentimiento', 'Para guardar tu sexo u orientación necesitamos tu consentimiento explícito.');

    setBusy(true);
    try {
      let photoPath = existing?.photo_path ?? null;
      if (variants) photoPath = await uploadPhotoVariants(userId, variants);

      const row = {
        id: userId,
        display_name: name.trim(),
        birth_date: birthIso,
        sex,
        interest,
        bio: bio.trim() || null,
        photo_path: photoPath,
        photo_mode: photoMode,
        show_name: showName,
        show_age: showAge,
        show_bio: showBio,
        show_interests: showInterests,
        show_orientation: showOrientation,
        sensitive_consent_at: needsConsent ? existing?.sensitive_consent_at ?? new Date().toISOString() : null,
      };
      const { error } = existing
        ? await supabase.from('profiles').update(row).eq('id', userId)
        : await supabase.from('profiles').insert(row);
      if (error) throw error;
      await saveMyInterests(userId, selected);
      await onSaved();
    } catch (e: any) {
      Alert.alert('No se pudo guardar', e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={[styles.container, embedded && { paddingTop: 16 }]} keyboardShouldPersistTaps="handled">
      {!embedded && <Text style={styles.title}>{existing ? 'Editar perfil' : 'Crea tu perfil'}</Text>}
      <Text style={styles.hint}>👁 = lo ven los demás · 🙈 = solo tú</Text>

      <View style={styles.idRow}>
        <ContactIdBadge code={existing?.contact_code ?? 'CT-?????'} color={color} />
        <Text style={styles.idNote}>Tu ID es siempre visible. Su color depende de tu sexo y lo que buscas.</Text>
      </View>

      <FieldLabel text="Foto (obligatoria)" />
      <View style={styles.photoRow}>
        <View style={styles.photoBox}>
          {busy && !previewUri ? (
            <ActivityIndicator />
          ) : previewUri ? (
            <Image source={{ uri: previewUri }} style={styles.photo} />
          ) : (
            <Text style={styles.photoEmpty}>{photoMode === 'ocultar' && (variants || existing?.photo_path) ? 'Oculta' : 'Sin foto'}</Text>
          )}
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Pressable style={styles.smallBtn} onPress={() => pickPhoto(true)}>
            <Text style={styles.smallBtnText}>Hacer foto</Text>
          </Pressable>
          <Pressable style={styles.smallBtn} onPress={() => pickPhoto(false)}>
            <Text style={styles.smallBtnText}>Elegir de galería</Text>
          </Pressable>
        </View>
      </View>
      <Text style={styles.sub}>Cómo la ven los demás</Text>
      <View style={styles.wrap}>
        {PHOTO_MODES.map((m) => (
          <Chip key={m.value} label={m.label} selected={photoMode === m.value} onPress={() => setPhotoMode(m.value)} />
        ))}
      </View>

      <FieldLabel text="Nombre" eye={<EyeToggle visible={showName} onChange={setShowName} />} />
      <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={40} placeholder="Cómo quieres que te llamen" />

      <FieldLabel text="Fecha de nacimiento (se muestra la edad)" eye={<EyeToggle visible={showAge} onChange={setShowAge} />} />
      <TextInput style={styles.input} value={birth} onChangeText={setBirth} placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" maxLength={10} />

      <FieldLabel text="Soy" eye={<EyeToggle visible={showOrientation} onChange={setShowOrientation} />} />
      <View style={styles.wrap}>
        {SEXES.map((s) => (
          <Chip key={s.value} label={s.label} selected={sex === s.value} onPress={() => setSex(s.value)} />
        ))}
      </View>
      <FieldLabel text="Me interesan" />
      <View style={styles.wrap}>
        {INTERESTS.map((s) => (
          <Chip key={s.value} label={s.label} selected={interest === s.value} onPress={() => setInterest(s.value)} />
        ))}
      </View>
      {!showOrientation && <Text style={styles.sub}>Oculto: tu ID se mostrará en amarillo.</Text>}

      {needsConsent && (
        <View style={styles.consent}>
          <Switch value={consent} onValueChange={setConsent} />
          <Text style={styles.consentText}>
            Doy mi consentimiento explícito para que CONTACTANTE trate mi sexo y orientación, que son datos sensibles,
            solo para emparejarme. Puedo retirarlo borrando estos datos.
          </Text>
        </View>
      )}

      <FieldLabel text="Mis gustos" eye={<EyeToggle visible={showInterests} onChange={setShowInterests} />} />
      <View style={styles.wrap}>
        {activities.map((a) => (
          <Chip
            key={a.id}
            label={`${a.emoji ?? ''} ${a.label}`.trim()}
            selected={selected.includes(a.id)}
            onPress={() => toggleActivity(a.id)}
            color={ID_COLOR_HEX[color]}
          />
        ))}
      </View>

      <FieldLabel text="Sobre mí" eye={<EyeToggle visible={showBio} onChange={setShowBio} />} />
      <TextInput style={[styles.input, { height: 90 }]} value={bio} onChangeText={setBio} maxLength={300} multiline placeholder="Opcional" />

      <Pressable style={styles.button} onPress={save} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Guardar</Text>}
      </Pressable>
      {onCancel && (
        <Pressable onPress={onCancel}>
          <Text style={styles.link}>Cancelar</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 56, paddingBottom: 60, backgroundColor: '#fff' },
  title: { fontSize: 26, fontWeight: '800' },
  hint: { color: '#666', marginTop: 4 },
  idRow: { marginTop: 16, flexDirection: 'row', alignItems: 'center' },
  idNote: { flex: 1, marginLeft: 12, color: '#666', fontSize: 13 },
  photoRow: { flexDirection: 'row', alignItems: 'center' },
  photoBox: { width: 120, height: 120, borderRadius: 12, backgroundColor: '#f2f2f2', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: 120, height: 120 },
  photoEmpty: { color: '#999' },
  smallBtn: { borderWidth: 1, borderColor: '#111', borderRadius: 10, padding: 10, marginBottom: 8, alignItems: 'center' },
  smallBtnText: { fontWeight: '600' },
  sub: { color: '#666', marginTop: 10, marginBottom: 6, fontSize: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, fontSize: 16 },
  consent: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff8e1', padding: 10, borderRadius: 10, marginTop: 8 },
  consentText: { flex: 1, marginLeft: 10, fontSize: 12, color: '#444' },
  button: { backgroundColor: '#111', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 28 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  link: { textAlign: 'center', marginTop: 16, color: '#1E88E5', fontSize: 15 },
});
