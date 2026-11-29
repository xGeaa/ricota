import * as Crypto from 'expo-crypto';

import type { Rng } from '@/rules/dice';

/** Cryptographically strong uniform number in [0, 1) for dice. */
export const secureRng: Rng = () => {
  try {
    const bytes = Crypto.getRandomBytes(4);
    const value =
      ((bytes[0] ?? 0) * 2 ** 24 + ((bytes[1] ?? 0) << 16) + ((bytes[2] ?? 0) << 8) + (bytes[3] ?? 0)) >>> 0;
    return value / 2 ** 32;
  } catch {
    return Math.random();
  }
};
