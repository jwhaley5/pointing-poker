import type {
  Member,
  Observer,
  RoundHistory,
  Snapshot,
} from "@pointing-poker/shared-types"
import { calculateAverageFromVotes, closestCard } from "../../utils"

interface MembersSidebarProps {
  snap: Snapshot
}

export function MembersSidebar({ snap }: MembersSidebarProps) {
  return (
    <aside className="space-y-4">
      <div className="card bg-base-200 p-4">
        <h3 className="font-semibold mb-2">Members</h3>
        <ul className="space-y-1">
          {snap.members
            .filter((member: Member) => member.present)
            .map((member: Member) => (
              <li
                key={member.memberId}
                className={`flex min-w-0 items-center gap-2 ${
                  member.memberId === snap.currentMemberId
                    ? "font-bold text-primary"
                    : ""
                }`}
              >
                <span aria-hidden="true">•</span>
                <span className="truncate">
                  {member.name}
                  {member.memberId === snap.currentMemberId ? " (You)" : ""}
                </span>
              </li>
            ))}
        </ul>

        {snap.observers.length > 0 && (
          <>
            <h4 className="font-medium mt-4 mb-2 text-sm">Observers</h4>
            <ul className="space-y-1 text-sm opacity-70">
              {snap.observers
                .filter((observer: Observer) => observer.present)
                .map((observer: Observer) => (
                  <li
                    key={observer.observerId}
                    className={`flex min-w-0 items-center gap-2 ${
                      observer.observerId === snap.currentObserverId
                        ? "font-bold text-secondary"
                        : ""
                    }`}
                  >
                    <span aria-hidden="true">•</span>
                    <span className="truncate">
                      {observer.name}
                      {observer.observerId === snap.currentObserverId
                        ? " (You)"
                        : ""}
                    </span>
                  </li>
                ))}
            </ul>
          </>
        )}
      </div>
      <div className="card bg-base-200 p-4">
        <h3 className="font-semibold mb-2">Round History</h3>
        {snap.historyTruncated && <p className="text-sm">Older rounds hidden in this long meeting.</p>}
        {snap.roundHistory.length === 0 && !snap.historyTruncated ? (
          <p className="text-sm opacity-70">No completed rounds yet</p>
        ) : (
          <ul className="space-y-1">
            {snap.roundHistory.map((round: RoundHistory) => (
              <li
                key={round.roundNumber}
                className="text-sm p-2 bg-base-300 rounded hover:bg-base-100"
              >
                <div className="truncate">{round.title}</div>
                {round.completedAt && (
                  <div className="text-base-content/50">
                    Finished:{" "}
                    {new Date(round.completedAt).toLocaleString("en-US", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </div>
                )}
                <div className="flex items-center gap-1 text-base-content/50">
                  <p>
                    Average:{" "}
                    <span className="text-primary font-bold">
                      {calculateAverageFromVotes(round.votes)?.toFixed(2)} (
                      {closestCard(calculateAverageFromVotes(round.votes) ?? 0)}
                      )
                    </span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}
