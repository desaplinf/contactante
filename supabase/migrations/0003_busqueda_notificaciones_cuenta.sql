-- CONTACTANTE fases 2 y 3: notificaciones push, límites, borrar cuenta

create extension if not exists pg_net with schema extensions;

alter table public.profiles add column if not exists push_token text;

-- ---------------------------------------------------------------------------
-- Notificaciones push (Expo Push, gratuito) enviadas desde la base de datos
-- ---------------------------------------------------------------------------
create or replace function public.send_push(p_user uuid, p_title text, p_body text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  token text;
begin
  select push_token into token from public.profiles where id = p_user;
  if token is null then return; end if;
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_build_object('to', token, 'title', p_title, 'body', p_body,
                               'data', p_data, 'sound', 'default'),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
exception when others then
  -- Un fallo de notificación nunca debe impedir guardar la solicitud o el mensaje
  raise warning 'send_push: %', sqlerrm;
end
$$;
revoke all on function public.send_push from public, anon, authenticated;

create or replace function public.contact_requests_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  act text;
  who text;
begin
  select label into act from public.activities where id = new.activity_id;
  if tg_op = 'INSERT' then
    select contact_code into who from public.profiles where id = new.from_id;
    perform public.send_push(new.to_id, 'Nueva solicitud: ' || act,
      who || ' quiere ' || lower(act) || ' contigo',
      jsonb_build_object('type', 'request', 'request_id', new.id));
  elsif new.status = 'aceptada' and old.status <> 'aceptada' then
    select contact_code into who from public.profiles where id = new.to_id;
    perform public.send_push(new.from_id, '¡Solicitud aceptada!',
      who || ' ha aceptado: ' || act || '. Ya podéis chatear.',
      jsonb_build_object('type', 'chat', 'request_id', new.id));
  end if;
  return new;
end
$$;
create trigger contact_requests_notify
  after insert or update of status on public.contact_requests
  for each row execute function public.contact_requests_notify();

create or replace function public.messages_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r public.contact_requests;
  who text;
begin
  select * into r from public.contact_requests where id = new.request_id;
  select contact_code into who from public.profiles where id = new.author_id;
  perform public.send_push(
    case when new.author_id = r.from_id then r.to_id else r.from_id end,
    who, left(new.body, 120),
    jsonb_build_object('type', 'chat', 'request_id', new.request_id));
  return new;
end
$$;
create trigger messages_notify after insert on public.messages
  for each row execute function public.messages_notify();

-- ---------------------------------------------------------------------------
-- Límite anti-spam: 20 solicitudes por hora
-- ---------------------------------------------------------------------------
create or replace function public.contact_requests_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.contact_requests
      where from_id = new.from_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Has enviado demasiadas solicitudes. Espera un poco.';
  end if;
  return new;
end
$$;
create trigger contact_requests_rate_limit before insert on public.contact_requests
  for each row execute function public.contact_requests_rate_limit();

-- ---------------------------------------------------------------------------
-- Vistas de solicitudes y conversaciones con los datos públicos del otro
-- ---------------------------------------------------------------------------
create or replace function public.my_requests()
returns table (
  id bigint, direction text, status public.request_status_t, activity_id smallint,
  created_at timestamptz, other_id uuid, other_code text, other_color text,
  other_name text, other_photo text, last_message text, last_message_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select r.id,
         case when r.from_id = auth.uid() then 'enviada' else 'recibida' end,
         r.status, r.activity_id, r.created_at,
         pp.id, pp.contact_code, pp.id_color, pp.display_name, pp.photo_public_path,
         m.body, m.created_at
  from public.contact_requests r
  join public.public_profiles pp
    on pp.id = case when r.from_id = auth.uid() then r.to_id else r.from_id end
  left join lateral (
    select body, created_at from public.messages
    where request_id = r.id order by created_at desc limit 1
  ) m on true
  where auth.uid() in (r.from_id, r.to_id)
  order by coalesce(m.created_at, r.created_at) desc
$$;
revoke all on function public.my_requests from public, anon;
grant execute on function public.my_requests to authenticated;

-- ---------------------------------------------------------------------------
-- Borrar mi cuenta y todos mis datos (derecho de supresión, RGPD art. 17)
-- La app borra antes las fotos de Storage; aquí se borra el usuario y, en cascada,
-- perfil, gustos, búsquedas, solicitudes, mensajes, bloqueos y denuncias.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  delete from auth.users where id = auth.uid();
end
$$;
revoke all on function public.delete_my_account from public, anon;
grant execute on function public.delete_my_account to authenticated;

-- ---------------------------------------------------------------------------
-- Coincidencia por franjas: quien activó "ahora" hace 90 min sigue apareciendo
-- mientras su búsqueda no caduque
-- ---------------------------------------------------------------------------
create or replace function public.nearby_contactantes(
  p_activity_id smallint, p_lat double precision, p_lng double precision,
  p_radius_m integer default 3000, p_at timestamptz default now()
) returns table (
  search_id bigint, profile_id uuid, contact_code text, id_color text,
  display_name text, age int, photo_public_path text,
  distance_km_approx numeric, approx_lat double precision, approx_lng double precision,
  starts_at timestamptz
)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, pp.id, pp.contact_code, pp.id_color, pp.display_name, pp.age,
         pp.photo_public_path,
         greatest(0.5, round((st_distance(s.approx_location,
           st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) / 1000)::numeric * 2) / 2),
         st_y(s.approx_location::geometry), st_x(s.approx_location::geometry),
         s.starts_at
  from public.searches s
  join public.public_profiles pp on pp.id = s.profile_id
  where auth.uid() is not null
    and s.profile_id <> auth.uid()
    and s.activity_id = p_activity_id
    and s.active
    and s.expires_at > now()
    -- La franja de la otra persona (inicio a caducidad) se solapa con la mía (±1 hora)
    and s.starts_at <= p_at + interval '1 hour'
    and s.expires_at >= p_at - interval '1 hour'
    and st_dwithin(s.approx_location,
          st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography,
          least(p_radius_m, 50000))
  order by 8
  limit 100
$$;

revoke all on function public.nearby_contactantes from anon, public;
grant execute on function public.nearby_contactantes to authenticated;
