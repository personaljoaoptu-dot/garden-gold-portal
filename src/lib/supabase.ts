import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('seu-projeto')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Normalizador de CREF para identificador único de autenticação
export function crefToAuthEmail(cref: string): string {
  const clean = cref.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return `cref_${clean}@gardengold.app`;
}

// Formatação amigável de CREF (ex: 123456-G/SP)
export function formatCREF(val: string): string {
  const cleaned = val.toUpperCase().trim();
  return cleaned;
}
