/**
 * Display names for rules data. The tables carry English names; a translation
 * in rules.<table>.<id> wins when the active language has one.
 */
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { ancestryById, heritageById } from '@/rules/data/ancestries';
import { backgroundById } from '@/rules/data/backgrounds';
import { classOptionById } from '@/rules/data/classOptions';

export function ruleNames(t: TFunction) {
  return {
    ancestry: (id: string | null | undefined) =>
      id ? t(`rules.ancestries.${id}.name`, { defaultValue: ancestryById(id)?.name ?? id }) : '',
    ancestrySummary: (id: string) => t(`rules.ancestries.${id}.summary`, { defaultValue: '' }),
    heritage: (id: string | null | undefined) =>
      id ? t(`rules.heritages.${id}`, { defaultValue: heritageById(id)?.name ?? id }) : '',
    background: (id: string | null | undefined) =>
      id ? t(`rules.backgrounds.${id}`, { defaultValue: backgroundById(id)?.name ?? id }) : '',
    lore: (id: string, fallback: string) => t(`rules.lores.${id}`, { defaultValue: fallback }),
    option: (id: string | null | undefined) =>
      id ? t(`rules.options.${id}`, { defaultValue: classOptionById(id)?.name ?? id }) : '',
    rarity: (rarity: string) => t(`rules.rarity.${rarity}`),
  };
}

export const useRuleNames = () => {
  const { t } = useTranslation();
  return ruleNames(t);
};
