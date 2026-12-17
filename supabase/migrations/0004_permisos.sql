-- CONTACTANTE: permisos de la API de datos
-- Los proyectos nuevos de Supabase no dan permisos automáticos sobre las tablas
-- creadas desde el SQL Editor. Sin esto la app recibe "permission denied for table ...".
-- La seguridad real la siguen dando las políticas RLS de cada tabla.
-- Se puede ejecutar más de una vez sin problema.

grant usage on schema public to anon, authenticated, service_role;

-- Usuarios con sesión
grant select, insert, update, delete on
  public.profiles,
  public.user_interests,
  public.searches,
  public.contact_requests,
  public.messages,
  public.blocks
to authenticated;
grant insert on public.reports to authenticated;
grant select on public.activities to authenticated;
grant select on public.public_profiles to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Funciones que usa la app
grant execute on function public.nearby_contactantes(smallint, double precision, double precision, integer, timestamptz) to authenticated;
grant execute on function public.my_requests() to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- Funciones que usan las políticas y los triggers
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function public.can_chat(bigint) to authenticated;
grant execute on function public.compute_id_color(public.sex_t, public.interest_t, boolean) to authenticated;
grant execute on function public.new_contact_code() to authenticated;

-- Sin sesión (anon) no se puede leer ni escribir nada de la app
revoke all on all tables in schema public from anon;

-- Clave de servicio (solo para administración desde el panel)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
