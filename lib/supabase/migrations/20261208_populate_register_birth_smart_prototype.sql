with prototype_flow as (
  select $flow$
  {
    "questions": [
      {
        "id": "where-did-the-birth-take-place",
        "question_text": "Where did the birth take place?",
        "slug": "location",
        "type": "radio",
        "options": [
          { "label": "In a hospital in Nairobi County", "value": "nairobi-hospital", "next_question_id": "how-long-has-it-been-since-the-baby-was-born" },
          { "label": "In a hospital in another county", "value": "other-hospital", "next_question_id": "how-long-has-it-been-since-the-baby-was-born" },
          { "label": "At home or outside a health facility (Nairobi County)", "value": "nairobi-home", "next_question_id": "how-long-has-it-been-since-the-baby-was-born" },
          { "label": "At home or outside a health facility (Another county)", "value": "other-home", "next_question_id": "how-long-has-it-been-since-the-baby-was-born" }
        ]
      },
      {
        "id": "how-long-has-it-been-since-the-baby-was-born",
        "question_text": "How long has it been since the baby was born?",
        "slug": "time",
        "type": "radio",
        "options": [
          { "label": "Less than 30 days", "value": "under-30-days", "result_id": "too-early-wait-until-day-31" },
          { "label": "30 days to 6 months", "value": "30-days-to-6-months", "next_question_id": "will-the-father-cooperate-in-providing-identification-and-appearing-in-person" },
          { "label": "More than 6 months", "value": "over-6-months", "result_id": "late-registration" }
        ]
      },
      {
        "id": "will-the-father-cooperate-in-providing-identification-and-appearing-in-person",
        "question_text": "Will the father cooperate in providing identification and appearing in person?",
        "slug": "father",
        "type": "radio",
        "options": [
          { "label": "Yes, the father can cooperate", "value": "father-cooperates", "result_id": "standard-registration-father-cooperates" },
          { "label": "No, the father refuses or cannot be contacted", "value": "father-refuses", "result_id": "single-parent-registration" }
        ]
      }
    ],
    "results": [
      {
        "id": "too-early-wait-until-day-31",
        "title": "Too Early (Wait until day 31)",
        "content": "You cannot apply yet. The hospital record will not appear in the eCitizen system until at least 30 days after the birth. Use this time to prepare: confirm both parents' IDs are valid, get an Acknowledgement of Birth Notification from the assistant chief (if born at home), and ensure you have at least KSh 215 in your M-Pesa wallet.",
        "fee_summary": "KSh 0 (Wait to pay)",
        "documents_required": ["Hospital Birth Notification or Chief's ABN", "Mother's ID/Passport", "Father's ID/Passport (if applicable)"],
        "warning_text": "Do not attempt to apply before day 31, the system will reject the application.",
        "official_url": ""
      },
      {
        "id": "late-registration",
        "title": "Late Registration",
        "content": "Because it has been more than 6 months, this is a late registration. You cannot complete this online. You must visit the Civil Registrar in your county of birth in person for vetting.",
        "fee_summary": "KSh 700 (KSh 500 late fee + KSh 200 certificate)",
        "documents_required": ["Birth Notification or Chief's ABN (if available)", "Clinic/Immunization Card", "Parents' IDs", "School records (if applicable)", "Chief's letter"],
        "warning_text": "Late registration requires in-person vetting. If you have no documents at all, the Registrar may refuse the application.",
        "official_url": "https://dcrs.ecitizen.go.ke/"
      },
      {
        "id": "standard-registration-father-cooperates",
        "title": "Standard Registration (Father Cooperates)",
        "content": "You can proceed with the standard current registration. Since the birth was in Nairobi, you can upload documents online. If born in another county, you pay online but submit papers in person to the local registrar.",
        "fee_summary": "KSh 210 (KSh 200 + KSh 10 eCitizen fee)",
        "documents_required": ["Hospital Birth Notification (both sides)", "Mother's ID/Passport", "Father's ID/Passport"],
        "warning_text": "Do not laminate the certificate. If the father's name is on the notification, you must bring his ID to the appointment.",
        "official_url": "https://dcrs.ecitizen.go.ke/"
      },
      {
        "id": "single-parent-registration",
        "title": "Single Parent Registration",
        "content": "You can register the birth with only the mother's details. The father's name will be left blank. Warning: Adding the father's name later will cost KSh 1,000 and requires both parents to appear in person to sign a joint consent affidavit, or a court order if paternity is disputed.",
        "fee_summary": "KSh 210 (KSh 200 + KSh 10 eCitizen fee)",
        "documents_required": ["Hospital Birth Notification (both sides)", "Mother's ID/Passport"],
        "warning_text": "Do not expect to \"add it cheaply later.\" Re-registration is expensive and requires the father's cooperation.",
        "official_url": "https://dcrs.ecitizen.go.ke/"
      }
    ]
  }
  $flow$::jsonb as flow
), updated_prototype as (
  update public.government_services as service
  set smart_answer_flow = prototype_flow.flow,
      content = jsonb_set(service.content, '{smart_answer_flow}', prototype_flow.flow, true),
      updated_at = now()
  from prototype_flow
  where service.slug = 'register-birth-smart'
    and service.template_type = 'smart_answer'
    and service.is_published = false
  returning service.id, service.slug, service.is_published, service.smart_answer_flow
)
select id, slug, is_published,
       jsonb_array_length(smart_answer_flow->'questions') as question_count,
       jsonb_array_length(smart_answer_flow->'results') as result_count
from updated_prototype;
