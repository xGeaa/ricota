# Decisiones técnicas

Registro breve de decisiones tomadas sin consulta, con su motivo.

### Plataforma

1. **Expo SDK 58 (estable a nov. 2026)**, RN 0.88, React 19.3, expo-router 58. Es la versión que soporta Expo Go hoy. Versiones de dependencias nativas fijadas con `expo install`.
2. **Un solo paquete**, sin monorepo. Ya no hay API propia que comparta tipos con la app (la v1 tenía Express); los tipos de BD se generan dentro de `src/lib`. Menos fricción con Metro y pnpm (`node-linker=hoisted`, recomendado por Expo).
3. **Sin servidor propio ni Edge Functions.** Todo lo que requiere atomicidad o permisos especiales son funciones Postgres (RPC) con comprobación de rol. La v1 (Express) queda etiquetada como `v1-express`.
4. **Sesión en `expo-sqlite/localStorage`** (guía oficial de Expo + Supabase) en nativo y `localStorage` en web; refresco de token sólo en primer plano; flujo **PKCE** para recuperar contraseña con deep link `ricota://reset-password`.
5. **Web en modo `single` (SPA)**, sin SSR: la app depende de sesión local y websockets.
6. **`typedRoutes` desactivado** para que `tsc` en CI no dependa de tipos generados al arrancar Metro. **React Compiler activado**; por eso Reanimated usa `.get()/.set()` en lugar de `.value`.

### Datos y reglas

7. **Valores derivados nunca se guardan.** Se persisten elecciones (bonos por fuente y nivel, rangos de habilidad, inventario) y estado vivo. `computeSheet()` deriva el resto.
8. **Atributos como puntuaciones con regla de bonos clásica** (+2 bajo 18, +1 desde 18) y se muestra el modificador grande. Es numéricamente equivalente al sistema del Remaster.
9. **Progresiones de clase genéricas por subclase** (clérigo enclaustrado, monje Reflejos→Voluntad…). Cualquier rango puede corregirse por personaje en _Perfil → Ajustes de reglas_, así que una tabla imperfecta nunca bloquea la partida.
10. **Catálogo generado con mecánicas, sin texto de reglas.** Ascendencias, herencias, trasfondos, dotes, opciones de clase y equipo básico se importan de los datos abiertos del sistema PF2e de Foundry VTT (`scripts/import-pf2e.mjs`) guardando solo nombre, números, rasgos, requisitos y rareza. Las descripciones se leen en Archives of Nethys con un toque. Las dotes y el equipo (≈650 KB) se cargan bajo demanda con `import()` dinámico, en trozos aparte, para no engordar el arranque. Los conjuros siguen siendo texto libre. Se pueden escribir dotes personalizadas (homebrew).
    10b. **Modo libre de creación.** Un interruptor del asistente desactiva las comprobaciones (herencia, bonos, habilidades, dotes, presupuesto) y añade ajustes manuales de atributos (`ability_boosts.manual`), editables después en el perfil. Se marca en `details.freeMode`. Sirve para conversiones, reglas de la casa y ascendencias o libros que aún no estén en el catálogo.
    10c. **Opciones de clase con efectos declarados a mano.** La lista sale del importador; sus efectos mecánicos (habilidades entrenadas, tradición del linaje, atributo clave de cada especialidad del pícaro, armadura media del rufián, progresión del sacerdote guerrero) se aplican en `src/rules/data/classOptions.ts`. Se guardan en `details.options`, sin migración.
11. **Descripciones de condiciones redactadas desde cero** y efectos mecánicos codificados (`selectors`, tipo, valor) para aplicar penalizadores con apilamiento PF2e real (solo el peor por tipo; los sin tipo se suman). Enlaces a AoN con IDs verificados.
12. **Una mesa por personaje** (`character_id` único en miembros). Simplifica permisos del GM y evita que un PG cambie en dos partidas.
13. **Enemigos en dos tablas**: `combatants` (visible para la mesa, con `health_status` derivado) y `npc_secrets` (solo GM). Así RLS filtra columnas sensibles sin vistas, y Realtime sigue funcionando (no emite cambios de vistas).
14. **Dados calculados en el cliente** con `expo-crypto` (CSPRNG) y guardados como historial. Es un juego entre amigos: se prioriza que funcione sin conexión; el servidor valida forma y rangos, no la aleatoriedad.
15. **Códigos de invitación** de 6 caracteres sin glifos ambiguos (I, O, 0, 1) con entropía de `gen_random_uuid()`.

### Tiempo real y conflictos

16. **LWW por columna** para la ficha (el PATCH lleva solo lo cambiado) y **operaciones atómicas por delta** para PG. Las condiciones se insertan/sustituyen por id dentro de la RPC con `FOR UPDATE`.
17. **Un evento de «toque» del encuentro** por cada RPC de combate como señal única de reconciliación, en lugar de depender de DELETE/visibilidad en Realtime.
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
