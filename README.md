# Ricota

Compañero de mesa para **Pathfinder 2ª edición**. Cada jugador lleva su ficha en el móvil, el Game Master ve y controla la mesa en tiempo real, y todo se sincroniza al instante.

- Fichas completas con valores derivados calculados (CA, salvaciones, golpes, habilidades, impedimenta…) y condiciones que aplican sus penalizadores solas.
- Asistente de creación guiado y subida de nivel con pantalla de celebración.
- Panel del GM: mesa en directo, tracker de iniciativa con enemigos ocultos, registro de eventos, notas privadas y dados compartidos.
- ES/EN, tema oscuro por defecto (claro opcional), iOS, Android y web.

Stack: Expo SDK 58 · React Native 0.88 · TypeScript estricto · expo-router · Supabase (Auth, Postgres + RLS, Realtime) · TanStack Query · Zustand · Zod · i18next · Reanimated 4.

Documentación: [arquitectura](docs/ARCHITECTURE.md) · [base de datos](docs/DATABASE.md) · [decisiones](docs/DECISIONS.md) · [despliegue](docs/DEPLOYMENT.md).

---

## Requisitos

- Node 20+ (CI usa 22) y pnpm 10 (`corepack enable`).
- Una cuenta de Supabase (el plan gratuito sirve).
- Para probar en móvil: la app **Expo Go** (SDK 58) o una development build.
- Opcional: Supabase CLI (`npx supabase`) y Docker para un stack local; `psql` para los tests de base de datos.

## 1. Crear el proyecto Supabase

1. En [supabase.com](https://supabase.com) → **New project**. Apunta la contraseña de la base de datos.
2. **Aplicar las migraciones** (elige una opción):
   - Con la CLI (recomendado):
     ```bash
     npx supabase login
     npx supabase link --project-ref <tu-project-ref>
     npx supabase db push
     ```
   - Sin CLI: en **SQL Editor**, ejecuta en orden los ficheros de `supabase/migrations/` (están numerados por fecha).
3. **Datos de prueba (opcional, solo desarrollo)**: ejecuta `supabase/seed.sql` en el SQL Editor. Crea cuatro usuarios con contraseña `ricota-dev-123` (`gm@ricota.test`, `ana@`, `bruno@`, `carla@`) y la partida «La Cripta de Ámbar» con código `AMBR42`. No lo ejecutes en producción.
4. **Auth → URL Configuration**:
   - _Site URL_: `ricota://`
   - _Redirect URLs_: `ricota://reset-password`, `exp://**` (Expo Go) y, para web, `http://localhost:8081/reset-password`.
   - _Auth → Providers → Email_: decide si exiges confirmar el email (si está activo, el registro muestra «Revisa tu correo»).
5. **Realtime**: las migraciones ya añaden las tablas a la publicación `supabase_realtime`; no hay que tocar nada.
6. **Project Settings → API**: copia la _Project URL_ y la _publishable key_ (o la _anon key_ en proyectos antiguos).

## 2. Variables de entorno

```bash
cp .env.example .env
# edita .env:
EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Ambas son públicas por diseño (RLS protege los datos). **Nunca** pongas la `service_role` key en la app. Si faltan, la app arranca en una pantalla que explica qué configurar.

## 3. Ejecutar

```bash
pnpm install
pnpm start          # Metro + QR para Expo Go
pnpm web            # versión web en http://localhost:8081
pnpm android / ios  # emulador
```

### Probar con dos dispositivos

1. Arranca `pnpm start` y escanea el QR desde dos móviles (o un móvil y la web).
2. En el primero, entra como `gm@ricota.test` → **Partidas** → «La Cripta de Ámbar» → pestaña **Iniciativa** → _Crear encuentro_ → _Añadir grupo_ → _Añadir enemigo_.
3. En el segundo, entra como `ana@ricota.test` → abre la partida. Al pulsar _Empezar combate_ y _Siguiente turno_ en el GM, Ana recibe el aviso «¡Es tu turno!».
4. Cambia PG o condiciones desde la tarjeta del GM: la ficha de Ana parpadea en dorado con el cambio. El indicador «En directo» muestra el estado de la conexión.

Sin seed: crea una cuenta, un personaje y una partida; comparte el código y únete desde otra cuenta eligiendo tu personaje.

## 4. Calidad y tests

```bash
pnpm check          # formato + lint + tipos + i18n + tests unitarios
pnpm test           # Jest: reglas PF2e, asistente, errores (82 tests)
pnpm test:db        # integración SQL: migraciones + RLS + RPC (71 aserciones)
```

`pnpm test:db` necesita `psql` y un Postgres 15+ vacío accesible (`DATABASE_URL`, por defecto `postgres://postgres:postgres@localhost:5432/postgres`). Aplica un _shim_ mínimo de Supabase (roles, `auth.uid()`), todas las migraciones y el seed en una base temporal y la borra al terminar. En CI corre contra un contenedor `postgres:16`.

### Tipos de la base de datos

`src/lib/database.types.ts` se genera desde el esquema:

```bash
pnpm gen:types                                   # Supabase CLI + Docker (stack local)
pnpm db:local postgres://…/ricota_dev && \
  DATABASE_URL=postgres://…/ricota_dev pnpm gen:types:pg   # cualquier Postgres, sin Docker
```

## Estructura

```
src/
  app/            rutas (expo-router): (auth), (app)/(tabs), character, campaign
  components/     ui/ (sistema de diseño), sheet/, campaign/, combat/, dice/, character/
  features/       datos: auth, characters, campaigns, combat, dice, realtime
  rules/          motor PF2e puro + datos (ancestries, classes…) + tests
  theme/          tokens y ThemeProvider
  i18n/           i18next + locales es/en
  lib/            supabase, query client, errores, storage, tipos generados
  stores/         Zustand (ajustes, feedback, conexión, borrador del asistente)
supabase/         migraciones, seed, config, tests SQL
scripts/          tests de BD, generación de tipos y assets, chequeo i18n
```

## Ampliar los datos de reglas

Ascendencias, trasfondos, clases y condiciones viven en `src/rules/data/*.ts` (solo identificadores y números). Los nombres y descripciones están en `src/i18n/locales/{es,en}.json` bajo `rules.*`. Para añadir una clase: entrada en `classes.ts` + textos en ambos idiomas; `pnpm check:i18n` avisa si falta alguno.

## Licencia y créditos

Pathfinder es marca de Paizo Inc.; Ricota no está afiliada a Paizo. Las descripciones de condiciones son redacción propia y enlazan a [Archives of Nethys](https://2e.aonprd.com/) para el texto completo.
