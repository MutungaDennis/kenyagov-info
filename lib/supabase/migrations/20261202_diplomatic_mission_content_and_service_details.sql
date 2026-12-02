begin;

alter table public.institution_services
  add column if not exists category text,
  add column if not exists audience text,
  add column if not exists eligibility text,
  add column if not exists requirements text,
  add column if not exists process text,
  add column if not exists fee_information text,
  add column if not exists processing_time text,
  add column if not exists display_order integer not null default 0;

create table if not exists public.diplomatic_mission_content (
  institution_id uuid primary key references public.institutions(id) on delete cascade,
  visa_eta_guidance text not null default '',
  legalization_guidance text not null default '',
  consular_hours text not null default '',
  holiday_closures jsonb not null default '[]'::jsonb,
  faqs jsonb not null default '[]'::jsonb,
  protocol_guides jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint diplomatic_mission_content_holidays_array check (jsonb_typeof(holiday_closures) = 'array'),
  constraint diplomatic_mission_content_faqs_array check (jsonb_typeof(faqs) = 'array'),
  constraint diplomatic_mission_content_guides_array check (jsonb_typeof(protocol_guides) = 'array')
);

alter table public.diplomatic_mission_content enable row level security;
grant select on public.diplomatic_mission_content to anon, authenticated;
grant insert, update, delete on public.diplomatic_mission_content to authenticated;

create policy diplomatic_mission_content_public_read on public.diplomatic_mission_content
  for select to anon, authenticated
  using (exists (
    select 1 from public.institutions i
    where i.id = institution_id and i.is_active is true
  ));
create policy diplomatic_mission_content_admin_insert on public.diplomatic_mission_content
  for insert to authenticated
  with check ((select private.cg_is_admin()));
create policy diplomatic_mission_content_admin_update on public.diplomatic_mission_content
  for update to authenticated
  using ((select private.cg_is_admin()))
  with check ((select private.cg_is_admin()));
create policy diplomatic_mission_content_admin_delete on public.diplomatic_mission_content
  for delete to authenticated
  using ((select private.cg_is_admin()));

commit;
