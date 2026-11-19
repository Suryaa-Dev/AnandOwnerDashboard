import { createClient } from '@supabase/supabase-js';

// Use the SAME values as the billing app (Supabase -> Project Settings -> API).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = !!(supabaseUrl && supabaseAnonKey);

// createClient throws on an empty URL, so fall back to a placeholder; App.jsx shows a setup screen instead.
export const supabase = createClient(supabaseUrl || 'http://localhost', supabaseAnonKey || 'missing-key');
