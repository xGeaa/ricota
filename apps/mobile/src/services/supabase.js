import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://rltpzoihdwqhxjakzevn.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_KU5MnpNrXr7AJC4JL7ARbw_w-6w2EAx';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);