import { useMemo } from 'react';

import { parseCharacter, type Character, type CharacterRow } from '@/rules/character';
import { computeSheet, type DerivedSheet } from '@/rules/sheet';

export interface SheetModel {
  row: CharacterRow;
  character: Character;
  sheet: DerivedSheet;
}

/** Parses a row and computes every derived value; memoized on the row. */
export function useSheetModel(row: CharacterRow | undefined | null): SheetModel | null {
  return useMemo(() => {
    if (!row) return null;
    const character = parseCharacter(row);
    return { row, character, sheet: computeSheet(character) };
  }, [row]);
}

export const sheetModelOf = (row: CharacterRow): SheetModel => {
  const character = parseCharacter(row);
  return { row, character, sheet: computeSheet(character) };
};
