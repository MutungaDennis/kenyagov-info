import GovernmentFormEditor from "@/components/forms/admin/GovernmentFormEditor";

type PageProps = { params: Promise<{ id: string }> };

export default async function EditGovernmentFormPage({ params }: PageProps) {
  const { id } = await params;
  return <GovernmentFormEditor id={id} />;
}
