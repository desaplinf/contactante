import { supabase } from './supabase';

export type RequestRow = {
  id: number;
  direction: 'enviada' | 'recibida';
  status: 'pendiente' | 'aceptada' | 'rechazada';
  activity_id: number;
  created_at: string;
  other_id: string;
  other_code: string;
  other_color: string;
  other_name: string | null;
  other_photo: string | null;
  last_message: string | null;
  last_message_at: string | null;
};

export async function loadMyRequests(): Promise<RequestRow[]> {
  const { data, error } = await supabase.rpc('my_requests');
  if (error) throw error;
  return data as RequestRow[];
}

export async function sendRequest(fromId: string, toId: string, activityId: number) {
  const { error } = await supabase.from('contact_requests').insert({ from_id: fromId, to_id: toId, activity_id: activityId });
  if (error) {
    if (error.code === '23505') throw new Error('Ya le enviaste una solicitud para esta actividad.');
    throw error;
  }
}

export async function answerRequest(id: number, accept: boolean) {
  const { error } = await supabase
    .from('contact_requests')
    .update({ status: accept ? 'aceptada' : 'rechazada' })
    .eq('id', id);
  if (error) throw error;
}

export async function blockUser(me: string, other: string) {
  const { error } = await supabase.from('blocks').upsert({ blocker_id: me, blocked_id: other });
  if (error) throw error;
}

export async function reportUser(me: string, other: string, reason: string) {
  const { error } = await supabase.from('reports').insert({ reporter_id: me, reported_id: other, reason });
  if (error) throw error;
}

/** Se ejecuta cuando cambian solicitudes o mensajes que me afectan (tiempo real). */
export function subscribeToMyActivity(onChange: () => void) {
  const channel = supabase
    .channel(`mi-actividad-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'contact_requests' }, onChange)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, onChange)
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
