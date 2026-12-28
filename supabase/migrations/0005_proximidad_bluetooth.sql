-- CONTACTANTE: proximidad por Bluetooth ("Muy cerca")
-- Cada móvil emite un código temporal de 8 bytes que caduca a los 10 minutos.
-- El código no dice nada por sí solo: solo el servidor sabe a quién pertenece, y solo
-- lo revela a quien tiene una búsqueda activa con una actividad en común.

create table if not exists public.proximity_tokens (
  token       text primary key check (token ~ '^[0-9a-f]{16}$'),
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  valid_until timestamptz not null
);
create index if not exists proximity_tokens_profile_idx on public.proximity_tokens (profile_id);

-- Nadie lee la tabla directamente: solo a través de las funciones de abajo
alter table public.proximity_tokens enable row level security;
revoke all on public.proximity_tokens from anon, authenticated;

-- Pide un código nuevo (la app lo renueva cada pocos minutos)
create or replace function public.new_proximity_token() returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  t text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  delete from public.proximity_tokens where profile_id = auth.uid() or valid_until < now() - interval '1 hour';
  t := substr(md5(random()::text || clock_timestamp()::text || auth.uid()::text), 1, 16);
  insert into public.proximity_tokens (token, profile_id, valid_until)
  values (t, auth.uid(), now() + interval '10 minutes');
  return t;
end
$$;

-- Deja de emitir: borra mis códigos
create or replace function public.clear_proximity_tokens() returns void
language sql volatile security definer set search_path = public as $$
  delete from public.proximity_tokens where profile_id = auth.uid()
$$;

-- Traduce los códigos detectados por Bluetooth en contactantes con un plan en común
create or replace function public.resolve_proximity(p_tokens text[])
returns table (
  profile_id uuid, token text, contact_code text, id_color text, display_name text, age int,
  photo_public_path text, common_activities smallint[]
)
language sql stable security definer set search_path = public as $$
  with mine as (
    select activity_id from public.searches
    where profile_id = auth.uid() and active and expires_at > now()
  ),
  near as (
    select t.profile_id, min(t.token) as token
    from public.proximity_tokens t
    where t.token = any (p_tokens[1:200]) and t.valid_until > now() and t.profile_id <> auth.uid()
    group by t.profile_id
  )
  select pp.id, n.token, pp.contact_code, pp.id_color, pp.display_name, pp.age, pp.photo_public_path,
         array(
           select distinct s.activity_id from public.searches s
           where s.profile_id = pp.id and s.active and s.expires_at > now()
             and s.activity_id in (select activity_id from mine)
           order by 1
         )
  from near n
  join public.public_profiles pp on pp.id = n.profile_id
  where auth.uid() is not null
    and exists (
      select 1 from public.searches s
      where s.profile_id = n.profile_id and s.active and s.expires_at > now()
        and s.activity_id in (select activity_id from mine)
    )
$$;

revoke all on function public.new_proximity_token() from public, anon;
revoke all on function public.clear_proximity_tokens() from public, anon;
revoke all on function public.resolve_proximity(text[]) from public, anon;
grant execute on function public.new_proximity_token() to authenticated;
grant execute on function public.clear_proximity_tokens() to authenticated;
grant execute on function public.resolve_proximity(text[]) to authenticated;
