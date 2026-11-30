"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import BiographyLinkEditor from "@/components/admin/BiographyLinkEditor";

type DocumentRecord = {
  id?: string;
  title?: string | null;
  short_title?: string | null;
  slug?: string | null;
  document_type_id?: string | null;
  publication_date?: string | null;
  publisher_text?: string | null;
  summary?: string | null;
  description?: string | null;
  status?: string | null;
  official_source_url?: string | null;
};

type DocumentEditorProps = {
  document?: DocumentRecord | null;
  types?: Array<{ id: string; name: string }>;
};

export default function DocumentEditor({ document, types = [] }: DocumentEditorProps) {
  const router = useRouter(); const [saving,setSaving]=useState(false); const [error,setError]=useState("");
  const [summary, setSummary] = useState(document?.summary || "");
  const [description, setDescription] = useState(document?.description || "");
  async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setSaving(true);setError("");const form=new FormData(e.currentTarget);const body=Object.fromEntries(form.entries());const url=document?.id?`/api/admin/documents/${document.id}`:"/api/admin/documents";try{const res=await fetch(url,{method:document?.id?"PATCH":"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify(body)});const json=await res.json();if(!res.ok){setError(json.error||"Could not save document");return;}router.push(`/admin/documents/${json.id||document?.id||""}`);router.refresh();}catch{setError("Could not save document. Check your connection and try again.");}finally{setSaving(false);}}
  return <form onSubmit={submit}>
    {error&&<div className="govuk-error-summary"><div className="govuk-error-summary__body">{error}</div></div>}
    <div className="govuk-form-group"><label className="govuk-label govuk-label--m" htmlFor="title">Title</label><input className="govuk-input" id="title" name="title" required defaultValue={document?.title||""}/></div>
    <div className="govuk-form-group"><label className="govuk-label" htmlFor="short_title">Short title</label><input className="govuk-input" id="short_title" name="short_title" defaultValue={document?.short_title||""}/></div>
    <div className="govuk-form-group"><label className="govuk-label" htmlFor="slug">Slug</label><input className="govuk-input" id="slug" name="slug" required defaultValue={document?.slug||""}/></div>
    <div className="govuk-form-group"><label className="govuk-label" htmlFor="document_type_id">Document type</label><select className="govuk-select" id="document_type_id" name="document_type_id" defaultValue={document?.document_type_id||""}><option value="">Select</option>{types.map((type)=><option value={type.id} key={type.id}>{type.name}</option>)}</select></div>
    <div className="govuk-form-group"><label className="govuk-label" htmlFor="publication_date">Publication date</label><input className="govuk-input govuk-input--width-10" type="date" id="publication_date" name="publication_date" defaultValue={document?.publication_date||""}/></div>
    <div className="govuk-form-group"><label className="govuk-label" htmlFor="publisher_text">Publisher as printed</label><input className="govuk-input" id="publisher_text" name="publisher_text" defaultValue={document?.publisher_text||""}/></div>
    <BiographyLinkEditor fieldId="document-summary" fieldName="summary" label="Summary" rows={4} value={summary} onChange={setSummary} />
    <BiographyLinkEditor fieldId="document-overview" fieldName="description" label="Overview" rows={8} value={description} onChange={setDescription} />
    <div className="govuk-form-group"><label className="govuk-label" htmlFor="status">Status</label><select className="govuk-select" id="status" name="status" defaultValue={document?.status||"Current"}>{['Draft','Current','Superseded','Historical','Withdrawn','Archived'].map(v=><option key={v}>{v}</option>)}</select></div>
    <div className="govuk-form-group"><label className="govuk-label" htmlFor="official_source_url">Official source URL</label><input className="govuk-input" type="url" id="official_source_url" name="official_source_url" defaultValue={document?.official_source_url||""}/></div>
    <button className="govuk-button" disabled={saving}>{saving?"Saving…":"Save document"}</button>
  </form>;
}
