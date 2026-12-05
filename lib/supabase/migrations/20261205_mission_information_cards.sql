begin;

alter table public.diplomatic_mission_content
  add column if not exists information_cards jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'diplomatic_mission_content_information_cards_array'
      and conrelid = 'public.diplomatic_mission_content'::regclass
  ) then
    alter table public.diplomatic_mission_content
      add constraint diplomatic_mission_content_information_cards_array
      check (jsonb_typeof(information_cards) = 'array');
  end if;
end $$;

commit;
