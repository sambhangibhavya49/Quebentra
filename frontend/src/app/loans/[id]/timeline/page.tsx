import { redirect } from "next/navigation";

export default function LegacyLoanTimelineRedirect({
  params,
}: {
  params: { id: string };
}) {
  redirect(`/audit/${params.id}`);
}
