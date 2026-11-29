/** Public runtime configuration (inlined by Expo from EXPO_PUBLIC_* vars). */
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseKey:
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

export const isSupabaseConfigured = /^https?:\/\//.test(env.supabaseUrl) && env.supabaseKey.length > 20;
