with flow_data as (
  select jsonb_build_object(
    'questions', jsonb_build_array(
      jsonb_build_object('id','birth-location','question_text','Where was the child born?','slug','birth-location','type','radio','options',jsonb_build_array(
        jsonb_build_object('label','In Nairobi County','value','nairobi','next_question_id','birth-place'),
        jsonb_build_object('label','Outside Nairobi County','value','outside-nairobi','result_id','outside-nairobi')
      )),
      jsonb_build_object('id','birth-place','question_text','Was the child born in a hospital or at home?','slug','birth-place','type','radio','options',jsonb_build_array(
        jsonb_build_object('label','In a hospital','value','hospital','next_question_id','time-elapsed'),
        jsonb_build_object('label','At home','value','home','result_id','home-birth')
      )),
      jsonb_build_object('id','time-elapsed','question_text','Has it been at least 30 days since the child was born?','slug','time-elapsed','type','radio','options',jsonb_build_array(
        jsonb_build_object('label','Yes','value','over-30-days','next_question_id','father-details'),
        jsonb_build_object('label','No','value','under-30-days','result_id','wait-30-days')
      )),
      jsonb_build_object('id','father-details','question_text','Can you provide the father’s National ID or passport details?','slug','father-details','type','radio','options',jsonb_build_array(
        jsonb_build_object('label','Yes','value','yes','result_id','nairobi-online'),
        jsonb_build_object('label','No','value','no','result_id','father-details-unavailable')
      ))
    ),
    'results', jsonb_build_array(
      jsonb_build_object('id','outside-nairobi','title','Submit your papers in person','content','The current service guide says that if the birth was outside Nairobi County, you pay online and submit the papers in person. Confirm the right Civil Registration office and current instructions before travelling.','fee_summary','Confirm the current fee and payment instructions on eCitizen.','documents_required',jsonb_build_array('Hospital Birth Notification, both sides','Mother and father’s National IDs or passports','Assistant Chief’s birth notification slip if the child was born at home'),'warning_text','Requirements can vary by county. Confirm the current process with Civil Registration before paying.','official_url','https://dcrs.ecitizen.go.ke/'),
      jsonb_build_object('id','home-birth','title','Get the home-birth notification slip','content','The current service guide lists an Assistant Chief’s birth notification slip for a child born at home. Contact the relevant Civil Registration office to confirm the accepted documents and submission route.','fee_summary','Confirm any fee and payment instructions on eCitizen.','documents_required',jsonb_build_array('Assistant Chief’s birth notification slip','Mother and father’s National IDs or passports'),'warning_text','This prototype is a draft. Confirm local requirements with the Civil Registration Department before applying.','official_url','https://dcrs.ecitizen.go.ke/'),
      jsonb_build_object('id','wait-30-days','title','Wait before applying','content','The current service guide says you must wait at least 30 days after the child is born before applying. If you are unsure how this applies to your situation, confirm with Civil Registration before making a payment.','fee_summary','Do not pay until you are ready to apply.','documents_required',jsonb_build_array('Hospital Birth Notification'),'warning_text','This prototype is a draft and does not replace current official instructions.','official_url','https://dcrs.ecitizen.go.ke/'),
      jsonb_build_object('id','nairobi-online','title','Apply online through eCitizen','content','The current guide says applicants for births in Nairobi can upload scans online after the 30-day waiting period. Prepare clear scans of the Birth Notification and parents’ identity documents, then confirm the live eCitizen instructions and fee before submitting.','fee_summary','Confirm the current fee and payment steps on eCitizen.','documents_required',jsonb_build_array('Clear scans of both sides of the hospital Birth Notification','Clear scans of the mother and father’s National IDs or passports'),'warning_text','Only pay through the official eCitizen service. Fees and instructions may change.','official_url','https://dcrs.ecitizen.go.ke/'),
      jsonb_build_object('id','father-details-unavailable','title','Continue with the details you have','content','The current guide says that if one parent’s details are unavailable, select “No” to move forward in the eCitizen application. Provide accurate information and follow any instructions the official service shows.','fee_summary','Confirm the current fee and payment steps on eCitizen.','documents_required',jsonb_build_array('Clear scans of the hospital Birth Notification','Available parent identity documents'),'warning_text','This prototype is a draft. If the form does not allow you to proceed, contact Civil Registration before paying.','official_url','https://dcrs.ecitizen.go.ke/')
    )
  ) as flow
), source_service as (
  select gen_random_uuid()::text as new_id, service.content, flow_data.flow
  from public.government_services service
  cross join flow_data
  where service.slug = 'register-birth-locally'
    and not exists (select 1 from public.government_services existing where existing.slug = 'register-birth-smart')
  limit 1
)
insert into public.government_services(id, content, is_published, template_type, smart_answer_flow)
select new_id,
  jsonb_set(
    jsonb_set(
      jsonb_set(content, '{_id}', to_jsonb(new_id), true),
      '{title}', to_jsonb('Register a birth locally — Smart Answer prototype'::text), true
    ),
    '{slug,current}', to_jsonb('register-birth-smart'::text), true
  ) || jsonb_build_object('status','draft','template_type','smart_answer','smart_answer_flow',flow),
  false,
  'smart_answer',
  flow
from source_service;
