import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

interface CampaignCardProps {
  name: string;
  description: string;
  role: 'gm' | 'player';
  characterName?: string | null;
  onPress: () => void;
}

export function CampaignCard({ name, description, role, characterName, onPress }: CampaignCardProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  return (
    <Card
      onPress={onPress}
      tone={role === 'gm' ? 'accent' : 'default'}
      accessibilityLabel={`${name}, ${t(`campaigns.role.${role}`)}`}>
      <View style={[styles.row, { gap: spacing.md }]}>
        <View
          style={[
            styles.crest,
            {
              backgroundColor: role === 'gm' ? colors.accentSoft : colors.surfaceRaised,
              borderColor: colors.border,
            },
          ]}>
          <Icon name={role === 'gm' ? 'crown-outline' : 'castle'} size={26} color="accentStrong" />
        </View>
        <View style={styles.body}>
          <Text variant="heading" numberOfLines={1}>
            {name}
          </Text>
          {description ? (
            <Text variant="caption" color="textMuted" numberOfLines={2}>
              {description}
            </Text>
          ) : null}
          <View style={styles.chips}>
            <Chip
              size="sm"
              tone={role === 'gm' ? 'accent' : 'info'}
              icon={role === 'gm' ? 'crown' : 'account'}
              label={t(`campaigns.role.${role}`)}
            />
            {characterName ? <Chip size="sm" icon="account-circle-outline" label={characterName} /> : null}
          </View>
        </View>
        <Icon name="chevron-right" color="textSubtle" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  crest: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
});
