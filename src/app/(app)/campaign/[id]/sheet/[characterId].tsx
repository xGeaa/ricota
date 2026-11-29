import { useLocalSearchParams } from 'expo-router';

import { CharacterSheet } from '@/components/sheet/CharacterSheet';
import { useUserId } from '@/features/auth/session';
import { useCampaign } from '@/features/campaigns/api';

/** A party member's sheet seen from the table (GM can edit live state). */
export default function CampaignSheetScreen() {
  const { id, characterId } = useLocalSearchParams<{ id: string; characterId: string }>();
  const campaign = useCampaign(id);
  const userId = useUserId();
  return (
    <CharacterSheet
      characterId={characterId}
      campaignId={id}
      isGm={!!campaign.data && campaign.data.gm_id === userId}
    />
  );
}
