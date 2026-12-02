import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (see .env.example).');
  process.exit(1);
}
if (key.startsWith('sb_publishable_') || key === process.env.VITE_SUPABASE_ANON_KEY) {
  console.error('SUPABASE_SERVICE_ROLE_KEY is set to the publishable key. Use a secret key (sb_secret_...) from Settings → API Keys.');
  process.exit(1);
}

/** Service-role client: bypasses RLS. Only ever used by these scripts, never shipped to the browser. */
export const db = createClient(url, key, { auth: { persistSession: false } });
