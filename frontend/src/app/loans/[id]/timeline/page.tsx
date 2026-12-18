import { redirect } from "next/navigation";

export default async function LegacyLoanTimelineRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/audit/${id}`);
}
