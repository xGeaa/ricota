import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { Combatant, Encounter } from '@/features/combat/api';
import { haptic } from '@/lib/haptics';
import { toast } from '@/stores/feedback';

/** Notifies the player (toast + haptics) when their character's turn starts. */
export function useTurnAlerts(
  encounter: Encounter | null | undefined,
  combatants: Combatant[] | undefined,
  myCharacterIds: string[],
) {
  const { t } = useTranslation();
  const last = useRef<string | null>(null);
  const currentId = encounter?.current_combatant_id ?? null;

  useEffect(() => {
    if (!currentId || currentId === last.current) return;
    const first = last.current === null;
    last.current = currentId;
    if (first) return;
    const current = combatants?.find((c) => c.id === currentId);
    if (!current) return;
    if (current.character_id && myCharacterIds.includes(current.character_id)) {
      haptic('heavy');
      toast(t('combat.yourTurn'), {
        tone: 'turn',
        description: t('combat.yourTurnHint', { round: encounter?.round ?? 1 }),
        durationMs: 5000,
      });
    } else {
      haptic('select');
    }
  }, [currentId, combatants, myCharacterIds, encounter?.round, t]);
}
