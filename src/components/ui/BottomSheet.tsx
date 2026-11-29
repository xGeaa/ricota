import { useEffect, useMemo, useState, type PropsWithChildren, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Modal as RNModal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme/ThemeProvider';
import { motion } from '@/theme/tokens';

import { IconButton } from './IconButton';
import { useMotionReduced } from './PressableScale';
import { Text } from './Text';

interface BottomSheetProps extends PropsWithChildren {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  footer?: ReactNode;
  /** Max height as a fraction of the window. */
  maxHeightRatio?: number;
  testID?: string;
}

/**
 * Slide-up panel for one-handed actions during play. Drag the handle down
 * or tap the backdrop to dismiss. On wide screens it renders centered.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  footer,
  maxHeightRatio = 0.88,
  children,
  testID,
}: BottomSheetProps) {
  const { t } = useTranslation();
  const { colors, radii, spacing, shadows } = useTheme();
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useMotionReduced();
  const [mounted, setMounted] = useState(visible);
  const translate = useSharedValue(height);
  const backdrop = useSharedValue(0);
  const wide = width >= 720;

  // Mount immediately when opened (derived state); unmount after the exit animation.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      translate.set(still ? withTiming(0, { duration: 0 }) : withSpring(0, motion.spring));
      backdrop.set(withTiming(1, { duration: still ? 0 : motion.base }));
    } else if (mounted) {
      backdrop.set(withTiming(0, { duration: still ? 0 : motion.fast }));
      translate.set(
        withTiming(height, { duration: still ? 0 : motion.base }, (done) => {
          if (done) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, mounted, height, still, translate, backdrop]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => {
          translate.set(Math.max(0, g.dy));
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 120 || g.vy > 1.1) onClose();
          else translate.set(withSpring(0, motion.spring));
        },
      }),
    [onClose, translate],
  );

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translate.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.get() }));

  if (!mounted) return null;

  return (
    <RNModal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdropStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
        </Animated.View>
        <View style={[styles.fill, wide ? styles.center : styles.bottom]} pointerEvents="box-none">
          <Animated.View
            testID={testID}
            accessibilityViewIsModal
            style={[
              styles.sheet,
              shadows.lg,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.borderStrong,
                borderTopLeftRadius: radii.xl,
                borderTopRightRadius: radii.xl,
                borderBottomLeftRadius: wide ? radii.xl : 0,
                borderBottomRightRadius: wide ? radii.xl : 0,
                maxHeight: height * maxHeightRatio,
                width: wide ? Math.min(width - 64, 560) : '100%',
                paddingBottom: wide ? spacing.lg : Math.max(insets.bottom, spacing.lg),
              },
              sheetStyle,
            ]}>
            <View {...pan.panHandlers} style={styles.handleArea}>
              <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
              {title ? (
                <View style={[styles.header, { paddingHorizontal: spacing.lg }]}>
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
                  <IconButton icon="close" label={t('common.close')} onPress={onClose} size={40} />
                </View>
              ) : null}
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingHorizontal: spacing.lg,
                paddingBottom: spacing.md,
                gap: spacing.md,
              }}>
              {children}
            </ScrollView>
            {footer ? (
              <View style={[styles.footer, { paddingHorizontal: spacing.lg, gap: spacing.sm }]}>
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
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center' },
  sheet: { borderWidth: 1, overflow: 'hidden' },
  handleArea: { paddingTop: 10, paddingBottom: 6, gap: 8 },
  handle: { width: 44, height: 5, borderRadius: 3, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerText: { flex: 1, gap: 2 },
  footer: { flexDirection: 'row', paddingTop: 8 },
});
