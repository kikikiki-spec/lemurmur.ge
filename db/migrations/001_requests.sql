-- DEVELOPMENT SETUP ONLY. Do not apply to an existing production database without approval.
-- Supabase/PostgreSQL: use a separate development project and the server-only service_role key.
begin;
create table if not exists public.lm_requests (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null unique,
  fingerprint text not null,
  type text not null check (type in ('apartment','appointment','commercial','corporate','conference','general')),
  locale text not null check (locale in ('en','ka','ru')),
  payload jsonb not null,
  status text not null default 'new' check (status in ('new','in review','confirmed','declined','closed')),
  delivery_status text not null default 'pending' check (delivery_status in ('pending','sent','retry','disabled')),
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  delete_after timestamptz not null
);
create index if not exists lm_requests_filter on public.lm_requests(type,status,created_at desc);
create index if not exists lm_requests_expiry on public.lm_requests(delete_after);
create table if not exists public.lm_rate_limits (
  network_hash text primary key,
  window_start timestamptz not null,
  attempts integer not null
);
create table if not exists public.lm_content_drafts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('apartment','unit','business','commercial','page','faq','hotel','gallery','settings')),
  slug text not null,
  content jsonb not null,
  publication_status text not null default 'draft' check (publication_status in ('draft','published')),
  updated_at timestamptz not null default now(),
  unique(kind,slug)
);
create table if not exists public.lm_audit_events (
  id uuid primary key default gen_random_uuid(), actor_id uuid, action text not null,
  record_id uuid, created_at timestamptz not null default now()
);
-- Future reservation/payment references only. No collection, provider or payment endpoint is enabled.
create table if not exists public.lm_reservations (
  id uuid primary key default gen_random_uuid(), request_id uuid references public.lm_requests(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  quoted_amount_minor bigint check (quoted_amount_minor > 0), currency char(3) default 'GEL',
  payment_enabled boolean not null default false check (payment_enabled = false),
  provider_reference text unique, created_at timestamptz not null default now()
);
alter table public.lm_requests enable row level security;
alter table public.lm_rate_limits enable row level security;
alter table public.lm_content_drafts enable row level security;
alter table public.lm_audit_events enable row level security;
alter table public.lm_reservations enable row level security;
-- There are intentionally no anon/authenticated policies or grants: dashboard/auth is disabled.
revoke all on public.lm_requests, public.lm_rate_limits, public.lm_content_drafts, public.lm_audit_events, public.lm_reservations from anon, authenticated;
grant all on public.lm_requests, public.lm_rate_limits, public.lm_content_drafts, public.lm_audit_events, public.lm_reservations to service_role;

create or replace function public.accept_lm_request(p_key uuid, p_fingerprint text, p_network text, p_payload jsonb, p_retention_days integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare existing public.lm_requests%rowtype; request_id uuid; attempts integer;
begin
  if p_retention_days not between 1 and 999 then raise exception 'Invalid retention'; end if;
  -- Serialize duplicate keys, then atomically increment the durable abuse counter.
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select * into existing from public.lm_requests where idempotency_key=p_key;
  if found then
    return jsonb_build_object('id',existing.id,'created',false,'conflict',existing.fingerprint <> p_fingerprint);
  end if;
  insert into public.lm_rate_limits(network_hash, window_start, attempts)
  values(p_network,now(),1)
  on conflict(network_hash) do update set
    attempts=case when public.lm_rate_limits.window_start < now()-interval '15 minutes' then 1 else public.lm_rate_limits.attempts+1 end,
    window_start=case when public.lm_rate_limits.window_start < now()-interval '15 minutes' then now() else public.lm_rate_limits.window_start end
  returning public.lm_rate_limits.attempts into attempts;
  if attempts>10 then return jsonb_build_object('limited',true); end if;
  insert into public.lm_requests(idempotency_key,fingerprint,type,locale,payload,delete_after)
  values(p_key,p_fingerprint,p_payload->>'type',p_payload->>'locale',p_payload,now()+make_interval(days=>p_retention_days)) returning id into request_id;
  return jsonb_build_object('id',request_id,'created',true);
end; $$;
revoke all on function public.accept_lm_request(uuid,text,text,jsonb,integer) from public, anon, authenticated;
grant execute on function public.accept_lm_request(uuid,text,text,jsonb,integer) to service_role;
commit;
