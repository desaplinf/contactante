-- CONTACTANTE fase 1: almacenamiento de fotos y gustos visibles en el perfil público

-- Bucket privado: nadie accede por URL pública, solo con URL firmada temporal
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

-- Cada usuario solo escribe en su carpeta: <su id>/foto.jpg, foto_blur.jpg, foto_pixel.jpg
create policy "fotos: subir las mías" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fotos: reemplazar las mías" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fotos: borrar las mías" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Leer: las mías siempre; las de otros solo la versión que su dueño decidió mostrar
create policy "fotos: ver las permitidas" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.public_profiles pp where pp.photo_public_path = name)
    )
  );

-- Perfil público con los gustos (si el botón ojo de gustos está abierto)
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
  end                                                                    as photo_public_path,
  case when p.show_interests then
    array(select ui.activity_id from public.user_interests ui where ui.profile_id = p.id order by 1)
  end                                                                    as interests
from public.profiles p
where auth.uid() is not null
  and not public.is_blocked_between(auth.uid(), p.id);
