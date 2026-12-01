# Modelo de datos

```mermaid
erDiagram
  auth_users ||--|| profiles : "trigger on signup"
  profiles ||--o{ characters : owns
  profiles ||--o{ campaigns : "gm_id"
  campaigns ||--o{ campaign_members : has
  profiles ||--o{ campaign_members : joins
  characters |o--o| campaign_members : "seated (unique)"
  campaigns ||--|| gm_notes : has
  campaigns ||--o{ gm_entries : "cuaderno"
  campaigns ||--o{ session_logs : "diario"
  characters ||--o| character_notes : "notas privadas"
  campaigns ||--o{ event_log : records
  campaigns ||--o{ dice_rolls : shares
  compendium_translations }o--|| profiles : "created_by"
```

Migraciones (`supabase/migrations/`, en orden):

| Fichero                          | Contenido                                                                                                            |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `…100000_core_schema`            | `profiles` (+ trigger de alta), `characters`, `campaigns`, `campaign_members`, `generate_invite_code()`              |
| `…100100_access_helpers_and_rls` | Funciones `SECURITY DEFINER` de acceso, `GRANT` por columnas, RLS de las tablas base                                 |
| `…100200_log_notes_dice`         | `event_log` + trigger de registro de cambios, `gm_notes`, `dice_rolls`                                               |
| `…100300_campaign_rpcs`          | `create_campaign`, `preview_campaign`, `join_campaign`, `leave_campaign`, `remove_member`, `regenerate_invite_code`  |
| `…100400_character_state_rpcs`   | `adjust_hp`, `set_hp`, `set_condition`, `remove_condition`, `set_resources` + helpers jsonb de condiciones           |
| `…100500_combat`                 | `encounters`, `combatants`, `npc_secrets`, estado público de PNJ y todas las RPC de iniciativa                       |
| `…100600_realtime`               | Publicación `supabase_realtime` y `REPLICA IDENTITY FULL`                                                            |
| `…100000_player_end_turn` (2.1)  | `end_my_turn` para el jugador (borrada en la 2.2.1)                                                                  |
| `…120000_reference_mode` (2.2)   | Edición total del GM, `tg_guard_progress`, `award_xp`, pestañas de `gm_notes`, tabla `gm_entries` (cuaderno)         |
| `…130000_v2_2_1`                 | Borra el combate (`encounters`, `combatants`, `npc_secrets` y sus RPC); nivel solo del GM; `compendium_translations` |
| `…02100000_v2_3_0` (2.3)         | `character_notes` (sale la columna `characters.notes`), `session_logs`, `give_loot`, `keep_alive`, `owns_character`  |

## Tablas

**characters** — solo base y estado vivo. Columnas JSON validadas con `jsonb_typeof` y tamaño máximo; formas exactas en `src/rules/schemas.ts` (Zod).

| Grupo                  | Columnas                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Construcción           | `name, level (1–20), experience, ancestry_id, heritage_id, background_id, class_id, key_ability, ability_boosts, skill_ranks, lores, rank_overrides, hp_max_bonus, focus_max` |
| Estado vivo (solo RPC) | `hp_current, hp_temp, dying (0–4), wounded (0–3), hero_points (0–3), focus_points (0–3), conditions`                                                                          |
| Contenido              | `shield_raised, spell_slots_used, spells, currency, inventory, feats, actions, details, notes`                                                                                |

**campaign_members** — PK `(campaign_id, user_id)`, `role ∈ {gm, player}`, `character_id` **único** (un personaje se sienta en una mesa a la vez) y un único GM por partida.

**gm_entries** — cuaderno del máster: `tab`, `title`, `body`, `ref` (entrada del compendio enlazada) y `shared` (visible para los jugadores de la mesa).

**character_notes** — notas privadas de un personaje (PK `character_id`). Solo escribe el dueño; leen el dueño y el GM de la mesa donde está sentado. Antes eran `characters.notes`, que podía leer toda la mesa.

**session_logs** — diario de sesión: `session_no`, `played_on`, `title`, `body`. Lo escribe el GM y lo leen todos los miembros.

**compendium_translations** — caché compartida de traducciones automáticas: PK `(kind, entry_id, lang)`, `data` (Markdown traducido), `chars` (para los cupos), `created_by`. Todos los usuarios autenticados la leen; solo escribe la Edge Function `translate` con la clave secreta.

El combate (encuentros, combatientes y secretos de PNJ) existió hasta la 2.2.0 y se borró en la 2.2.1.

## Matriz de permisos (RLS + GRANT)

| Tabla             | Lee                                | Escribe directamente                                   | Vía RPC                                            |
| ----------------- | ---------------------------------- | ------------------------------------------------------ | -------------------------------------------------- |
| profiles          | uno mismo y quien comparte mesa    | `display_name, locale` propios                         | —                                                  |
| characters        | dueño y miembros de su mesa        | dueño, columnas de construcción y contenido            | PG/condiciones/recursos: dueño **o GM de su mesa** |
| campaigns         | miembros                           | GM: `name, description, share_dice_by_default`; borrar | crear, código                                      |
| campaign_members  | miembros                           | —                                                      | unirse, salir, retirar                             |
| gm_notes          | GM                                 | GM (`body`, `tabs`)                                    | —                                                  |
| gm_entries        | GM; jugadores, solo compartidas    | GM                                                     | —                                                  |
| compendium_trans. | cualquier usuario autenticado      | — (solo la Edge Function, con clave secreta)           | —                                                  |
| event_log         | GM                                 | — (solo triggers/RPC)                                  | —                                                  |
| dice_rolls        | miembros; secretas solo autor y GM | miembros, como sí mismos                               | —                                                  |

- **Sin recursión**: las políticas nunca consultan otra tabla con RLS; llaman a `is_campaign_member`, `is_campaign_gm`, `can_read_character`, `can_edit_character_state`, `shares_campaign_with` (todas `SECURITY DEFINER`, `STABLE`, `search_path = ''`, sólo responden sobre `auth.uid()`).
- **Sin mass assignment**: `REVOKE ALL` y luego `GRANT` columna a columna. Ni `owner_id`, ni `gm_id`, ni ids, ni timestamps, ni el estado de combate son escribibles por el cliente.
- Las funciones internas tienen `EXECUTE` revocado para `anon` y `authenticated`.
- Errores de negocio: `raise exception 'ricota:<código>'`, traducidos en el cliente (`src/lib/errors.ts`).

## Automatismos de reglas en el servidor

- Caer a 0 PG ⇒ moribundo = 1 + herido (máx. 4). Curarse desde 0 estando moribundo ⇒ moribundo 0 y herido +1.
- Botín: `give_loot(campaign, character, items, currency)` (solo GM, personaje sentado en esa mesa) añade objetos al inventario y suma monedas con `FOR UPDATE`, valida forma y rangos y lo registra en `event_log` (`loot_given`).
- `keep_alive()` (también para `anon`): lee una fila y devuelve `true`; la usa el workflow que evita la pausa del plan gratis.
- Nivel y experiencia: solo el GM de la mesa del personaje (trigger `tg_guard_progress`, error `ricota:gm_only_progress`). Un personaje sin partida no puede subir de nivel: se une a una mesa y el máster reparte la experiencia. `award_xp(campaign, amount, ids?)` suma PX y sube de nivel cada 1000 (máx. 20, sin bajar de 0 ni de nivel) y lo registra en `event_log`.

## Tests de integración

`supabase/tests/10_rls_and_rpcs.test.sql` `30_reference_mode.test.sql` y `40_v2_3.test.sql` (95 aserciones en total) sobre el seed: alcance de lectura, protección de columnas, CHECK, RPC de PG y condiciones (GM vs. jugador), unirse/salir, dados secretos, borrado de personajes, edición del GM, nivel/PX solo del GM (también fuera de partida), `award_xp`, cuaderno compartido la caché de traducciones (se lee, no se escribe desde el cliente), notas privadas (otro jugador de la misma mesa no las ve; el GM las lee pero no las cambia), diario y botín.
