import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useSettings } from '@/stores/settings';

type Kind = 'tap' | 'select' | 'success' | 'warning' | 'error' | 'heavy';

/** Fire-and-forget haptic feedback that respects the user's setting. */
export function haptic(kind: Kind = 'tap'): void {
  if (Platform.OS === 'web' || !useSettings.getState().haptics) return;
  const run = (): Promise<void> => {
    switch (kind) {
      case 'select':
        return Haptics.selectionAsync();
      case 'success':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'warning':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case 'error':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      case 'heavy':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      default:
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };
  run().catch(() => undefined);
}
