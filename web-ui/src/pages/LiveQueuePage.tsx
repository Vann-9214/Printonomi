import { useAuth } from "../context/AuthContext";
import { PublicQueueBoard } from "../components/PublicQueueBoard";

export function LiveQueuePage() {
  const { publicQueue, ownedQueueIds } = useAuth();

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-4 pb-24 sm:px-8 lg:h-full lg:px-12 lg:py-4">
      <PublicQueueBoard queue={publicQueue} ownedQueueIds={ownedQueueIds} />
    </div>
  );
}
