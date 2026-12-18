import { redirect } from "next/navigation";

export default function LegacyLenderVerifyRedirect({
  params,
}: {
  params: { id: string };
}) {
  redirect(`/verify/${params.id}`);
}
