begin;
create table if not exists public.mmi_visits (
 id uuid primary key, started_at timestamptz not null default now(),
 last_seen timestamptz not null default now(), country text not null,
 source text not null, device text not null, views bigint not null default 1
);
create table if not exists public.mmi_visit_pages (
 visit_id uuid not null references public.mmi_visits(id) on delete cascade,
 page text not null, views bigint not null default 1, primary key(visit_id,page)
);
alter table public.mmi_visits enable row level security;
alter table public.mmi_visit_pages enable row level security;
revoke all on public.mmi_visits,public.mmi_visit_pages from public,anon,authenticated;
create index if not exists mmi_visits_started_idx on public.mmi_visits(started_at);
create index if not exists mmi_visits_last_seen_idx on public.mmi_visits(last_seen);
create or replace function public.mmi_visit_record(p_id uuid,p_page text,p_source text,p_device text,p_view boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
 h jsonb := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 c text := upper(coalesce(h->>'cf-ipcountry',''));
 s text := lower(coalesce(p_source,''));
 d text := coalesce(p_device,'');
begin
 if p_id is null or p_view is null then return; end if;
 if c !~ '^[A-Z]{2}$' or c='XX' then c:='??'; end if;
 if s !~ '^[a-z0-9][a-z0-9.-]{0,99}$' then s:='ismeretlen'; end if;
 if d not in ('mobil','asztali','tablet') then d:='ismeretlen'; end if;
 if p_view then
   if p_page is null or p_page not in ('/','/szolgaltatasok.html','/galeria.html','/hasznalt-alkatreszek.html','/partnerek.html','/kapcsolat.html','/mmi-2g-specialista.html','/mmi-3g-frissites.html','/alkatreszek/2g/','/alkatreszek/3g/','/alkatreszek/kategoria.html') then return; end if;
   insert into public.mmi_visits(id,country,source,device) values(p_id,c,s,d)
   on conflict(id) do update set last_seen=now(),views=public.mmi_visits.views+1;
   insert into public.mmi_visit_pages(visit_id,page) values(p_id,p_page)
   on conflict(visit_id,page) do update set views=public.mmi_visit_pages.views+1;
 else
   update public.mmi_visits set last_seen=now() where id=p_id and last_seen>now()-interval '30 minutes';
 end if;
end $$;
create or replace function public.mmi_visit_total()
returns bigint language sql stable security definer set search_path = '' as $$
 select count(*) from public.mmi_visits;
$$;
create or replace function public.mmi_visit_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
 today date := (now() at time zone 'Europe/Budapest')::date;
begin
 if not exists(select 1 from public.admin_roles where user_id=auth.uid() and role in ('super_admin','editor')) then
  raise exception 'Access denied' using errcode='42501';
 end if;
 return jsonb_build_object(
 'total',(select count(*) from public.mmi_visits),
 'today',(select count(*) from public.mmi_visits where (started_at at time zone 'Europe/Budapest')::date=today),
 'yesterday',(select count(*) from public.mmi_visits where (started_at at time zone 'Europe/Budapest')::date=today-1),
 'week',(select count(*) from public.mmi_visits where (started_at at time zone 'Europe/Budapest')::date>=today-6),
 'month',(select count(*) from public.mmi_visits where (started_at at time zone 'Europe/Budapest')::date>=today-29),
 'online',(select count(*) from public.mmi_visits where last_seen>now()-interval '5 minutes'),
 'views',(select coalesce(sum(views),0) from public.mmi_visits),
 'daily',(select coalesce(jsonb_agg(jsonb_build_object('label',g.day::date,'value',(select count(*) from public.mmi_visits where (started_at at time zone 'Europe/Budapest')::date=g.day::date)) order by g.day),'[]'::jsonb) from generate_series((today-6)::timestamp,today::timestamp,interval '1 day') g(day)),
 'countries',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from (select country as label,count(*) as value from public.mmi_visits where started_at>=now()-interval '30 days' group by country order by value desc,label limit 50)t),
 'sources',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from (select source as label,count(*) as value from public.mmi_visits where started_at>=now()-interval '30 days' group by source order by value desc,label limit 50)t),
 'devices',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from (select device as label,count(*) as value from public.mmi_visits where started_at>=now()-interval '30 days' group by device order by value desc,label)t),
 'pages',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from (select p.page as label,sum(p.views) as value from public.mmi_visit_pages p join public.mmi_visits v on v.id=p.visit_id where v.started_at>=now()-interval '30 days' group by p.page order by value desc,label)t)
 );
end $$;
revoke all on function public.mmi_visit_record(uuid,text,text,text,boolean) from public,anon,authenticated;
revoke all on function public.mmi_visit_total() from public,anon,authenticated;
revoke all on function public.mmi_visit_stats() from public,anon,authenticated;
grant execute on function public.mmi_visit_record(uuid,text,text,text,boolean) to anon,authenticated;
grant execute on function public.mmi_visit_total() to anon,authenticated;
grant execute on function public.mmi_visit_stats() to authenticated;
notify pgrst,'reload schema';
commit;
