import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui';
import type { CompendiumKind } from '@/features/compendium/types';

import { InlineEntry } from './InlineEntry';

/** "Read the description" toggle for sheet entries picked from the compendium. */
export function RulesText({ kind, id }: { kind: CompendiumKind; id: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Button
        variant="ghost"
        icon={open ? 'book-open-variant' : 'book-outline'}
        label={open ? t('compendium.hideRules') : t('compendium.showRules')}
        onPress={() => setOpen((o) => !o)}
      />
      {open ? <InlineEntry kind={kind} id={id} /> : null}
    </View>
  );
}
