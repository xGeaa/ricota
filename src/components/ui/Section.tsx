import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Text } from './Text';

interface SectionProps extends PropsWithChildren {
  title: string;
  /** Right-aligned control in the header (e.g. "Add" button). */
  action?: ReactNode;
  caption?: string;
}

/** Section header with the ornamental gold rule used across the app. */
export function Section({ title, action, caption, children }: SectionProps) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <View style={[styles.diamond, { borderColor: colors.accent }]} />
          <Text variant="overline" color="accentStrong" uppercase accessibilityRole="header">
            {title}
          </Text>
          <View style={[styles.rule, { backgroundColor: colors.border }]} />
        </View>
        {action}
      </View>
      {caption ? (
        <Text variant="caption" color="textMuted">
          {caption}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  diamond: { width: 8, height: 8, borderWidth: 1.5, transform: [{ rotate: '45deg' }] },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
});
