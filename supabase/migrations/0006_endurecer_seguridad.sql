-- CONTACTANTE: endurecimiento según el asesor de seguridad de Supabase

-- search_path fijo en funciones que no lo tenían
alter function public.compute_id_color(public.sex_t, public.interest_t, boolean) set search_path = public;
alter function public.new_contact_code() set search_path = public;
alter function public.profiles_before_write() set search_path = public;
alter function public.contact_requests_before_update() set search_path = public;

-- Funciones de trigger: nadie debe poder llamarlas por la API (los triggers no lo necesitan)
revoke execute on function public.contact_requests_notify() from public, anon, authenticated;
revoke execute on function public.messages_notify() from public, anon, authenticated;
revoke execute on function public.contact_requests_rate_limit() from public, anon, authenticated;
revoke execute on function public.profiles_before_write() from public, anon, authenticated;
revoke execute on function public.contact_requests_before_update() from public, anon, authenticated;
revoke execute on function public.searches_snap_location() from public, anon, authenticated;

-- Sin sesión no se puede ejecutar ninguna función de la app
revoke execute on function public.can_chat(bigint) from public, anon;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
revoke execute on function public.compute_id_color(public.sex_t, public.interest_t, boolean) from public, anon;
revoke execute on function public.new_contact_code() from public, anon;

-- Nota: public.public_profiles es una vista SECURITY DEFINER a propósito. Es la única
-- forma de que otros usuarios vean un perfil aplicando los botones ojo sin leer la tabla
-- profiles completa. Solo la puede leer quien tiene sesión y excluye a los bloqueados.
