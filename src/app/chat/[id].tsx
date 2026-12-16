import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { loadMyRequests } from '../../lib/requests';
import { supabase } from '../../lib/supabase';

type Msg = { id: number; author_id: string; body: string; created_at: string };

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const requestId = Number(id);
  const { session } = useAuth();
  const me = session!.user.id;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [title, setTitle] = useState('Chat');
  const listRef = useRef<FlatList<Msg>>(null);

  useEffect(() => {
    loadMyRequests().then((rows) => {
      const r = rows.find((x) => x.id === requestId);
      if (r) setTitle(r.other_name ? `${r.other_name} · ${r.other_code}` : r.other_code);
    });
    supabase
      .from('messages')
      .select('id, author_id, body, created_at')
      .eq('request_id', requestId)
      .order('created_at')
      .then(({ data }) => setMsgs((data as Msg[]) ?? []));

    const channel = supabase
      .channel(`chat-${requestId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `request_id=eq.${requestId}` },
        (payload) => {
          const m = payload.new as Msg;
          setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [requestId]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setText('');
    const { data, error } = await supabase
      .from('messages')
      .insert({ request_id: requestId, author_id: me, body })
      .select('id, author_id, body, created_at')
      .single();
    if (error) {
      setText(body);
      return;
    }
    setMsgs((prev) => (prev.some((x) => x.id === data.id) ? prev : [...prev, data as Msg]));
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#fff' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title }} />
      <FlatList
        ref={listRef}
        data={msgs}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: 12 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListHeaderComponent={
          <Text style={styles.tip}>Consejo: quedad la primera vez en un sitio público y cuéntale a alguien de confianza dónde vas.</Text>
        }
        renderItem={({ item }) => {
          const mine = item.author_id === me;
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
              <Text style={mine ? styles.mineText : styles.theirsText}>{item.body}</Text>
              <Text style={[styles.time, mine && { color: '#ddd' }]}>
                {new Date(item.created_at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          );
        }}
      />
      <View style={styles.inputRow}>
        <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Escribe un mensaje" multiline maxLength={2000} />
        <Pressable style={styles.send} onPress={send}>
          <Text style={styles.sendText}>Enviar</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tip: { fontSize: 12, color: '#777', textAlign: 'center', marginBottom: 12, paddingHorizontal: 16 },
  bubble: { maxWidth: '80%', borderRadius: 14, padding: 10, marginVertical: 3 },
  mine: { alignSelf: 'flex-end', backgroundColor: '#111' },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#f0f0f0' },
  mineText: { color: '#fff', fontSize: 15 },
  theirsText: { color: '#111', fontSize: 15 },
  time: { fontSize: 10, color: '#888', marginTop: 4, alignSelf: 'flex-end' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', padding: 8, borderTopWidth: 1, borderTopColor: '#eee' },
  input: { flex: 1, borderWidth: 1, borderColor: '#ddd', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, maxHeight: 120 },
  send: { marginLeft: 8, backgroundColor: '#111', borderRadius: 20, paddingVertical: 10, paddingHorizontal: 16 },
  sendText: { color: '#fff', fontWeight: '700' },
});
