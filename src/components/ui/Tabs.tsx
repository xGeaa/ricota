import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutRectangle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { motion } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale, useMotionReduced } from './PressableScale';
import { Text } from './Text';

export interface TabItem<K extends string> {
  key: K;
  label: string;
  icon?: IconName;
  badge?: number;
}

interface TabsProps<K extends string> {
  items: TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Horizontal scroll for many tabs (character sheet); fixed segments otherwise. */
  scrollable?: boolean;
}

export function Tabs<K extends string>({ items, value, onChange, scrollable }: TabsProps<K>) {
  const { colors, spacing, radii } = useTheme();
  const still = useMotionReduced();
  const layouts = useRef<Partial<Record<K, LayoutRectangle>>>({});
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [ready, setReady] = useState(false);
  const x = useSharedValue(0);
  const w = useSharedValue(0);

  const moveTo = useCallback(
    (key: K) => {
      const l = layouts.current[key];
      if (!l) return;
      const anim = (v: number) => (still ? withTiming(v, { duration: 0 }) : withSpring(v, motion.spring));
      x.set(anim(l.x));
      w.set(anim(l.width));
      if (scrollable) scrollRef.current?.scrollTo({ x: Math.max(0, l.x - 48), animated: !still });
    },
    [still, scrollable, x, w],
  );

  useEffect(() => {
    if (ready) moveTo(value);
  }, [value, ready, moveTo]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], width: w.get() }));

  const row = (
    <View style={[styles.row, !scrollable && styles.fixedRow]} accessibilityRole="tablist">
      {items.map((item) => {
        const active = item.key === value;
        return (
          <PressableScale
            key={item.key}
            onLayout={(e) => {
              layouts.current[item.key] = e.nativeEvent.layout;
              if (Object.keys(layouts.current).length === items.length) setReady(true);
            }}
            onPress={() => onChange(item.key)}
            hapticKind="select"
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.badge ? `${item.label}, ${item.badge}` : item.label}
            style={[
              styles.tab,
              { paddingHorizontal: spacing.md, minHeight: 48 },
              !scrollable && styles.fixedTab,
            ]}>
            {item.icon ? (
              <Icon name={item.icon} size={18} color={active ? 'accentStrong' : 'textSubtle'} />
            ) : null}
            <Text variant="label" color={active ? 'text' : 'textSubtle'} numberOfLines={1}>
              {item.label}
            </Text>
            {item.badge ? (
              <View style={[styles.badge, { backgroundColor: colors.accent, borderRadius: radii.pill }]}>
                <Text variant="caption" color="textOnAccent">
                  {item.badge}
                </Text>
              </View>
            ) : null}
          </PressableScale>
        );
      })}
      <Animated.View
        pointerEvents="none"
        style={[styles.indicator, { backgroundColor: colors.accent, borderRadius: radii.pill }, indicator]}
      />
    </View>
  );

  return (
    <View style={[styles.wrap, { borderBottomColor: colors.border }]}>
      {scrollable ? (
        <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false}>
          {row}
        </ScrollView>
      ) : (
        row
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', position: 'relative' },
  fixedRow: { width: '100%' },
  tab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  fixedTab: { flex: 1 },
  indicator: { position: 'absolute', bottom: 0, height: 3, left: 0 },
  badge: { minWidth: 18, paddingHorizontal: 5, alignItems: 'center' },
});
