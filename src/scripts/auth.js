// Login and logout. Supabase keeps the session in the browser, so you stay logged in after a refresh.
import { supabase } from './supabase.js';

export async function getUser() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message);
  return data.user;
}

export async function signOut() {
  await supabase.auth.signOut();
}

// Called when you log in or out, also in another tab
export function onAuthChange(callback) {
  supabase.auth.onAuthStateChange((event, session) => callback(event, session?.user ?? null));
}
