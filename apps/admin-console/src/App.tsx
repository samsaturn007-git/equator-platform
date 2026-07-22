/**
 * Internal-only concierge cockpit (DSH-04, PRD-11). Deploys behind
 * VPN/IP-allowlist as admin.equator.internal — never public.
 * Tenant list + manual send arrive Week 4; conversation view Week 5.
 */
export default function App() {
  return (
    <div className="min-h-screen bg-neutral-950 p-8 text-neutral-100">
      <h1 className="text-xl font-semibold">Equator Admin — Concierge Cockpit</h1>
      <p className="mt-2 max-w-lg text-sm text-neutral-400">
        v0 shell. Weeks 4–6 (PRD-05 §DSH-04): tenant list, conversation view, manual reply through
        the Gateway, approvals log — every concierge action flows through the same pipes the agent
        will use.
      </p>
    </div>
  );
}
