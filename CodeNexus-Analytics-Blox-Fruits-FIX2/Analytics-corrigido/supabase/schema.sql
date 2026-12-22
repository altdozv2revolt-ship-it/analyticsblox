-- CodeNexus Analytics · execute no SQL Editor do Supabase
create extension if not exists pgcrypto;

create table if not exists public.analytics_events (
 id uuid primary key default gen_random_uuid(),
 session_id text not null check (length(session_id) between 20 and 50),
 event_name text not null check (event_name in ('page_view','stage','session_end','navigation')),
 stage text check (stage is null or stage in ('entrada','navegacao','escolha_fruta','formulario','concluido')),
 page_path text not null default '/' check (length(page_path)<=180),
 device text check (device in ('desktop','mobile','tablet')),
 browser text check (length(browser)<=30),
 created_at timestamptz not null default now()
);
create index if not exists analytics_events_created_at_idx on public.analytics_events(created_at desc);
create index if not exists analytics_events_session_idx on public.analytics_events(session_id,created_at desc);
alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from anon,authenticated;
drop policy if exists "Admins read analytics" on public.analytics_events;
create policy "Admins read analytics" on public.analytics_events for select to authenticated
 using ((auth.jwt()->'app_metadata'->>'role')='admin');

create table if not exists public.site_requests (
 id uuid primary key default gen_random_uuid(),
 submission_id text not null unique check(length(submission_id)<=100),
 roblox_nick text not null check(length(roblox_nick) between 3 and 20),
 fruit text not null check(length(fruit) between 1 and 60),
 avatar_url text,
 status text not null default 'recebida' check(status in ('recebida','em_analise','concluida','recusada')),
 created_at timestamptz not null default now()
);
create index if not exists site_requests_created_at_idx on public.site_requests(created_at desc);
alter table public.site_requests enable row level security;
revoke all on public.site_requests from anon,authenticated;
drop policy if exists "Admins read requests" on public.site_requests;
create policy "Admins read requests" on public.site_requests for select to authenticated
 using ((auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists "Admins update requests" on public.site_requests;
create policy "Admins update requests" on public.site_requests for update to authenticated
 using ((auth.jwt()->'app_metadata'->>'role')='admin')
 with check ((auth.jwt()->'app_metadata'->>'role')='admin');

-- Ative Realtime nas duas tabelas no painel Supabase (Database > Publications).
-- Retenção sugerida: eventos 90 dias; solicitações 30 dias.
-- Configure uma scheduled function/cron no Supabase para executar periodicamente:
-- delete from public.analytics_events where created_at < now() - interval '90 days';
-- delete from public.site_requests where created_at < now() - interval '30 days';
-- Service role key permanece apenas nas Netlify Functions.


-- Grants are required in addition to RLS policies; RLS only filters permitted rows.
grant select on public.analytics_events to authenticated;
grant select on public.site_requests to authenticated;
grant update(status) on public.site_requests to authenticated;

-- Adiciona as tabelas à publicação Realtime sem falhar se já estiverem incluídas.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'analytics_events') then
    alter publication supabase_realtime add table public.analytics_events;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_requests') then
    alter publication supabase_realtime add table public.site_requests;
  end if;
end $$;

-- Correção: permissões explícitas (não apaga dados)
grant usage on schema public to service_role, authenticated;
grant select, insert on public.analytics_events to service_role;
grant select, insert, update on public.site_requests to service_role;
grant select on public.analytics_events, public.site_requests to authenticated;
grant update(status) on public.site_requests to authenticated;
alter table public.analytics_events drop constraint if exists analytics_events_event_name_check;
alter table public.analytics_events add constraint analytics_events_event_name_check
  check (event_name in ('page_view','stage','session_start','session_end','navigation'));
notify pgrst, 'reload schema';
