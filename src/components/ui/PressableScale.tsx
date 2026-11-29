import { forwardRef, type ElementRef } from 'react';
import { Pressable, type PressableProps, type StyleProp, type View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { useSettings } from '@/stores/settings';
import { motion } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Scale reached while pressed. */
  pressedScale?: number;
  hapticKind?: Parameters<typeof haptic>[0] | false;
}

/** Honors both the OS "reduce motion" setting and the in-app toggle. */
export function useMotionReduced(): boolean {
  const systemReduced = useReducedMotion();
  const userReduced = useSettings((s) => s.reduceMotion);
  return systemReduced || userReduced;
}

/**
 * Base for every tappable surface: spring scale feedback (disabled when the
 * OS or the user asks for reduced motion) and optional haptics.
 */
export const PressableScale = forwardRef<ElementRef<typeof View>, PressableScaleProps>(
  function PressableScale(
    { style, pressedScale = 0.97, hapticKind = 'tap', onPressIn, onPressOut, onPress, children, ...rest },
    ref,
  ) {
    const still = useMotionReduced();
    const scale = useSharedValue(1);
    const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

    return (
      <AnimatedPressable
        ref={ref}
        onPressIn={(e) => {
          if (!still) scale.set(withSpring(pressedScale, motion.spring));
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          if (!still) scale.set(withSpring(1, motion.spring));
          onPressOut?.(e);
        }}
        onPress={(e) => {
          if (hapticKind) haptic(hapticKind);
          onPress?.(e);
        }}
        style={[style, animatedStyle]}
        {...rest}>
        {children}
      </AnimatedPressable>
    );
  },
);
