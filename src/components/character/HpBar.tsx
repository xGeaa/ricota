import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icon, ProgressBar, Text } from '@/components/ui';

interface HpBarProps {
  current: number;
  max: number;
  temp?: number;
  dying?: number;
  compact?: boolean;
}

export function HpBar({ current, max, temp = 0, dying = 0, compact }: HpBarProps) {
  const { t } = useTranslation();
  const label = t('sheet.hpValue', { current, max }) + (temp ? ` (+${temp} ${t('sheet.tempShort')})` : '');
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row}>
        <Icon name="heart" size={compact ? 14 : 16} color={current === 0 ? 'danger' : 'hpHigh'} />
        <Text variant={compact ? 'caption' : 'label'} style={styles.flex} numberOfLines={1}>
          {label}
        </Text>
        {dying > 0 ? (
          <Text variant="caption" color="danger">
            {t('sheet.dyingValue', { value: dying })}
          </Text>
        ) : null}
      </View>
      <ProgressBar
        value={current}
        max={max}
        extra={temp}
        health
        height={compact ? 6 : 10}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
});
