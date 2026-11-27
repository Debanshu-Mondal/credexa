import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !service) throw new Error('Missing Supabase environment variables.');

export const supabaseAdmin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
export const createUserClient = (token) => createClient(url, anon, {
  global: { headers: { Authorization: `Bearer ${token}` } },
  auth: { autoRefreshToken: false, persistSession: false }
});