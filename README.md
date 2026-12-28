# CONTACTANTE

App móvil (Android e iOS) para conectar con personas cercanas, ahora o en una fecha, para la misma actividad: café, correr, pádel, cenar, fiesta, citas…

Stack gratuito: **Expo / React Native** + **Supabase** (Postgres + PostGIS, Auth, Realtime, Storage) + **OpenStreetMap**.

## Estado

- [x] Fase 0: proyecto Expo, login con email y declaración +18, esquema de base de datos con seguridad por fila
- [x] Fase 1: alta completa (foto obligatoria con 4 modos, botones ojo, gustos, ID de color, consentimiento de datos sensibles)
- [x] Fase 2: búsqueda ahora/fecha, ubicación aproximada, mapa (OpenStreetMap) y lista, solicitud por gusto común, notificaciones push
- [x] Fase 3: chat en tiempo real, bloquear, denunciar, borrar cuenta, textos legales
- [x] Fase 4 (parte técnica): configuración de compilación del APK con EAS (`eas.json`)
- [x] Proximidad Bluetooth "Muy cerca" (solo Android, APK propio; módulo en `modules/proximidad`)
- [ ] Fase 4 (pendiente): publicar en Google Play, iOS

## Puesta en marcha

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. En **SQL Editor**, pega y ejecuta, en orden, los ficheros de `supabase/migrations/` (0001 a 0005).
3. Copia `.env.example` a `.env` y rellena la URL y la clave *anon* (Project Settings > API).
4. `npm install` y después `npx expo start`. Escanea el QR con la app **Expo Go** en tu móvil.
   En Expo Go funciona todo salvo las notificaciones push (en Android necesitan el APK propio).

## Compilar el APK (gratis)

1. Crea una cuenta gratuita en [expo.dev](https://expo.dev) e instala la herramienta: `npm install -g eas-cli`, luego `eas login`.
2. `eas init` (vincula el proyecto y añade el `projectId` necesario para las notificaciones).
3. Añade las variables `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` en expo.dev > tu proyecto > Environment variables (entorno *preview*).
4. Para las notificaciones en Android, sube la clave de Firebase Cloud Messaging siguiendo la guía de Expo "Push notifications setup" (`eas credentials`).
5. `eas build -p android --profile preview` genera un APK que puedes instalar y compartir con probadores.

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

## Estructura

- `src/app/`: pantallas (Expo Router). Pestañas en `(tabs)/`: buscar, solicitudes, chats, perfil.
- `src/lib/`: acceso a Supabase, fotos, búsquedas, solicitudes, notificaciones, textos legales.
- `supabase/migrations/`: base de datos, ejecutar en orden.
- `docs/privacidad-y-condiciones.md`: textos legales para publicar en una URL pública.

## Privacidad (diseño)

- Los demás nunca leen la tabla `profiles`: solo la vista `public_profiles`, que aplica los botones ojo.
- La ubicación se guarda redondeada a una celda de ~500 m y la distancia se muestra en pasos de 0,5 km.
- Las fotos están en un bucket privado. Se suben tres versiones (normal, difuminada, pixelada) generadas en el móvil; los demás solo pueden leer la que el dueño eligió.
- El chat solo existe entre dos personas cuya solicitud fue aceptada y que no se han bloqueado.
