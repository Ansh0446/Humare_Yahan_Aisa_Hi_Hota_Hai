import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BackupData } from './store';
import type { CloudAdapter, PushResult, RemoteRow } from './sync';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** False when the Supabase keys were not provided at build time: the app then stays 100% local. */
export const cloudConfigured = Boolean(URL_ && KEY);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!cloudConfigured || typeof window === 'undefined') return null;
  client ??= createClient(URL_!, KEY!, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return client;
}

export async function signInGoogle() {
  const sb = supabase();
  if (!sb) throw new Error('Cloud backup is not set up');
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
}

export async function signOut() {
  await supabase()?.auth.signOut();
}

export function cloudAdapter(userId: string): CloudAdapter {
  const sb = supabase()!;
  return {
    async pull(): Promise<RemoteRow | null> {
      const { data, error } = await sb.from('user_data').select('data, updated_at').eq('user_id', userId).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return { data: data.data as BackupData, version: String(data.updated_at) };
    },
    async push(payload: BackupData, expected: string | null): Promise<PushResult> {
      if (expected === null) {
        const { data, error } = await sb.from('user_data').insert({ user_id: userId, data: payload }).select('updated_at').maybeSingle();
        if (error) {
          if (error.code === '23505') return { ok: false }; // row appeared meanwhile
          throw new Error(error.message);
        }
        return data ? { ok: true, version: String(data.updated_at) } : { ok: false };
      }
      const { data, error } = await sb.from('user_data').update({ data: payload }).eq('user_id', userId).eq('updated_at', expected).select('updated_at');
      if (error) throw new Error(error.message);
      return data && data.length > 0 ? { ok: true, version: String(data[0]!.updated_at) } : { ok: false };
    },
  };
}

export async function deleteCloudData(userId: string) {
  const { error } = await supabase()!.from('user_data').delete().eq('user_id', userId);
  if (error) throw new Error(error.message);
}
