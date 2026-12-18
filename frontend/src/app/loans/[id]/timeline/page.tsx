export default function LoanTimelinePage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Tamper-Evident Audit Timeline</h1>
      <p className="mt-2 text-sm text-slate-600">
        Stub: Loan ID {params.id} — Off-chain IPFS hashes & on-chain verification events.
      </p>
    </main>
  );
}
