import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (see .env.example).');
  process.exit(1);
}

/** Service-role client: bypasses RLS. Only ever used by these scripts, never shipped to the browser. */
export const db = createClient(url, key, { auth: { persistSession: false } });
