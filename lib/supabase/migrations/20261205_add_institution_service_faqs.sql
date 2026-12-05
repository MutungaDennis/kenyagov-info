begin;

alter table public.institution_services
  add column if not exists faqs jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'institution_services_faqs_array'
      and conrelid = 'public.institution_services'::regclass
  ) then
    alter table public.institution_services
      add constraint institution_services_faqs_array
      check (jsonb_typeof(faqs) = 'array');
  end if;
end $$;

commit;
