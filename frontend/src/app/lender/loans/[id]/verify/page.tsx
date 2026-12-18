export default function LenderVerifyPage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Final Agreement & Verification</h1>
      <p className="mt-2 text-sm text-slate-600">
        Stub: Loan ID {params.id} — Upload final agreement, confirm fields, and run 3-way verification.
      </p>
    </main>
  );
}
