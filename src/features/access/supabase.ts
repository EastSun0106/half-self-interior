// Supabase 클라이언트(8.2): 공유코드를 x-share-code 헤더로 실어 보내고, RLS가 이 값으로 견적서를 격리한다
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export type ProjectClient = SupabaseClient<Database>;

export function createProjectClient(code: string | null): ProjectClient {
  return createClient<Database>(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
    global: { headers: code ? { 'x-share-code': code } : {} },
    auth: { persistSession: false, autoRefreshToken: false }, // 2단계에서 true로 변경
  });
}
