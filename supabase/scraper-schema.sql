create table if not exists auction_lots (
  id uuid primary key default gen_random_uuid(),
  lot_id text not null,
  source_id text not null,
  source_url text not null,
  make text,
  model text,
  year integer,
  mileage integer,
  transmission text,
  fuel_type text,
  drive_type text,
  vehicle_code text,
  has_keys text,
  starts text,
  has_battery text,
  auction_house_name text not null,
  auction_type text,
  auction_date date,
  auction_start_time timestamptz,
  auction_close_time timestamptz,
  auction_event_name text,
  auction_location text,
  province text,
  lot_number text,
  photo_urls jsonb not null default '[]'::jsonb,
  scraped_at timestamptz not null default now(),
  is_active boolean not null default true,
  unique (lot_id, source_id)
);

create index if not exists auction_lots_source_active_idx
  on auction_lots (source_id, is_active, auction_date);

create table if not exists scrape_logs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null,
  status text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  crawl_delay_ms integer,
  discovered_count integer not null default 0,
  scraped_count integer not null default 0,
  inserted_count integer not null default 0,
  updated_count integer not null default 0,
  error_count integer not null default 0,
  message text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists scrape_logs_source_started_idx
  on scrape_logs (source_id, started_at desc);
