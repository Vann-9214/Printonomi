import { useAuth } from "../context/AuthContext";
import { PublicQueueBoard } from "../components/PublicQueueBoard";
import { StatusPill } from "../components/StatusPill";

export function LiveQueuePage() {
  const { publicQueue, ownedQueueIds } = useAuth();

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 lg:pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Live Public Queue
          </h1>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Real-time campus kiosk load — synced automatically via WebSocket.
          </p>
        </div>
        <StatusPill status={publicQueue.machine_status} />
      </div>

      <PublicQueueBoard queue={publicQueue} ownedQueueIds={ownedQueueIds} />
    </div>
  );
}
