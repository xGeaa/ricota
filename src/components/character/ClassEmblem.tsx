import { StyleSheet, View } from 'react-native';

import { Icon, Text, type IconName } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

export const CLASS_ICONS: Record<string, IconName> = {
  alchemist: 'flask-outline',
  barbarian: 'axe-battle',
  bard: 'music-clef-treble',
  champion: 'shield-cross-outline',
  cleric: 'hands-pray',
  druid: 'leaf',
  fighter: 'sword-cross',
  monk: 'karate',
  ranger: 'bow-arrow',
  rogue: 'knife',
  sorcerer: 'fire-circle',
  wizard: 'wizard-hat',
};

interface ClassEmblemProps {
  classId: string;
  level?: number;
  size?: number;
}

/** Class glyph in a gold-ringed medallion with the level badge. */
export function ClassEmblem({ classId, level, size = 52 }: ClassEmblemProps) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: colors.accent,
          backgroundColor: colors.surfaceRaised,
        },
      ]}>
      <Icon name={CLASS_ICONS[classId] ?? 'account'} size={size * 0.5} color="accentStrong" />
      {level ? (
        <View style={[styles.level, { backgroundColor: colors.accent, borderColor: colors.surface }]}>
          <Text variant="caption" color="textOnAccent" style={styles.levelText}>
            {level}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  level: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  levelText: { fontWeight: '700', lineHeight: 16 },
});
