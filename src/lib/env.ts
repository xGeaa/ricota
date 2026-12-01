/** Public runtime configuration (inlined by Expo from EXPO_PUBLIC_* vars). */
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseKey:
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

/**
 * Where the compendium's static files live. On web they ship with the app
 * (same origin); native builds read them from the published site.
 */
export const compendiumBaseUrl = (platformIsWeb: boolean): string =>
  process.env.EXPO_PUBLIC_COMPENDIUM_URL ??
  (platformIsWeb ? '/pf2e-data' : 'https://ricota.xgea.workers.dev/pf2e-data');

export const isSupabaseConfigured = /^https?:\/\//.test(env.supabaseUrl) && env.supabaseKey.length > 20;
