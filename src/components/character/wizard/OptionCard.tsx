import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Icon, Text, type IconName } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

interface OptionCardProps {
  title: string;
  summary?: string;
  icon?: IconName;
  selected: boolean;
  onPress: () => void;
  meta?: ReactNode;
  children?: ReactNode;
}

/** Selectable card used by the creation wizard (radio semantics). */
export function OptionCard({ title, summary, icon, selected, onPress, meta, children }: OptionCardProps) {
  const { colors, spacing } = useTheme();
  return (
    <Card
      onPress={onPress}
      tone={selected ? 'accent' : 'default'}
      accessibilityLabel={`${title}${summary ? `. ${summary}` : ''}`}>
      <View style={[styles.row, { gap: spacing.md }]} accessibilityState={{ selected }}>
        {icon ? (
          <View
            style={[styles.icon, { backgroundColor: selected ? colors.accentSoft : colors.surfaceRaised }]}>
            <Icon name={icon} size={24} color={selected ? 'accentStrong' : 'textMuted'} />
          </View>
        ) : null}
        <View style={styles.body}>
          <Text variant="subheading">{title}</Text>
          {summary ? (
            <Text variant="caption" color="textMuted">
              {summary}
            </Text>
          ) : null}
          {meta ? <View style={styles.meta}>{meta}</View> : null}
        </View>
        <Icon
          name={selected ? 'check-circle' : 'circle-outline'}
          color={selected ? 'accentStrong' : 'textSubtle'}
        />
      </View>
      {selected && children ? (
        <View style={{ marginTop: spacing.md, gap: spacing.md }}>{children}</View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
});
