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
