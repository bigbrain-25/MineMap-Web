-- MineMap-Web Supabase Schema & RLS Policies
-- 支援：trips, bookings, itinerary_items 與憑證 Storage Bucket

create extension if not exists "pgcrypto";

-- 1. 旅程總覽表 (trips)
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  destination text not null,
  country_flag text not null default '🗺️',
  start_date date not null,
  end_date date not null,
  notes text default '',
  theme_color text not null default '#A8D3E6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_date_order check (end_date >= start_date)
);

-- 2. 預訂憑證表 (bookings)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  category text not null check (category in ('flight', 'hotel', 'car', 'ticket', 'other')),
  title text not null,
  reference_code text default '',
  booking_time timestamptz,
  location text default '',
  notes text default '',
  file_path text,
  file_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. 每日行程時間軸表 (itinerary_items)
create table if not exists public.itinerary_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  day_number integer not null check (day_number >= 1),
  start_time text not null default '09:00',
  place_name text not null,
  transport_mode text not null default 'walk' check (transport_mode in ('walk', 'train', 'flight', 'car', 'bus', 'ferry', 'other')),
  notes text default '',
  latitude double precision,
  longitude double precision,
  booking_id uuid references public.bookings(id) on delete set null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 索引優化
create index if not exists idx_trips_user_date on public.trips(user_id, start_date);
create index if not exists idx_bookings_trip on public.bookings(trip_id, booking_time);
create index if not exists idx_itinerary_trip_day on public.itinerary_items(trip_id, day_number, start_time);

-- 自動更新 updated_at 觸發器
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_trips_updated_at on public.trips;
create trigger trg_trips_updated_at
before update on public.trips
for each row execute function public.set_updated_at();

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
before update on public.bookings
for each row execute function public.set_updated_at();

drop trigger if exists trg_itinerary_items_updated_at on public.itinerary_items;
create trigger trg_itinerary_items_updated_at
before update on public.itinerary_items
for each row execute function public.set_updated_at();

-- 啟用嚴格的 Row Level Security (RLS)
alter table public.trips enable row level security;
alter table public.bookings enable row level security;
alter table public.itinerary_items enable row level security;

-- trips RLS 政策：僅限本人讀寫
create policy "trips_select_own" on public.trips
  for select using (auth.uid() = user_id);
create policy "trips_insert_own" on public.trips
  for insert with check (auth.uid() = user_id);
create policy "trips_update_own" on public.trips
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "trips_delete_own" on public.trips
  for delete using (auth.uid() = user_id);

-- bookings RLS 政策：僅限本人讀寫
create policy "bookings_select_own" on public.bookings
  for select using (auth.uid() = user_id);
create policy "bookings_insert_own" on public.bookings
  for insert with check (auth.uid() = user_id);
create policy "bookings_update_own" on public.bookings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "bookings_delete_own" on public.bookings
  for delete using (auth.uid() = user_id);

-- itinerary_items RLS 政策：僅限本人讀寫
create policy "itinerary_select_own" on public.itinerary_items
  for select using (auth.uid() = user_id);
create policy "itinerary_insert_own" on public.itinerary_items
  for insert with check (auth.uid() = user_id);
create policy "itinerary_update_own" on public.itinerary_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "itinerary_delete_own" on public.itinerary_items
  for delete using (auth.uid() = user_id);

-- 4. 預訂憑證 Storage Bucket (私有，僅限本人讀寫)
insert into storage.buckets (id, name, public)
values ('vouchers', 'vouchers', false)
on conflict (id) do nothing;

create policy "vouchers_select_own" on storage.objects
  for select using (
    bucket_id = 'vouchers'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "vouchers_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'vouchers'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "vouchers_delete_own" on storage.objects
  for delete using (
    bucket_id = 'vouchers'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
