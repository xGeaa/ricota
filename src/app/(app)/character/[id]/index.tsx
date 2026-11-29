import { useLocalSearchParams } from 'expo-router';

import { CharacterSheet } from '@/components/sheet/CharacterSheet';

export default function CharacterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CharacterSheet characterId={id} />;
}
