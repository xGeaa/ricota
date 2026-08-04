import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://rltpzoihdwqhxjakzevn.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJsdHB6b2loZHdxaHhqYWt6ZXZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4MDE0OTEsImV4cCI6MjA5NzM3NzQ5MX0.3mHml0zYr6GDw4HXieo_jHn2aYsatgjvkJNbdX4RJ68'; // tu clave eyJ

// Cliente principal con auth
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Cliente separado solo para Realtime, sin auth compartida
export const supabaseRealtime = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false }
});