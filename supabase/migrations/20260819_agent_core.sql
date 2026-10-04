-- supabase/migrations/xxxx_agent_core.sql
-- Proje hafızası, anahtarlar, asset'ler. Hepsi RLS'li, hepsi gerçek.

-- ============================================================ projeler
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  spec jsonb,
  status text not null default 'draft',
  last_build_ok boolean not null default false,
  sandbox_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy "own projects" on public.projects
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ============================================================ platform api key'leri
-- plaintext ASLA saklanmaz, sadece sha256 hash.
create table if not exists public.project_api_keys (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null default 'default',
  key_prefix text not null,
  key_hash text not null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists project_api_keys_prefix_idx on public.project_api_keys(key_prefix);
-- Kullanıcı hash'i okuyamaz; doğrulama service_role ile edge function'da yapılır.
grant select (id, project_id, label, key_prefix, last_used_at, revoked_at, created_at)
  on public.project_api_keys to authenticated;
grant all on public.project_api_keys to service_role;
alter table public.project_api_keys enable row level security;
create policy "own keys read" on public.project_api_keys
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- ============================================================ 3. parti secret'lar (şifreli)
create table if not exists public.project_secrets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  value_enc text not null,          -- AES-GCM, iv.ciphertext
  created_at timestamptz not null default now(),
  unique (project_id, name)
);
-- Şifreli değer bile client'a gitmez: sadece service_role okur.
grant all on public.project_secrets to service_role;
alter table public.project_secrets enable row level security;
-- authenticated için policy YOK — bilinçli. Liste UI'ı edge function üzerinden gelir.

-- ============================================================ üretilen görseller
create table if not exists public.project_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  slot text not null,
  file_path text not null,
  public_url text not null,
  prompt text not null,
  bytes integer not null default 0,
  created_at timestamptz not null default now(),
  unique (project_id, slot)
);
grant select on public.project_assets to authenticated;
grant all on public.project_assets to service_role;
alter table public.project_assets enable row level security;
create policy "own assets" on public.project_assets
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- ============================================================ snapshot (rollback + restore)
create table if not exists public.project_snapshots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  turn integer not null,
  content_hash text not null,
  build_ok boolean not null default false,
  note text not null default '',
  file_count integer not null default 0,
  files jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists snapshots_project_turn_idx
  on public.project_snapshots(project_id, turn desc);
create index if not exists snapshots_good_idx
  on public.project_snapshots(project_id, build_ok, turn desc);
grant select on public.project_snapshots to authenticated;
grant all on public.project_snapshots to service_role;
alter table public.project_snapshots enable row level security;
create policy "own snapshots" on public.project_snapshots
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- ============================================================ kalıcı kurallar
create table if not exists public.project_memory (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (kind in ('constraint','preference','decision','feature','bug')),
  text text not null,
  removed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists memory_project_idx on public.project_memory(project_id) where removed_at is null;
grant select, insert, update on public.project_memory to authenticated;
grant all on public.project_memory to service_role;
alter table public.project_memory enable row level security;
create policy "own memory" on public.project_memory
  for all to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- ============================================================ konuşma tarihçesi
create table if not exists public.project_turns (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  turn integer not null,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists turns_project_idx on public.project_turns(project_id, turn);
grant select, insert on public.project_turns to authenticated;
grant all on public.project_turns to service_role;
alter table public.project_turns enable row level security;
create policy "own turns" on public.project_turns
  for all to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- ============================================================ storage bucket
insert into storage.buckets (id, name, public)
values ('project-assets', 'project-assets', true)
on conflict (id) do nothing;

create policy "public read project assets" on storage.objects
  for select to public using (bucket_id = 'project-assets');

-- ============================================================ project_intent
create table if not exists public.project_intent (
  project_id uuid primary key references public.projects(id) on delete cascade,
  spec jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.project_intent to authenticated;
grant all on public.project_intent to service_role;
alter table public.project_intent enable row level security;
create policy "own intent" on public.project_intent
  for all to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()));

-- ============================================================ private storage bucket
insert into storage.buckets (id, name, public)
values ('project-private', 'project-private', false)
on conflict (id) do nothing;

create policy "private project assets" on storage.objects
  for all to authenticated
  using (bucket_id = 'project-private');
