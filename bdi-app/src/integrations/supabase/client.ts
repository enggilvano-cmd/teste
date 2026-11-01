import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!supabaseConfigurado) {
  console.error(
    '🚨 Variáveis de ambiente Supabase não encontradas.\n' +
    'Crie .env.local com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (veja .env.example).',
  );
}

// Import: import { supabase } from "@/integrations/supabase/client";
export const supabase = createClient<Database>(
  SUPABASE_URL ?? 'http://localhost:54321',
  SUPABASE_ANON_KEY ?? 'public-anon-key-not-configured',
  { auth: { storage: localStorage, persistSession: true, autoRefreshToken: true } },
);
