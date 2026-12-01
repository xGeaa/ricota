// Jest runs without ESM dynamic import support; load the catalogues with require.
jest.mock('@/rules/data/catalogSources', () => ({
  importFeats: () => Promise.resolve({ default: jest.requireActual('@/rules/data/pf2e/feats.json') }),
  importEquipment: () => Promise.resolve({ default: jest.requireActual('@/rules/data/pf2e/equipment.json') }),
}));
