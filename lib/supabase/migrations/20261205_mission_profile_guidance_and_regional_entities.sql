begin;

alter table public.diplomatic_mission_content
  add column if not exists what_mission_does_not_do text not null default '',
  add column if not exists before_you_visit text not null default '',
  add column if not exists visit_status text not null default 'regular',
  add column if not exists accreditation_bodies jsonb not null default '[]'::jsonb,
  add column if not exists honorary_consulates jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'diplomatic_mission_content_visit_status_check'
      and conrelid = 'public.diplomatic_mission_content'::regclass
  ) then
    alter table public.diplomatic_mission_content
      add constraint diplomatic_mission_content_visit_status_check
      check (visit_status in ('regular', 'appointment_only', 'temporarily_closed'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'diplomatic_mission_content_accreditation_bodies_array'
      and conrelid = 'public.diplomatic_mission_content'::regclass
  ) then
    alter table public.diplomatic_mission_content
      add constraint diplomatic_mission_content_accreditation_bodies_array
      check (jsonb_typeof(accreditation_bodies) = 'array');
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'diplomatic_mission_content_honorary_consulates_array'
      and conrelid = 'public.diplomatic_mission_content'::regclass
  ) then
    alter table public.diplomatic_mission_content
      add constraint diplomatic_mission_content_honorary_consulates_array
      check (jsonb_typeof(honorary_consulates) = 'array');
  end if;
end $$;

commit;
