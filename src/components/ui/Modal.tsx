import type { PropsWithChildren, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

import { IconButton } from './IconButton';
import { useMotionReduced } from './PressableScale';
import { Text } from './Text';

export interface ModalProps extends PropsWithChildren {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
  /** Prevents closing by tapping the backdrop (e.g. while saving). */
  dismissable?: boolean;
  closeLabel?: string;
  testID?: string;
}

/** Centered dialog. Works identically on iOS, Android and web. */
export function Modal({
  visible,
  onClose,
  title,
  subtitle,
  footer,
  dismissable = true,
  closeLabel,
  children,
  testID,
}: ModalProps) {
  const { t } = useTranslation();
  const { colors, radii, spacing, shadows } = useTheme();
  const { width, height } = useWindowDimensions();
  const close = closeLabel ?? t('common.close');
  const still = useMotionReduced();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        if (dismissable) onClose();
      }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <Animated.View
          entering={still ? undefined : FadeIn.duration(160)}
          exiting={still ? undefined : FadeOut.duration(120)}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (dismissable) onClose();
            }}
            accessibilityRole="button"
            accessibilityLabel={close}
          />
        </Animated.View>
        <View style={styles.center} pointerEvents="box-none">
          <Animated.View
            testID={testID}
            entering={still ? undefined : ZoomIn.springify().damping(18).stiffness(240)}
            accessibilityViewIsModal
            style={[
              styles.panel,
              shadows.lg,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.borderStrong,
                borderRadius: radii.xl,
                width: Math.min(width - spacing.xxl * 2, 520),
                maxHeight: height * 0.85,
              },
            ]}>
            {title ? (
              <View style={[styles.header, { padding: spacing.lg, paddingBottom: spacing.sm }]}>
                <View style={styles.headerText}>
                  <Text variant="heading" accessibilityRole="header">
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text variant="caption" color="textMuted">
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
                {dismissable ? <IconButton icon="close" label={close} onPress={onClose} size={40} /> : null}
              </View>
            ) : null}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                padding: spacing.lg,
                paddingTop: title ? spacing.xs : spacing.lg,
                gap: spacing.md,
              }}>
              {children}
            </ScrollView>
            {footer ? (
              <View
                style={[
                  styles.footer,
                  { padding: spacing.lg, borderTopColor: colors.border, gap: spacing.sm },
                ]}>
                {footer}
              </View>
            ) : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  panel: { borderWidth: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  headerText: { flex: 1, gap: 2 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
