export default function BorrowerLoanDetailPage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Borrower Loan & KFS Review</h1>
      <p className="mt-2 text-sm text-slate-600">
        Stub: Loan ID {params.id} — Review Key Fact Statement (KFS) and accept terms.
      </p>
    </main>
  );
}
