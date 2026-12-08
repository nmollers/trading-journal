-- Trading Journal: database schema for Supabase
-- Run this once in Supabase: SQL Editor → New query → paste → Run.

-- 1. Table ------------------------------------------------------------------
create table public.trades (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,

  date          date not null,
  status        text not null default 'closed'
                check (status in ('pending', 'open', 'closed', 'unfilled')),
  instrument    text not null,
  direction     text not null check (direction in ('long', 'short')),
  session       text,
  setup         text,

  entry         numeric not null,
  stop          numeric not null,
  target        numeric,            -- take profit (optional)
  exit          numeric,            -- only filled in once the trade is closed
  risk          numeric not null default 0 check (risk >= 0),

  followed_plan boolean not null default true,
  mistakes      text[]  not null default '{}',
  notes         text,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- Same rules as validate() in app.js, now also enforced by the database
  constraint entry_differs_from_stop check (entry <> stop),
  constraint closed_needs_exit       check (status <> 'closed' or exit is not null)
);

-- Fast loading of "my trades, newest first"
create index trades_user_date_idx on public.trades (user_id, date desc);

-- 2. Keep updated_at current on every update ------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trades_set_updated_at
before update on public.trades
for each row execute function public.set_updated_at();

-- 3. Security: everyone can only see and change their own trades ----------
alter table public.trades enable row level security;

grant select, insert, update, delete on public.trades to authenticated;

-- RLS does not apply to TRUNCATE, so remove every right the app does not use
revoke truncate, references, trigger on public.trades from anon, authenticated;
revoke all on public.trades from anon;

create policy "Users can view their own trades"
on public.trades for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can insert their own trades"
on public.trades for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own trades"
on public.trades for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own trades"
on public.trades for delete
to authenticated
using ((select auth.uid()) = user_id);
