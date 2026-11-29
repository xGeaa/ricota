import type { PropsWithChildren, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';

interface ScreenProps extends PropsWithChildren {
  /** Scrollable content (default). Use false for screens that manage their own lists. */
  scroll?: boolean;
  /** Apply top safe-area padding (screens without a native header). */
  edgeTop?: boolean;
  /** Pinned bottom area (primary action), kept above the keyboard. */
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Max content width for tablets / web. */
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Screen({
  scroll = true,
  edgeTop,
  footer,
  refreshing,
  onRefresh,
  maxWidth = 760,
  contentStyle,
  children,
  testID,
}: ScreenProps) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const horizontal = width > maxWidth + spacing.xxl * 2 ? (width - maxWidth) / 2 : spacing.lg;

  const inner: StyleProp<ViewStyle> = [
    {
      paddingTop: (edgeTop ? insets.top : 0) + spacing.lg,
      paddingHorizontal: horizontal,
      paddingBottom: footer ? spacing.lg : insets.bottom + spacing.xxl,
      gap: spacing.lg,
    },
    contentStyle,
  ];

  return (
    <KeyboardAvoidingView
      testID={testID}
      style={[styles.fill, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      {scroll ? (
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.grow, inner]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={onRefresh}
                tintColor={colors.accent}
                colors={[colors.accent]}
              />
            ) : undefined
          }>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, inner]}>{children}</View>
      )}
      {footer ? (
        <View
          style={[
            styles.footer,
            {
              paddingHorizontal: horizontal,
              paddingTop: spacing.md,
              paddingBottom: Math.max(insets.bottom, spacing.md),
              backgroundColor: colors.background,
              borderTopColor: colors.border,
            },
          ]}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
});
