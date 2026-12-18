import { redirect } from "next/navigation";

export default async function LegacyBorrowerLoanRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/borrower/dashboard/${id}`);
}
