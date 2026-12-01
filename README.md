# Ricota

Compañero de mesa para **Pathfinder 2ª edición**. No simula la partida: sirve para **consultar** (un compendio tipo Archives of Nethys dentro de la app), **llevar la ficha** de tu personaje a mano y **tomar notas**. Las tiradas y los combates se hacen en la mesa.

- **Compendio** con el contenido abierto de PF2e: unas 2.300 criaturas con su ficha completa, 2.000 conjuros, 6.500 dotes, 6.000 objetos, ascendencias, herencias, trasfondos, deidades y acciones, con búsqueda, filtros y enlaces entre entradas. Cualquier dote, conjuro u objeto se añade a una ficha con un toque.
- **Fichas** completas con valores derivados calculados (CA, salvaciones, golpes, habilidades, impedimenta…), condiciones que aplican sus penalizadores, y dotes, conjuros y equipo elegidos de la lista con su descripción a mano.
- **Asistente de creación**: 54 ascendencias (tanuki incluido), herencias versátiles, opciones de clase, dotes, equipo inicial con las 15 po y **modo libre**.
- **Nivel y experiencia** con barra (1000 PX por nivel, como en PF2e). En una partida solo el máster da PX y sube niveles; el jugador completa después las elecciones de cada nivel.
- **Cuaderno del máster** con pestañas (PNJ, tramas, misiones, enemigos, lugares, objetos y las que cree), enlaces al bestiario y entradas que puede compartir con los jugadores. El máster puede editar cualquier ficha de su mesa.
- Dados opcionales para tiradas sueltas, compartidas con la mesa o secretas.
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
2. En el primero, entra como `gm@ricota.test` → **Partidas** → «La Cripta de Ámbar» → **Mesa** → _Dar experiencia_. En **Cuaderno**, crea una entrada y márcala como compartida.
3. En el segundo, entra como `ana@ricota.test`: su barra de PX sube al momento y, al cambiar de nivel, aparece _Completar nivel_ en su ficha. La entrada compartida se ve en **Notas**.

Sin seed: crea una cuenta, un personaje y una partida; comparte el código y únete desde otra cuenta eligiendo tu personaje.

## 4. Calidad y tests

```bash
pnpm check          # formato + lint + tipos + i18n + tests unitarios
pnpm test           # Jest: reglas PF2e, asistente, compendio, búsqueda en español (118 tests)
pnpm test:db        # integración SQL: migraciones + RLS + RPC (95 aserciones)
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
  app/            rutas (expo-router): (auth), (app)/(tabs), character, campaign, compendium
  components/     ui/ (sistema de diseño), sheet/, campaign/, compendium/, dice/, character/
  features/       datos: auth, characters, campaigns, compendium, notebook, changelog, dice, realtime
  rules/          motor PF2e puro + datos (ancestries, classes…) + tests
  theme/          tokens y ThemeProvider
  i18n/           i18next + locales es/en + términos fijos de PF2e en español (pf2eTerms)
  lib/            supabase, query client, errores, storage, tipos generados
  stores/         Zustand (ajustes, feedback, conexión, borrador del asistente)
supabase/         migraciones, seed, config, tests SQL, función translate (DeepL)
public/           web: manifest, service worker (sw.js) y el compendio (pf2e-data/)
scripts/          tests de BD, generación de tipos y assets, chequeo i18n
```

## Ampliar los datos de reglas

Clases y condiciones viven en `src/rules/data/*.ts` (solo identificadores y números); sus nombres y descripciones están en `src/i18n/locales/{es,en}.json` bajo `rules.*`. Para añadir una clase: entrada en `classes.ts` + textos en ambos idiomas; `pnpm check:i18n` avisa si falta alguno.

Las tablas pequeñas que usa el asistente (ascendencias, herencias, trasfondos, opciones de clase) se generan con `scripts/import-pf2e.mjs` en `src/rules/data/pf2e/*.json`. El **compendio** (bestiario, conjuros, dotes, objetos, deidades, acciones…) se genera con `scripts/build-compendium.mjs` en `public/pf2e-data/v1/` (≈26 MB en ficheros estáticos que se publican con la web). Los dos scripts leen una copia de los datos abiertos del sistema PF2e de Foundry VTT; las instrucciones están al principio de cada script. Para incorporar un libro nuevo, actualiza esa copia y vuelve a ejecutarlos.

## Traducción al español (opcional)

El texto de reglas del compendio está en inglés. Ricota lo acerca al español en dos capas:

1. **Términos fijos** (`src/i18n/pf2eTerms.ts`): rasgos, tipos de daño, sentidos, rangos, áreas, duraciones, salvaciones, habilidades y etiquetas. Sin coste ni configuración.
2. **Traducción automática bajo demanda** de las descripciones con [DeepL](https://www.deepl.com/pro-api) (el plan Free da 500.000 caracteres al mes). La hace la Edge Function `translate`: comprueba la sesión, mira la caché compartida (`compendium_translations`), traduce con un glosario de términos oficiales, guarda el resultado y lo devuelve. Cada entrada se traduce **una sola vez para todo el mundo**. Tiene un tope mensual global (450.000 caracteres) y por usuario (120.000).

```bash
npx supabase secrets set DEEPL_API_KEY=<tu clave>:fx
npx supabase secrets set COMPENDIUM_URL=https://<tu web>/pf2e-data   # opcional
npx supabase functions deploy translate --use-api
```

Sin clave la app sigue funcionando: muestra el original e indica que la traducción no está activada. Cada usuario puede desactivar la traducción automática en _Ajustes → Compendio_ y siempre puede volver al original con el selector _Español / Original_.

## Que Supabase no se duerma (plan gratis)

Supabase pausa los proyectos gratis tras una semana sin actividad. El workflow `.github/workflows/keep-alive.yml` llama cada tres días a la función `keep_alive()` para evitarlo. Configúralo en GitHub → _Settings → Secrets and variables → Actions_ con dos secretos:

- `SUPABASE_URL`: `https://<ref>.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY`: la misma clave publicable de la app

Opcional, una **copia de seguridad cifrada** de los datos en cada ejecución (se guarda 30 días como _artifact_ del workflow):

- `SUPABASE_DB_URL`: la cadena _Session pooler_ del botón _Connect_ de Supabase (incluye la contraseña de la base de datos; solo va en este secreto)
- `BACKUP_PASSPHRASE`: una contraseña larga para cifrarla

Para abrir una copia: `gpg -d ricota-backup-AAAA-MM-DD.tar.gz.gpg | tar -xz` (pide la contraseña) y se obtienen `public.sql` y `auth.sql` (solo datos; el esquema son las migraciones).

## Licencia y créditos

Pathfinder es marca de Paizo Inc.; Ricota no está afiliada a Paizo. Las descripciones de condiciones son redacción propia y enlazan a [Archives of Nethys](https://2e.aonprd.com/) para el texto completo.

El contenido del compendio (mecánicas y texto de reglas) procede de material publicado por Paizo bajo la [ORC License](https://paizo.com/orclicense) y la [Open Game License 1.0a](https://opengamingfoundation.org/ogl.html), a través de los datos abiertos del [sistema PF2e para Foundry VTT](https://github.com/foundryvtt/pf2e). Solo se incluyen entradas publicadas bajo esas licencias, cada una indica su libro de origen y `public/pf2e-data/v1/NOTICE.txt` recoge el aviso de atribución. Si publicas Ricota fuera de tu grupo, añade también el texto completo de la OGL 1.0a con su sección 15.
