import { supabase } from './supabase';

export interface BookPurchaseRow {
  id: string;
  user_id: string;
  user_email?: string | null;
  book_slug: string;
  paystack_reference: string;
  amount_kobo: number;
  currency: string;
  status: string;
  paid_at?: string | null;
  created_at?: string | null;
}

export const DEFAULT_BOOK_PRICES_KOBO: Record<string, number> = {
  'crimson-trails': 250000,
  'broken-hearts': 250000,
  'deadly-alliance': 300000
};

export function formatNairaFromKobo(amountKobo: number): string {
  const naira = Math.round(amountKobo / 100);
  return `₦${naira.toLocaleString('en-NG')}`;
}

export function getBookPriceKobo(bookSlug: string, customPrices?: Record<string, number>): number {
  const override = customPrices?.[bookSlug];
  if (typeof override === 'number' && Number.isFinite(override) && override >= 10000) {
    return Math.round(override);
  }
  return DEFAULT_BOOK_PRICES_KOBO[bookSlug] ?? 250000;
}

export async function fetchBookPriceMap(): Promise<Record<string, number>> {
  const result: Record<string, number> = { ...DEFAULT_BOOK_PRICES_KOBO };
  try {
    const { data, error } = await supabase.from('books').select('slug, price_kobo');
    if (!error && data) {
      for (const row of data as Array<{ slug?: string; price_kobo?: number | null }>) {
        if (
          row.slug &&
          typeof row.price_kobo === 'number' &&
          Number.isFinite(row.price_kobo) &&
          row.price_kobo >= 10000
        ) {
          result[row.slug] = Math.round(row.price_kobo);
        }
      }
    }
  } catch {
    // fallback cleanly if price_kobo column hasn't been added yet
  }
  return result;
}

export async function fetchMyBookPurchases(userId: string): Promise<Set<string>> {
  try {
    const { data, error } = await supabase
      .from('book_purchases')
      .select('book_slug, status')
      .eq('user_id', userId)
      .eq('status', 'paid');

    if (error || !data) return new Set<string>();
    return new Set(
      (data as Array<{ book_slug?: string }>)
        .map((r) => r.book_slug)
        .filter((s): s is string => typeof s === 'string' && s.length > 0)
    );
  } catch {
    return new Set<string>();
  }
}

export async function initializePaystackCheckout(params: {
  bookSlug: string;
  accessToken: string;
}): Promise<{ authorizationUrl?: string; reference?: string; error?: string }> {
  try {
    const res = await fetch('/api/paystack/initialize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.accessToken}`
      },
      body: JSON.stringify({ bookSlug: params.bookSlug })
    });

    const data = (await res.json().catch(() => ({}))) as {
      authorizationUrl?: string;
      reference?: string;
      error?: string;
    };

    if (!res.ok || !data.authorizationUrl) {
      return {
        error: data.error || 'Could not start Paystack payment. Please try again.'
      };
    }

    return {
      authorizationUrl: data.authorizationUrl,
      reference: data.reference
    };
  } catch {
    return { error: 'Network error while connecting to Paystack.' };
  }
}

export async function verifyPaystackPayment(params: {
  reference: string;
  bookSlug: string;
  accessToken: string;
}): Promise<{ verified: boolean; bookSlug?: string; error?: string }> {
  try {
    const res = await fetch('/api/paystack/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.accessToken}`
      },
      body: JSON.stringify({
        reference: params.reference,
        bookSlug: params.bookSlug
      })
    });

    const data = (await res.json().catch(() => ({}))) as {
      verified?: boolean;
      bookSlug?: string;
      error?: string;
    };

    if (!res.ok || !data.verified) {
      return {
        verified: false,
        error: data.error || 'Could not verify your Paystack payment yet.'
      };
    }

    return { verified: true, bookSlug: data.bookSlug };
  } catch {
    return { verified: false, error: 'Network error while verifying payment.' };
  }
}

export const PAYSTACK_SQL_SETUP = `alter table if exists public.books add column if not exists price_kobo integer not null default 250000;

create table if not exists public.book_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text,
  book_slug text not null,
  paystack_reference text not null unique,
  amount_kobo integer not null,
  currency text not null default 'NGN',
  status text not null default 'paid',
  channel text,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_book_purchases_user_slug on public.book_purchases(user_id, book_slug);

revoke all on table public.book_purchases from anon;
revoke insert, update, delete on table public.book_purchases from authenticated;
grant select on table public.book_purchases to authenticated;

alter table public.book_purchases enable row level security;

drop policy if exists "book_purchases_select_policy" on public.book_purchases;
create policy "book_purchases_select_policy" on public.book_purchases
  for select to authenticated
  using (user_id = auth.uid() or public.is_luminous_admin());`;
