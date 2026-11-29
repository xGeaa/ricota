import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialogs, useToasts, type Toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Modal } from './Modal';
import { PressableScale, useMotionReduced } from './PressableScale';
import { Text } from './Text';

const TONE: Record<Toast['tone'], { color: keyof ThemeColors; icon: IconName }> = {
  info: { color: 'info', icon: 'information-outline' },
  success: { color: 'success', icon: 'check-circle-outline' },
  warning: { color: 'accentStrong', icon: 'alert-outline' },
  danger: { color: 'danger', icon: 'alert-circle-outline' },
  turn: { color: 'accentStrong', icon: 'sword-cross' },
};

function ToastItem({ toast }: { toast: Toast }) {
  const { colors, radii, spacing, shadows } = useTheme();
  const dismiss = useToasts((s) => s.dismiss);
  const still = useMotionReduced();
  const tone = TONE[toast.tone];

  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), toast.durationMs);
    return () => clearTimeout(timer);
  }, [toast.id, toast.durationMs, dismiss]);

  return (
    <Animated.View
      entering={still ? undefined : FadeInUp.springify().damping(18)}
      exiting={still ? undefined : FadeOutUp.duration(160)}
      layout={still ? undefined : LinearTransition}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.toast,
        shadows.md,
        {
          backgroundColor: colors.surfaceRaised,
          borderColor: colors[tone.color],
          borderRadius: radii.lg,
          padding: spacing.md,
        },
        toast.tone === 'turn' && shadows.glow,
      ]}>
      <PressableScale
        onPress={() => dismiss(toast.id)}
        hapticKind={false}
        style={styles.toastRow}
        accessibilityRole="button"
        accessibilityLabel={toast.description ? `${toast.message}. ${toast.description}` : toast.message}>
        <Icon name={toast.icon ?? tone.icon} color={tone.color} size={24} />
        <View style={styles.toastText}>
          <Text variant="bodyStrong">{toast.message}</Text>
          {toast.description ? (
            <Text variant="caption" color="textMuted">
              {toast.description}
            </Text>
          ) : null}
        </View>
        {toast.action ? (
          <Button
            size="sm"
            variant="ghost"
            label={toast.action.label}
            onPress={() => {
              toast.action?.onPress();
              dismiss(toast.id);
            }}
          />
        ) : null}
      </PressableScale>
    </Animated.View>
  );
}

function ToastHost() {
  const toasts = useToasts((s) => s.toasts);
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.toastHost, { top: insets.top + 8 }]}>
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </View>
  );
}

function DialogHost() {
  const { t } = useTranslation();
  const current = useDialogs((s) => s.current);
  const close = useDialogs((s) => s.close);
  const { colors } = useTheme();

  return (
    <Modal
      visible={!!current}
      onClose={() => close(false)}
      title={current?.title}
      closeLabel={t('common.cancel')}
      footer={
        <>
          <Button
            variant="secondary"
            label={current?.cancelLabel ?? t('common.cancel')}
            onPress={() => close(false)}
          />
          <Button
            variant={current?.destructive ? 'danger' : 'primary'}
            label={current?.confirmLabel ?? t('common.confirm')}
            onPress={() => close(true)}
            testID="dialog-confirm"
          />
        </>
      }>
      {current?.icon ? (
        <View
          style={[
            styles.dialogIcon,
            { backgroundColor: current.destructive ? colors.dangerSoft : colors.accentSoft },
          ]}>
          <Icon name={current.icon} size={30} color={current.destructive ? 'danger' : 'accentStrong'} />
        </View>
      ) : null}
      {current?.message ? (
        <Text variant="body" color="textMuted">
          {current.message}
        </Text>
      ) : null}
    </Modal>
  );
}

/** Mounted once at the root: renders toasts and confirmation dialogs. */
export function FeedbackHost() {
  return (
    <>
      <ToastHost />
      <DialogHost />
    </>
  );
}

const styles = StyleSheet.create({
  toastHost: { position: 'absolute', left: 12, right: 12, gap: 8, alignItems: 'center', zIndex: 1000 },
  toast: { borderWidth: 1, width: '100%', maxWidth: 560 },
  toastRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toastText: { flex: 1, gap: 2 },
  dialogIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
