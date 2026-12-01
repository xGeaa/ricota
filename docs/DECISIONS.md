# Decisiones técnicas

Registro breve de decisiones tomadas sin consulta, con su motivo.

### Plataforma

1. **Expo SDK 58 (estable a nov. 2026)**, RN 0.88, React 19.3, expo-router 58. Es la versión que soporta Expo Go hoy. Versiones de dependencias nativas fijadas con `expo install`.
2. **Un solo paquete**, sin monorepo. Ya no hay API propia que comparta tipos con la app (la v1 tenía Express); los tipos de BD se generan dentro de `src/lib`. Menos fricción con Metro y pnpm (`node-linker=hoisted`, recomendado por Expo).
3. **Sin servidor propio ni Edge Functions.** Todo lo que requiere atomicidad o permisos especiales son funciones Postgres (RPC) con comprobación de rol. La v1 (Express) queda etiquetada como `v1-express`.
4. **Sesión en `expo-sqlite/localStorage`** (guía oficial de Expo + Supabase) en nativo y `localStorage` en web; refresco de token sólo en primer plano; flujo **PKCE** para recuperar contraseña con deep link `ricota://reset-password`.
5. **Web en modo `single` (SPA)**, sin SSR: la app depende de sesión local y websockets.
6. **`typedRoutes` desactivado** para que `tsc` en CI no dependa de tipos generados al arrancar Metro. **React Compiler activado**; por eso Reanimated usa `.get()/.set()` en lugar de `.value`.

### Enfoque: consulta y notas, no simulación

0. **La app no dirige la partida.** Desde la 2.2 Ricota es un compañero de consulta: compendio, fichas y notas. Se quitó el combate (iniciativa, turnos, enemigos en mesa) y en la 2.2.1 se borraron sus tablas y funciones. Los dados quedan como un apartado opcional.
   0b. **El máster manda en su mesa.** Puede editar todas las fichas sentadas en su partida (RLS con `can_edit_character_state`). El nivel y la experiencia solo los cambia el máster de la mesa (trigger `tg_guard_progress`, RPC `award_xp`), también para personajes fuera de partida: así nadie se sube de nivel por su cuenta.
   0c. **Experiencia oficial**: 1000 PX por nivel, el resto se conserva. Cuando el máster sube el nivel, el jugador completa después las elecciones de ese nivel (`details.choicesLevel` guarda el último nivel completado).
   0e. **Español en dos capas.** Términos fijos traducidos en la app (rasgos, daño, etiquetas…) y, para las descripciones, traducción automática con DeepL bajo demanda desde una Edge Function, con caché compartida en la base de datos, glosario de términos oficiales y cupos mensuales. No existe una traducción abierta del compendio que se pueda redistribuir, y traducir las ≈23.000 entradas por adelantado gastaría el cupo gratuito de varios años; bajo demanda solo se traduce lo que la mesa consulta. El original siempre está a un toque.
   0f. **Sin conexión.** Un service worker (`public/sw.js`) guarda la app y cada página del compendio que abres (stale-while-revalidate); las páginas siempre se piden primero a la red para recibir las actualizaciones. Con la app abierta, al volver a ella (y cada 30 min) se compara el `index.html` publicado con los bundles cargados: los nombres llevan el hash del contenido, así que si falta alguno hay versión nueva y se ofrece «Actualizar» (recarga). No hay número de versión que mantener a mano (`src/lib/appUpdate.ts`).
   0g. **Novedades y favoritos en el dispositivo.** Las notas de versión viven en `src/features/changelog/notes.ts` y se muestran una vez por versión (`lastSeenVersion` en ajustes). Los favoritos del compendio se guardan en local: son personales y no merecen una tabla.
   0h. **Notas privadas en su propia tabla.** RLS filtra filas, no columnas, y la ficha entera la lee toda la mesa; por eso las notas salieron de `characters` a `character_notes`, con su propia política: dueño y GM. El GM solo las lee, para que nadie haga trampas fuera de rol pero las notas sigan siendo del jugador.
   0i. **Botín por RPC.** El GM ya puede editar fichas, pero `give_loot` añade objetos y monedas de forma atómica (sin pisar lo que el jugador cambie a la vez) y deja constancia en el registro.
   0j. **Búsqueda en español sin traducir el índice.** Un diccionario de nombres en español de lo más usado (acciones, conjuros comunes, equipo) y otro de palabras sueltas (dragón → dragon, rojo → red…) que se aplican en el cliente al buscar; así no hace falta traducir 23.000 nombres ni gastar cupo de DeepL. Son alias de búsqueda redactados para la app, no la traducción oficial.
   0k. **Mantener vivo el plan gratis** con un workflow de GitHub Actions que llama a `keep_alive()` cada tres días, y opcionalmente guarda una copia cifrada con gpg (el plan gratis no tiene copias automáticas).
   0d. **Compendio estático.** Unas 23.000 entradas (≈26 MB) en ficheros JSON junto a la web: un índice compacto por tipo para buscar y filtrar, y trozos con las entradas completas que se piden al abrir una. Es gratis, rápido, funciona con caché del navegador y no carga Supabase. Las apps nativas leen los mismos ficheros de la web publicada (`EXPO_PUBLIC_COMPENDIUM_URL` para cambiarlo).

### Datos y reglas

7. **Valores derivados nunca se guardan.** Se persisten elecciones (bonos por fuente y nivel, rangos de habilidad, inventario) y estado vivo. `computeSheet()` deriva el resto.
8. **Atributos como puntuaciones con regla de bonos clásica** (+2 bajo 18, +1 desde 18) y se muestra el modificador grande. Es numéricamente equivalente al sistema del Remaster.
9. **Progresiones de clase genéricas por subclase** (clérigo enclaustrado, monje Reflejos→Voluntad…). Cualquier rango puede corregirse por personaje en _Perfil → Ajustes de reglas_, así que una tabla imperfecta nunca bloquea la partida.
10. **Catálogo y compendio con el texto abierto de PF2e.** Todo sale de los datos del sistema PF2e de Foundry VTT, filtrando a lo publicado bajo ORC u OGL 1.0a, que permiten reproducir ese contenido con atribución. El HTML de Foundry (con sus enlaces `@UUID`, `@Check`, `@Damage`, `@Template`…) se convierte a un Markdown mínimo con enlaces entre entradas. El contenido queda en inglés, como en los libros; la interfaz sigue traducida. Se pueden escribir dotes, conjuros y objetos personalizados (homebrew).
    10b. **Modo libre de creación.** Un interruptor del asistente desactiva las comprobaciones (herencia, bonos, habilidades, dotes, presupuesto) y añade ajustes manuales de atributos (`ability_boosts.manual`), editables después en el perfil. Se marca en `details.freeMode`. Sirve para conversiones, reglas de la casa y ascendencias o libros que aún no estén en el catálogo.
    10c. **Opciones de clase con efectos declarados a mano.** La lista sale del importador; sus efectos mecánicos (habilidades entrenadas, tradición del linaje, atributo clave de cada especialidad del pícaro, armadura media del rufián, progresión del sacerdote guerrero) se aplican en `src/rules/data/classOptions.ts`. Se guardan en `details.options`, sin migración.
11. **Descripciones de condiciones redactadas desde cero** y efectos mecánicos codificados (`selectors`, tipo, valor) para aplicar penalizadores con apilamiento PF2e real (solo el peor por tipo; los sin tipo se suman). Enlaces a AoN con IDs verificados.
12. **Una mesa por personaje** (`character_id` único en miembros). Simplifica permisos del GM y evita que un PG cambie en dos partidas.
13. _(Hasta la 2.2.0)_ **Enemigos en dos tablas**: `combatants` (visible para la mesa, con `health_status` derivado) y `npc_secrets` (solo GM). Así RLS filtra columnas sensibles sin vistas, y Realtime sigue funcionando (no emite cambios de vistas).
14. **Dados calculados en el cliente** con `expo-crypto` (CSPRNG) y guardados como historial. Es un juego entre amigos: se prioriza que funcione sin conexión; el servidor valida forma y rangos, no la aleatoriedad.
15. **Códigos de invitación** de 6 caracteres sin glifos ambiguos (I, O, 0, 1) con entropía de `gen_random_uuid()`.

### Tiempo real y conflictos

16. **LWW por columna** para la ficha (el PATCH lleva solo lo cambiado) y **operaciones atómicas por delta** para PG. Las condiciones se insertan/sustituyen por id dentro de la RPC con `FOR UPDATE`.
17. _(Hasta la 2.2.0)_ **Un evento de «toque» del encuentro** por cada RPC de combate como señal única de reconciliación, en lugar de depender de DELETE/visibilidad en Realtime.
18. **Sin polling**: reconciliación solo al reconectar, volver a primer plano o recuperar red.

### UX y diseño

19. **Paleta** carbón/pergamino con acento ámbar. Pares de texto medidos con WCAG: mínimo 4,9:1 en ambos temas (se oscureció `accentStrong` del tema claro de 2,9 a 6,6). Tipografía **Cinzel** (títulos) + **Inter** (datos), cargadas con `expo-font` por peso.
20. **Un solo set de iconos**: Material Community Icons (`@expo/vector-icons`), que incluye dados d4–d20, armas y escudos.
21. **Diálogos y toasts propios** (`confirm()` basado en promesas) en todas las plataformas; nunca `alert/confirm/prompt`.
22. **BottomSheet con PanResponder + Reanimated** en vez de la API de gestos de RNGH 3 (recién reescrita): misma experiencia y menos riesgo de incompatibilidad entre plataformas.
23. **Objetivo táctil ≥ 48 pt**; botones ±1/±5 grandes para usar a una mano en combate; tablet con dos columnas en ficha y cuadrícula en la mesa del GM.

### Calidad

24. **Tests de BD sin Docker**: `scripts/test-db.sh` aplica un _shim_ mínimo de Supabase (roles, `auth.uid()`, publicación) sobre Postgres puro. CI lo ejecuta con un servicio `postgres:16`.
25. **Tipos generados** por `scripts/gen-types.mjs` (introspección del catálogo, mismo formato que `supabase gen types`) además del comando oficial de la CLI.
26. **Chequeo de i18n en CI** (`scripts/check-i18n.mjs`): toda clave `t('…')` existe en ES y EN y ambos idiomas tienen las mismas claves.
