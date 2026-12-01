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
  campaigns ||--o{ encounters : runs
  encounters ||--o{ combatants : orders
  characters |o--o{ combatants : "kind = pc"
  combatants ||--o| npc_secrets : "kind = npc"
  campaigns ||--o{ event_log : records
  campaigns ||--o{ dice_rolls : shares
```

Migraciones (`supabase/migrations/`, en orden):

| Fichero                          | Contenido                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `…100000_core_schema`            | `profiles` (+ trigger de alta), `characters`, `campaigns`, `campaign_members`, `generate_invite_code()`             |
| `…100100_access_helpers_and_rls` | Funciones `SECURITY DEFINER` de acceso, `GRANT` por columnas, RLS de las tablas base                                |
| `…100200_log_notes_dice`         | `event_log` + trigger de registro de cambios, `gm_notes`, `dice_rolls`                                              |
| `…100300_campaign_rpcs`          | `create_campaign`, `preview_campaign`, `join_campaign`, `leave_campaign`, `remove_member`, `regenerate_invite_code` |
| `…100400_character_state_rpcs`   | `adjust_hp`, `set_hp`, `set_condition`, `remove_condition`, `set_resources` + helpers jsonb de condiciones          |
| `…100500_combat`                 | `encounters`, `combatants`, `npc_secrets`, estado público de PNJ y todas las RPC de iniciativa                      |
| `…100600_realtime`               | Publicación `supabase_realtime` y `REPLICA IDENTITY FULL`                                                           |

## Tablas

**characters** — solo base y estado vivo. Columnas JSON validadas con `jsonb_typeof` y tamaño máximo; formas exactas en `src/rules/schemas.ts` (Zod).

| Grupo                  | Columnas                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Construcción           | `name, level (1–20), experience, ancestry_id, heritage_id, background_id, class_id, key_ability, ability_boosts, skill_ranks, lores, rank_overrides, hp_max_bonus, focus_max` |
| Estado vivo (solo RPC) | `hp_current, hp_temp, dying (0–4), wounded (0–3), hero_points (0–3), focus_points (0–3), conditions`                                                                          |
| Contenido              | `shield_raised, spell_slots_used, spells, currency, inventory, feats, actions, details, notes`                                                                                |

**campaign_members** — PK `(campaign_id, user_id)`, `role ∈ {gm, player}`, `character_id` **único** (un personaje se sienta en una mesa a la vez) y un único GM por partida.

**encounters / combatants / npc_secrets** — un encuentro activo por partida (índice parcial). `combatants.position` define el orden; `health_status` de PNJ lo deriva un trigger a partir de `npc_secrets` (o `unknown` si el GM lo oculta).

## Matriz de permisos (RLS + GRANT)

| Tabla            | Lee                                | Escribe directamente                                   | Vía RPC                                                                   |
| ---------------- | ---------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------- |
| profiles         | uno mismo y quien comparte mesa    | `display_name, locale` propios                         | —                                                                         |
| characters       | dueño y miembros de su mesa        | dueño, columnas de construcción y contenido            | PG/condiciones/recursos: dueño **o GM de su mesa**                        |
| campaigns        | miembros                           | GM: `name, description, share_dice_by_default`; borrar | crear, código                                                             |
| campaign_members | miembros                           | —                                                      | unirse, salir, retirar                                                    |
| gm_notes         | GM                                 | GM (`body`)                                            | —                                                                         |
| event_log        | GM                                 | — (solo triggers/RPC)                                  | —                                                                         |
| dice_rolls       | miembros; secretas solo autor y GM | miembros, como sí mismos                               | —                                                                         |
| encounters       | miembros                           | —                                                      | GM                                                                        |
| combatants       | GM; jugadores solo visibles        | —                                                      | GM (iniciativa propia, retrasar y terminar el propio turno: dueño del PJ) |
| npc_secrets      | GM                                 | —                                                      | GM                                                                        |

- **Sin recursión**: las políticas nunca consultan otra tabla con RLS; llaman a `is_campaign_member`, `is_campaign_gm`, `can_read_character`, `can_edit_character_state`, `shares_campaign_with` (todas `SECURITY DEFINER`, `STABLE`, `search_path = ''`, sólo responden sobre `auth.uid()`).
- **Sin mass assignment**: `REVOKE ALL` y luego `GRANT` columna a columna. Ni `owner_id`, ni `gm_id`, ni ids, ni timestamps, ni el estado de combate son escribibles por el cliente.
- Las funciones internas tienen `EXECUTE` revocado para `anon` y `authenticated`.
- Errores de negocio: `raise exception 'ricota:<código>'`, traducidos en el cliente (`src/lib/errors.ts`).

## Automatismos de reglas en el servidor

- Caer a 0 PG ⇒ moribundo = 1 + herido (máx. 4). Curarse desde 0 estando moribundo ⇒ moribundo 0 y herido +1.
- Fin del turno de una criatura ⇒ asustado −1.
- Inicio de ronda ⇒ las condiciones con duración restan una ronda y desaparecen al llegar a 0.
- Empates de iniciativa ⇒ los enemigos actúan antes que los PJ.
- Nivel y experiencia de un personaje sentado: solo el GM (trigger `tg_guard_progress`, error `ricota:gm_only_progress`). `award_xp(campaign, amount, ids?)` suma PX y sube de nivel cada 1000 (máx. 20, sin bajar de 0 ni de nivel) y lo registra en `event_log`.
- (Sin uso desde la 2.2) Avanzar turno (`advance_turn`, interna) lo usan `next_turn` (solo GM) y `end_my_turn` (solo el dueño del personaje que está actuando). Ambos aplican los mismos efectos de fin de turno y de ronda.

## Tests de integración

`supabase/tests/10_rls_and_rpcs.test.sql` (71 aserciones) `20_player_turns.test.sql` (7) y `30_reference_mode.test.sql` (20: edición del GM, nivel/PX solo del GM, `award_xp`, cuaderno compartido) sobre el seed: alcance de lectura, protección de columnas, CHECK, RPC de PG y condiciones (GM vs. jugador), unirse/salir, combate completo con PNJ ocultos y secretos, dados secretos y borrado de personajes.
