import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://hjjkabjfygoebzquuzii.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqamthYmpmeWdvZWJ6cXV1emlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MDk3NTksImV4cCI6MjExMTM4NTc1OX0.4PU9VP27jXvxeChkBbufkGCatLmLFlpCM_Z8TT8mL7Q';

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
