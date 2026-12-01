import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BottomSheet, Button, Chip, EmptyState, Icon, Stepper, Text, TextField } from '@/components/ui';
import { useCampaignMembers } from '@/features/campaigns/api';
import { useGiveLoot } from '@/features/campaigns/loot';
import { itemToSheet } from '@/features/compendium/addTo';
import type { ItemRow } from '@/features/compendium/types';
import { haptic } from '@/lib/haptics';
import { toAppError } from '@/lib/errors';
import type { Currency } from '@/rules/schemas';
import { toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

const COINS: (keyof Currency)[] = ['pp', 'gp', 'sp', 'cp'];

interface LootSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Tables the user runs; the first one is preselected. */
  campaigns: { id: string; name: string }[];
  /** A compendium item to hand out. Without one, only coins (and a link to pick an item). */
  item?: ItemRow;
}

/** GM: give an item and/or coins to a character seated at one of your tables. */
export function LootSheet({ visible, onClose, campaigns, item }: LootSheetProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? '');
  const [characterId, setCharacterId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [coins, setCoins] = useState<Record<string, string>>({});
  const members = useCampaignMembers(campaignId || undefined);
  const give = useGiveLoot();

  const party = (members.data ?? []).flatMap((m) => (m.character ? [m.character] : []));
  const currency = Object.fromEntries(
    COINS.map((c) => [c, Math.max(0, Math.floor(Number(coins[c] || 0)))] as const).filter(
      ([, v]) => Number.isFinite(v) && v > 0,
    ),
  ) as Partial<Currency>;
  const hasCoins = Object.keys(currency).length > 0;
  const target = party.find((c) => c.id === characterId);

  const submit = () => {
    if (!target) return;
    const entry = item ? itemToSheet(item) : null;
    const items = entry ? [{ ...entry, quantity }] : [];
    give.mutate(
      { campaignId, characterId: target.id, items, currency },
      {
        onSuccess: () => {
          haptic('success');
          toast(t('loot.given', { to: target.name }), { tone: 'success', icon: 'treasure-chest' });
          setCoins({});
          setQuantity(1);
          onClose();
        },
        onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('loot.title')}
      subtitle={item?.n}
      footer={
        <Button
          icon="treasure-chest"
          label={target ? t('loot.giveTo', { name: target.name }) : t('loot.pickCharacter')}
          onPress={submit}
          loading={give.isPending}
          disabled={!target || (!item && !hasCoins)}
          fullWidth
        />
      }>
      <View style={{ gap: spacing.lg }}>
        {campaigns.length > 1 ? (
          <View style={{ gap: spacing.xs }}>
            <Text variant="label">{t('loot.campaign')}</Text>
            <View style={[styles.wrap, { gap: spacing.xs }]}>
              {campaigns.map((c) => (
                <Chip
                  key={c.id}
                  icon="castle"
                  label={c.name}
                  selected={c.id === campaignId}
                  onPress={() => {
                    setCampaignId(c.id);
                    setCharacterId(null);
                  }}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ gap: spacing.xs }}>
          <Text variant="label">{t('loot.character')}</Text>
          {party.length === 0 && !members.isPending ? (
            <EmptyState icon="account-group-outline" title={t('gm.emptyTable')} />
          ) : (
            <View style={[styles.wrap, { gap: spacing.xs }]}>
              {party.map((c) => (
                <Chip
                  key={c.id}
                  icon="account-circle-outline"
                  label={c.name}
                  selected={c.id === characterId}
                  onPress={() => setCharacterId(c.id)}
                />
              ))}
            </View>
          )}
        </View>

        {item ? (
          <Stepper label={t('loot.quantity')} value={quantity} onChange={setQuantity} min={1} max={99} />
        ) : (
          <Button
            variant="secondary"
            icon="book-open-page-variant-outline"
            label={t('loot.pickItem')}
            onPress={() => {
              onClose();
              router.push({ pathname: '/compendium/[kind]', params: { kind: 'items' } });
            }}
          />
        )}

        <View style={{ gap: spacing.xs }}>
          <View style={[styles.wrap, { gap: spacing.xs, alignItems: 'center' }]}>
            <Icon name="cash-multiple" size={18} color="accentStrong" />
            <Text variant="label">{item ? t('loot.coinsToo') : t('loot.coins')}</Text>
          </View>
          <View style={[styles.wrap, { gap: spacing.sm }]}>
            {COINS.map((coin) => (
              <View key={coin} style={styles.coin}>
                <TextField
                  label={t(`sheet.coins.${coin}`)}
                  value={coins[coin] ?? ''}
                  onChangeText={(v) =>
                    setCoins((c) => ({ ...c, [coin]: v.replace(/[^0-9]/g, '').slice(0, 6) }))
                  }
                  keyboardType="number-pad"
                  placeholder="0"
                />
              </View>
            ))}
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  coin: { flexBasis: '22%', flexGrow: 1, minWidth: 70 },
});
