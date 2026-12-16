-- CONTACTANTE: esquema inicial (fase 0)
-- Ejecutar en Supabase > SQL Editor, o con `supabase db push`.

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.sex_t        as enum ('mujer', 'hombre', 'no_definido');
create type public.interest_t   as enum ('mujeres', 'hombres', 'indistinto', 'no_definido');
create type public.photo_mode_t as enum ('mostrar', 'difuminar', 'pixelar', 'ocultar');
create type public.search_mode_t as enum ('ahora', 'fecha');
create type public.request_status_t as enum ('pendiente', 'aceptada', 'rechazada');

-- ---------------------------------------------------------------------------
-- Color del ID contactante (debe coincidir con src/lib/idColor.ts)
-- ---------------------------------------------------------------------------
create or replace function public.compute_id_color(
  p_sex public.sex_t, p_interest public.interest_t, p_visible boolean
) returns text
language sql immutable as $$
  select case
    when not p_visible or p_sex = 'no_definido' or p_interest = 'no_definido' then 'amarillo'
    when p_sex = 'mujer'  and p_interest = 'hombres'    then 'rosa'
    when p_sex = 'mujer'  and p_interest = 'mujeres'    then 'lila'
    when p_sex = 'mujer'  and p_interest = 'indistinto' then 'rojo'
    when p_sex = 'hombre' and p_interest = 'mujeres'    then 'azul'
    when p_sex = 'hombre' and p_interest = 'hombres'    then 'naranja'
    when p_sex = 'hombre' and p_interest = 'indistinto' then 'verde'
    else 'amarillo'
  end
$$;

-- Código público único tipo CT-7K3Q9 (sin caracteres ambiguos)
create or replace function public.new_contact_code() returns text
language plpgsql volatile as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  code text;
begin
  loop
    code := 'CT-';
    for i in 1..5 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where contact_code = code);
  end loop;
  return code;
end
$$;

-- ---------------------------------------------------------------------------
-- Perfiles (solo el propio usuario lee la tabla; los demás usan public_profiles)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  contact_code        text not null unique,
  display_name        text not null check (char_length(display_name) between 1 and 40),
  birth_date          date not null,
  sex                 public.sex_t not null default 'no_definido',
  interest            public.interest_t not null default 'no_definido',
  bio                 text check (char_length(bio) <= 300),
  photo_path          text,               -- original privada en Storage
  photo_mode          public.photo_mode_t not null default 'mostrar',
  -- Botones ojo: qué ven los demás
  show_name           boolean not null default true,
  show_age            boolean not null default true,
  show_bio            boolean not null default true,
  show_interests      boolean not null default true,
  show_orientation    boolean not null default true,  -- si es false, ID en amarillo
  id_color            text generated always as
                        (public.compute_id_color(sex, interest, show_orientation)) stored,
  sensitive_consent_at timestamptz,        -- consentimiento explícito RGPD art. 9
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create or replace function public.profiles_before_write() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.contact_code := public.new_contact_code();
  else
    new.contact_code := old.contact_code;   -- el ID no se puede cambiar
  end if;
  if new.birth_date > (current_date - interval '18 years') then
    raise exception 'Solo mayores de 18 años';
  end if;
  new.updated_at := now();
  return new;
end
$$;

create trigger profiles_before_write
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

alter table public.profiles enable row level security;
create policy "perfil propio: leer"    on public.profiles for select using (id = auth.uid());
create policy "perfil propio: crear"   on public.profiles for insert with check (id = auth.uid());
create policy "perfil propio: editar"  on public.profiles for update using (id = auth.uid());
create policy "perfil propio: borrar"  on public.profiles for delete using (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Actividades (botones) y gustos
-- ---------------------------------------------------------------------------
create table public.activities (
  id          smallint generated always as identity primary key,
  slug        text not null unique,
  label       text not null,
  emoji       text,
  sort_order  smallint not null default 0,
  adult_only  boolean not null default false
);

insert into public.activities (slug, label, emoji, sort_order, adult_only) values
  ('cafe',    'Tomar un café', '☕', 10, false),
  ('correr',  'Correr',        '🏃', 20, false),
  ('padel',   'Pádel',         '🎾', 30, false),
  ('deporte', 'Deporte',       '⚽', 40, false),
  ('comer',   'Comer',         '🍽️', 50, false),
  ('cenar',   'Cenar',         '🍷', 60, false),
  ('fiesta',  'Salir de fiesta','🎉', 70, false),
  ('citas',   'Citas',         '💬', 80, false),
  ('intimo',  'Íntimo +18',    '🔒', 90, true);

alter table public.activities enable row level security;
create policy "actividades: leer" on public.activities for select to authenticated using (true);

create table public.user_interests (
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  activity_id smallint not null references public.activities (id),
  primary key (profile_id, activity_id)
);
alter table public.user_interests enable row level security;
create policy "gustos propios" on public.user_interests for all
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Bloqueos y denuncias
-- ---------------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
alter table public.blocks enable row level security;
create policy "bloqueos propios" on public.blocks for all
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create table public.reports (
  id          bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(reason) <= 500),
  created_at  timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "denunciar" on public.reports for insert with check (reporter_id = auth.uid());

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;

-- ---------------------------------------------------------------------------
-- Vista pública de perfiles: aplica los botones ojo
-- ---------------------------------------------------------------------------
create or replace view public.public_profiles
with (security_invoker = false) as
select
  p.id,
  p.contact_code,
  p.id_color,
  case when p.show_name then p.display_name end                         as display_name,
  case when p.show_age then extract(year from age(p.birth_date))::int end as age,
  case when p.show_bio then p.bio end                                    as bio,
  case when p.show_orientation then p.sex end                            as sex,
  case when p.show_orientation then p.interest end                       as interest,
  p.photo_mode,
  case
    when p.photo_mode = 'ocultar' or p.photo_path is null then null
    when p.photo_mode = 'mostrar'   then p.photo_path
    when p.photo_mode = 'difuminar' then regexp_replace(p.photo_path, '(\.[a-z]+)$', '_blur\1')
    when p.photo_mode = 'pixelar'   then regexp_replace(p.photo_path, '(\.[a-z]+)$', '_pixel\1')
  end                                                                    as photo_public_path
from public.profiles p
where auth.uid() is not null
  and not public.is_blocked_between(auth.uid(), p.id);

revoke all on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Búsquedas activas (ubicación aproximada, nunca la exacta)
-- ---------------------------------------------------------------------------
create table public.searches (
  id           bigint generated always as identity primary key,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  activity_id  smallint not null references public.activities (id),
  mode         public.search_mode_t not null default 'ahora',
  starts_at    timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '2 hours',
  approx_location extensions.geography(point, 4326) not null,
  radius_m     integer not null default 3000 check (radius_m between 500 and 50000),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  check (expires_at > starts_at)
);
create index searches_location_idx on public.searches using gist (approx_location);
create index searches_activity_idx on public.searches (activity_id, active, expires_at);

-- Redondea la posición a una celda de ~500 m para no revelar la ubicación exacta
create or replace function public.searches_snap_location() returns trigger
language plpgsql set search_path = public, extensions as $$
declare
  lat double precision := st_y(new.approx_location::geometry);
  lng double precision := st_x(new.approx_location::geometry);
  step_lat double precision := 0.0045;                                  -- ~500 m
  step_lng double precision := 0.0045 / greatest(cos(radians(lat)), 0.1);
begin
  new.approx_location := st_setsrid(st_makepoint(
    round(lng / step_lng) * step_lng,
    round(lat / step_lat) * step_lat), 4326)::geography;
  return new;
end
$$;

create trigger searches_snap_location
  before insert or update of approx_location on public.searches
  for each row execute function public.searches_snap_location();

alter table public.searches enable row level security;
create policy "búsquedas propias" on public.searches for all
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Contactantes cercanos con la misma actividad y franja horaria compatible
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
    and s.starts_at between p_at - interval '1 hour' and p_at + interval '1 hour'
    and st_dwithin(s.approx_location,
          st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography,
          least(p_radius_m, 50000))
  order by 8
  limit 100
$$;

revoke all on function public.nearby_contactantes from anon, public;
grant execute on function public.nearby_contactantes to authenticated;

-- ---------------------------------------------------------------------------
-- Solicitudes de contacto y chat
-- ---------------------------------------------------------------------------
create table public.contact_requests (
  id          bigint generated always as identity primary key,
  from_id     uuid not null references public.profiles (id) on delete cascade,
  to_id       uuid not null references public.profiles (id) on delete cascade,
  activity_id smallint not null references public.activities (id),
  status      public.request_status_t not null default 'pendiente',
  created_at  timestamptz not null default now(),
  answered_at timestamptz,
  check (from_id <> to_id),
  unique (from_id, to_id, activity_id)
);

alter table public.contact_requests enable row level security;
create policy "solicitudes: ver las mías" on public.contact_requests for select
  using (auth.uid() in (from_id, to_id));
create policy "solicitudes: enviar" on public.contact_requests for insert
  with check (from_id = auth.uid() and status = 'pendiente'
              and not public.is_blocked_between(from_id, to_id));
create policy "solicitudes: responder" on public.contact_requests for update
  using (to_id = auth.uid()) with check (to_id = auth.uid());

-- Solo se puede cambiar el estado al responder
create or replace function public.contact_requests_before_update() returns trigger
language plpgsql as $$
begin
  if new.from_id <> old.from_id or new.to_id <> old.to_id or new.activity_id <> old.activity_id then
    raise exception 'Solo se puede cambiar el estado';
  end if;
  if new.status <> old.status then new.answered_at := now(); end if;
  return new;
end
$$;
create trigger contact_requests_before_update
  before update on public.contact_requests
  for each row execute function public.contact_requests_before_update();

create table public.messages (
  id          bigint generated always as identity primary key,
  request_id  bigint not null references public.contact_requests (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index messages_request_idx on public.messages (request_id, created_at);

create or replace function public.can_chat(p_request_id bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.contact_requests r
    where r.id = p_request_id and r.status = 'aceptada'
      and auth.uid() in (r.from_id, r.to_id)
      and not public.is_blocked_between(r.from_id, r.to_id)
  )
$$;

alter table public.messages enable row level security;
create policy "chat: leer"     on public.messages for select using (public.can_chat(request_id));
create policy "chat: escribir" on public.messages for insert
  with check (author_id = auth.uid() and public.can_chat(request_id));

-- Tiempo real para solicitudes y mensajes
alter publication supabase_realtime add table public.contact_requests, public.messages;
