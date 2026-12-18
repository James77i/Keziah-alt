import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://mnybxvikfpwelililpjz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_n44JxaT5QQTYZeCfxXCRig_LY6e1eYr';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true
  }
});

export interface SavedBookRow {
  id: string;
  book_slug: string;
  added_at: string;
}

export interface ReadingProgressRow {
  id: string;
  book_slug: string;
  chapter_slug: string;
  last_position: number;
  updated_at: string;
}

export interface BookmarkRow {
  id: string;
  book_slug: string;
  chapter_slug: string;
  position: number;
  note: string | null;
  created_at: string;
}

export interface RemoteChapterRow {
  id: string;
  chapter_number: number;
  slug: string;
  title: string;
  content?: string;
  access_level: string;
  publication_status: string;
  book_id: string;
}
