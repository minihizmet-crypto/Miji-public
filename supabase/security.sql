-- security.sql — DURABLE storage for the security gate (bans, risk, audit).
-- Run this ONCE in Supabase > SQL Editor (owner/service access).
-- The Vercel gate works in-memory without it; these tables make bans+logs durable.

create table if not exists security_meta (
  id uuid primary key default gen_random_uuid(),
  note text
);

create table if not exists ip_bans (
  id uuid primary key default gen_random_uuid(),
  ip text unique not null,
  reason text,
  risk_score int default 0,
  created_at timestamptz not null default now()
);

create table if not exists device_risks (
  id uuid primary key default gen_random_uuid(),
  ip text not null,
  risk int default 0,
  attacks int default 0,
  verdict text default 'ok',
  updated_at timestamptz not null default now()
);

create table if not exists security_logs (
  id uuid primary key default gen_random_uuid(),
  ip text,
  event text,
  detail text,
  level text default 'info',
  ts timestamptz not null default now()
);

-- RLS on by default.
alter table security_meta enable row level security;
alter table ip_bans enable row level security;
alter table device_risks enable row level security;
alter table security_logs enable row level security;

-- App (Vercel functions) uses the anon key, so grant it CRUD on these internal tables.
-- CAVEAT: anyone holding the anon key can modify these too. For a hardened setup,
-- revoke anon and route writes through a service-role Supabase edge function instead.
create policy security_meta_all on security_meta for all to anon using (true) with check (true);
create policy ip_bans_all on ip_bans for all to anon using (true) with check (true);
create policy device_risks_all on device_risks for all to anon using (true) with check (true);
create policy security_logs_all on security_logs for all to anon using (true) with check (true);

grant all on security_meta, ip_bans, device_risks, security_logs to anon;

insert into security_meta (note) values ('created ' || now()) on conflict do nothing;
