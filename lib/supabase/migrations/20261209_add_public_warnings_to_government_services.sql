alter table public.government_services
  add column if not exists public_warnings jsonb;

create or replace function public.save_government_service(
  p_document jsonb,
  p_category_id text default null,
  p_heading text default 'General'
) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  sid text := coalesce(nullif(p_document->>'_id',''), gen_random_uuid()::text);
  service_template text := coalesce(nullif(p_document->>'template_type',''), 'default');
  service_flow jsonb := nullif(p_document->'smart_answer_flow', 'null'::jsonb);
  service_public_warnings jsonb := nullif(p_document->'public_warnings', 'null'::jsonb);
begin
  if service_template not in ('default', 'smart_answer') then
    raise exception 'template_type must be default or smart_answer';
  end if;
  if service_flow is not null and jsonb_typeof(service_flow) <> 'object' then
    raise exception 'smart_answer_flow must be an object';
  end if;
  if service_public_warnings is not null and jsonb_typeof(service_public_warnings) <> 'array' then
    raise exception 'public_warnings must be an array or null';
  end if;

  insert into public.government_services(
    id, content, is_published, template_type, smart_answer_flow, public_warnings
  )
  values (
    sid, p_document, coalesce(p_document->>'status','draft')='published',
    service_template, service_flow, service_public_warnings
  )
  on conflict(id) do update set
    content = excluded.content,
    is_published = excluded.is_published,
    template_type = excluded.template_type,
    smart_answer_flow = excluded.smart_answer_flow,
    public_warnings = case
      when p_document ? 'public_warnings' then excluded.public_warnings
      else government_services.public_warnings
    end,
    updated_at = now();

  if nullif(p_category_id,'') is not null then
    insert into public.service_category_links(category_id, service_id, heading)
    values(p_category_id, sid, coalesce(nullif(p_heading,''),'General'))
    on conflict do nothing;
  end if;
  return sid;
end $$;

revoke all on function public.save_government_service(jsonb, text, text) from public, anon;
grant execute on function public.save_government_service(jsonb, text, text) to authenticated, service_role;
