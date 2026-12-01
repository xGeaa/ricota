# Arquitectura

```mermaid
flowchart LR
  subgraph Device["Dispositivo (iOS · Android · Web)"]
    UI["Pantallas expo-router<br/>+ sistema de diseño"]
    Rules["src/rules<br/>motor PF2e puro"]
    TQ["TanStack Query<br/>caché de servidor"]
    ZS["Zustand<br/>UI, ajustes, toasts, conexión"]
    RT["useRealtimeChannel<br/>reconexión + reconciliación"]
    UI --> Rules
    UI --> TQ
    UI --> ZS
    RT --> TQ
  end
  subgraph Supabase
    Auth["Auth (email, PKCE)"]
    REST["PostgREST<br/>tablas + RPC"]
    PG[("Postgres<br/>RLS · CHECK · triggers")]
    RTS["Realtime<br/>postgres_changes"]
    REST --> PG
    PG --> RTS
  end
  TQ -- "select / update por columnas" --> REST
  TQ -- "RPC atómicas (PG, condiciones, combate)" --> REST
  RT <-- "websocket filtrado por RLS" --> RTS
  UI -- "sesión persistente + refresco" --> Auth
```

## Capas

| Capa             | Responsabilidad                                                                                                                                                                                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/rules`      | Funciones puras: atributos desde bonos, competencia (rango × 2 + nivel), CA, salvaciones, golpes con MAP, impedimenta, apilamiento de modificadores (status/circunstancia/objeto), condiciones e implicadas, espacios de conjuro, plan de subida de nivel, dados y grados de éxito. Sin React ni red: 100 % testeable. |
| `src/features`   | Hooks de datos con TanStack Query. Un fichero por dominio. Las mutaciones de ficha son optimistas.                                                                                                                                                                                                                     |
| `src/components` | `ui/` es el sistema de diseño (tokens → componentes). El resto son componentes de dominio que solo componen `ui/`.                                                                                                                                                                                                     |
| `src/app`        | Rutas. Grupos protegidos con `Stack.Protected` según haya sesión.                                                                                                                                                                                                                                                      |
| `supabase/`      | Esquema, RLS, RPC y triggers. Es la fuente de verdad de permisos y de las operaciones atómicas.                                                                                                                                                                                                                        |

## Valores derivados

La base de datos guarda **solo decisiones y estado vivo**: elecciones de bonos (`ability_boosts`), rangos elegidos (`skill_ranks`), inventario, PG actuales, condiciones… Todo lo demás (puntuaciones, modificadores, CA, salvaciones, CD, ataques, PG máximos, impedimenta) lo calcula `computeSheet()` en cada render (memoizado por fila). Ningún número derivado se duplica en la base.

## Tiempo real

- Un canal por partida abierta (`campaign:<id>`) con `postgres_changes` sobre `characters` (filtro `id=in.(…)`), `campaign_members`, `campaigns`, `gm_entries`, `dice_rolls` y, solo para el GM, `gm_notes` y `event_log`. Realtime aplica RLS por suscriptor: un jugador solo recibe las entradas del cuaderno que el máster comparte.
- El compendio no usa Supabase: son ficheros estáticos (`public/pf2e-data/v1`) que `features/compendium/api.ts` descarga bajo demanda y guarda en la caché de TanStack Query.
- Un canal por ficha abierta (`character:<id>`) para sincronizar entre dispositivos del mismo jugador.
- Las filas de personaje se escriben directamente en la caché (`putCharacter`) y disparan un destello dorado en la tarjeta. Las tablas estructurales invalidan sus queries.
- **Reconexión**: el cliente de Supabase reintenta solo; `useRealtimeChannel` refleja el estado (`connecting / live / reconnecting / offline`) en un indicador y, al volver a `SUBSCRIBED`, al pasar la app a primer plano o al recuperar red, invalida las queries del canal (reconciliación). Si el canal no está sano en primer plano, se reconstruye. No hay polling.
- **Sin conexión**: NetInfo alimenta `onlineManager` de TanStack Query (las mutaciones esperan) y un banner global.

## Actualizaciones optimistas y conflictos

- Edición de ficha (`useUpdateCharacter`): se envían **solo las columnas cambiadas** → last-write-wins **por columna**. Dos personas editando partes distintas no se pisan. `onMutate` aplica el cambio en todas las cachés; `onError` restaura la instantánea (o, si hay otras mutaciones en vuelo, re-consulta).
- Estado de combate (`useCharacterState`): siempre vía RPC con `SELECT … FOR UPDATE`. El daño y la curación son **deltas atómicos** (`adjust_hp`), así que el golpe del GM y la curación del jugador se componen en vez de sobrescribirse. La predicción local (`rules/hp.ts`) replica exactamente `apply_hp` (PG temporales primero, moribundo/herido al cruzar 0) y tiene tests en ambos lados.
- Mientras un personaje tiene mutaciones propias en vuelo, se ignoran los eventos realtime de esa fila para evitar parpadeos; la respuesta del servidor de la última mutación es la que queda.

## Navegación

```
/(auth)/sign-in · sign-up · forgot-password
/reset-password                 (deep link ricota://reset-password?code=…)
/(app)/(tabs)/  index (personajes) · campaigns · dice · settings
/(app)/character/new            asistente
/(app)/character/[id]           ficha
/(app)/character/[id]/level-up  subida de nivel (modal a pantalla completa)
/(app)/campaign/new · join?code=
/(app)/campaign/[id]            panel GM o vista de jugador
/(app)/campaign/[id]/sheet/[characterId]
```

## Sistema de diseño

Tokens en `src/theme/tokens.ts` (color por tema, espaciado, radios, tipografía Cinzel + Inter, sombras, movimiento). Componentes: `Button`, `IconButton`, `Card` (con destello), `Chip`, `StatBadge`, `ProgressBar` (animada, color por salud), `Tabs` (indicador animado), `Modal`, `BottomSheet` (arrastrar para cerrar), `Toast`/`confirm()` (sustituyen `alert`/`confirm` en todas las plataformas), `EmptyState` (ilustración SVG), `Skeleton`, `TextField`, `Stepper`, `Segmented`, `Toggle`, `Screen`. Todas las animaciones respetan «reducir movimiento» del sistema y de la app.
