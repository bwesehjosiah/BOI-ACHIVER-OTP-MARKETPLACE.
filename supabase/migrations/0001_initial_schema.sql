create extension if not exists pgcrypto;
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  provider_code text not null,
  provider_service_id text not null,
  name text not null,
  country_code text not null,
  price_kobo bigint not null check (price_kobo >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique(provider_code, provider_service_id, country_code)
);
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  type text not null check (type in ('credit', 'debit', 'refund', 'adjustment')),
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed', 'reversed')),
  reference text not null unique,
  description text,
  created_at timestamptz not null default now()
);
create table if not exists public.otp_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  provider_order_id text unique,
  status text not null default 'created' check (status in ('created', 'pending', 'received', 'expired', 'cancelled', 'refunded', 'failed')),
  amount_kobo bigint not null check (amount_kobo >= 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null unique,
  reference text not null,
  event_type text not null,
  verified boolean not null default false,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_wallet_transactions_user_created on public.wallet_transactions(user_id, created_at desc);
create index if not exists idx_otp_orders_user_created on public.otp_orders(user_id, created_at desc);
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.otp_orders enable row level security;
alter table public.payment_events enable row level security;
create policy "profiles_select_own" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "services_read_active" on public.services for select to anon, authenticated using (is_active = true);
create policy "wallet_read_own" on public.wallet_transactions for select to authenticated using (auth.uid() = user_id);
create policy "orders_read_own" on public.otp_orders for select to authenticated using (auth.uid() = user_id);
-- No client mutation policies for balances, orders, payment events, or pricing.
-- Route mutations through trusted server-side code or reviewed database functions.
