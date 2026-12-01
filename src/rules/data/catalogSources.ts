/**
 * Dynamic imports of the large catalogues, kept in their own module so Metro
 * splits them into separate chunks on web (and so tests can load them
 * synchronously; see jest.setup.ts).
 */
export const importFeats = () => import('./pf2e/feats.json');
export const importEquipment = () => import('./pf2e/equipment.json');
