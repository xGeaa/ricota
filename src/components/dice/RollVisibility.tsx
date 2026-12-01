import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Segmented, Text } from '@/components/ui';
import type { RollVisibility } from '@/features/dice/api';
import { useSettings } from '@/stores/settings';

/** Who sees the roll; only offered inside a campaign. */
export function VisibilityPicker({
  value,
  onChange,
  isGm,
}: {
  value: RollVisibility;
  onChange: (v: RollVisibility) => void;
  isGm?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: 4 }}>
      <Segmented
        label={t('dice.visibility.label')}
        value={value}
        onChange={onChange}
        options={[
          { value: 'table', label: t('dice.visibility.table'), icon: 'account-group-outline' },
          {
            value: 'gm',
            label: isGm ? t('dice.visibility.secretGm') : t('dice.visibility.gm'),
            icon: 'eye-off-outline',
          },
          { value: 'me', label: t('dice.visibility.me'), icon: 'cellphone' },
        ]}
      />
      <Text variant="caption" color="textMuted">
        {t(`dice.visibility.hint.${value === 'gm' && isGm ? 'secretGm' : value}`)}
      </Text>
    </View>
  );
}

export const useDefaultVisibility = (): RollVisibility =>
  useSettings((s) => (s.shareRollsByDefault ? 'table' : 'me'));
