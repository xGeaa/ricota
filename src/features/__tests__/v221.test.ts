import { RELEASE_NOTES } from '../changelog/notes';

import appJson from '../../../app.json';

import i18n from '@/i18n';
import { damageText, phrase, skillLabel, traitLabel } from '@/i18n/pf2eTerms';
import { useFavorites } from '@/stores/favorites';

jest.mock('@/lib/storage', () => ({
  storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));

describe('pf2e terms', () => {
  afterAll(() => i18n.changeLanguage('en'));

  it('leaves English untouched', async () => {
    await i18n.changeLanguage('en');
    expect(traitLabel('fire')).toBe('fire');
    expect(damageText('2d6 fire')).toBe('2d6 fire');
    expect(phrase('30 feet')).toBe('30 feet');
  });

  it('translates fixed terms to Spanish', async () => {
    await i18n.changeLanguage('es');
    expect(traitLabel('fire')).toBe('fuego');
    expect(damageText('1d6 slashing')).toMatch(/cortante/);
    expect(phrase('30 feet')).toMatch(/pies/);
    expect(skillLabel('Warfare Lore')).toBe('Saber (Warfare)');
  });
});

describe('release notes', () => {
  it('cover the current version in both languages', () => {
    expect(RELEASE_NOTES[0]?.version).toBe(appJson.expo.version);
    const versions = RELEASE_NOTES.map((n) => n.version);
    expect(new Set(versions).size).toBe(versions.length);
    for (const n of RELEASE_NOTES) {
      expect(n.es.items.length).toBe(n.en.items.length);
      expect(n.es.items.length).toBeGreaterThan(0);
    }
  });
});

describe('favorites', () => {
  it('toggles an entry on and off', () => {
    const fav = { kind: 'spells' as const, id: 'fireball', name: 'Fireball' };
    useFavorites.getState().toggle(fav);
    expect(useFavorites.getState().items).toEqual([fav]);
    useFavorites.getState().toggle(fav);
    expect(useFavorites.getState().items).toEqual([]);
  });
});

describe('update detection', () => {
  it('spots a new build and ignores screen bundles loaded later', () => {
    const { bundlesIn, isNewBuild } = jest.requireActual('@/lib/appUpdate');
    const page = (entry: string) =>
      `<script src="/_expo/static/js/web/__common-b.js" defer></script><script src="/_expo/static/js/web/${entry}.js" defer></script>`;
    const loaded = [...bundlesIn(page('entry-aaa')), '/_expo/static/js/web/compendium-x.js'];
    expect(isNewBuild(bundlesIn(page('entry-aaa')), loaded)).toBe(false);
    expect(isNewBuild(bundlesIn(page('entry-ccc')), loaded)).toBe(true);
    expect(bundlesIn('<script src="/index.bundle?platform=web"></script>')).toEqual([]);
    expect(isNewBuild([], loaded)).toBe(false);
  });
});
