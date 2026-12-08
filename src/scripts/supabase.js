// One shared Supabase client for the whole app.
// The values come from .env locally and from Environment Variables on Vercel.
// Only variables starting with PUBLIC_ are sent to the browser, which is fine for these two:
// the publishable key is meant to be public, Row Level Security protects your data.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.PUBLIC_SUPABASE_URL;
const key = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isConfigured = Boolean(url && key);

export const supabase = isConfigured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;
