# CONTACTANTE

App móvil (Android e iOS) para conectar con personas cercanas, ahora o en una fecha, para la misma actividad: café, correr, pádel, cenar, fiesta, citas…

Stack gratuito: **Expo / React Native** + **Supabase** (Postgres + PostGIS, Auth, Realtime, Storage) + **OpenStreetMap**.

## Estado

- [x] Fase 0: proyecto Expo, login con email y declaración +18, esquema de base de datos con seguridad por fila
- [x] Fase 1: alta completa (foto obligatoria con 4 modos, botones ojo, gustos, ID de color, consentimiento de datos sensibles)
- [ ] Fase 2: búsqueda ahora/fecha, mapa y lista, solicitud de contacto con notificación
- [ ] Fase 3: chat, bloquear, denunciar, borrar cuenta, textos legales
- [ ] Fase 4: Google Play, iOS, proximidad Bluetooth

## Puesta en marcha

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. En **SQL Editor**, pega y ejecuta, en orden, los ficheros de `supabase/migrations/` (0001, 0002…).
3. Copia `.env.example` a `.env` y rellena la URL y la clave *anon* (Project Settings > API).
4. `npm install` y después `npx expo start`. Escanea el QR con la app **Expo Go** en tu móvil.

## Colores del ID contactante

| Perfil | Color |
| --- | --- |
| Chica que busca chicos | Rosa |
| Chico que busca chicas | Azul |
| Chica que busca chicas | Lila |
| Chico que busca chicos | Naranja |
| Chica que busca indistintamente | Rojo |
| Chico que busca indistintamente | Verde |
| No definido, o el usuario oculta su orientación | Amarillo |

La lógica está duplicada en `src/lib/idColor.ts` (app) y en `public.compute_id_color` (base de datos); deben coincidir.

## Privacidad (diseño)

- Los demás nunca leen la tabla `profiles`: solo la vista `public_profiles`, que aplica los botones ojo.
- La ubicación se guarda redondeada a una celda de ~500 m y la distancia se muestra en pasos de 0,5 km.
- Las fotos están en un bucket privado. Se suben tres versiones (normal, difuminada, pixelada) generadas en el móvil; los demás solo pueden leer la que el dueño eligió.
- El chat solo existe entre dos personas cuya solicitud fue aceptada y que no se han bloqueado.
