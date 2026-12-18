import { redirect } from "next/navigation";

export default function LegacyBorrowerLoanRedirect({
  params,
}: {
  params: { id: string };
}) {
  redirect(`/borrower/dashboard/${params.id}`);
}
