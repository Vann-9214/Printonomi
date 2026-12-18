import type { User } from "@shared/contracts/types";

interface AccountBadgeProps {
  user: User | null;
  onLogout: () => void;
  onSignInClick: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getShortDisplayName(user: User): string {
  if (user.role === "operator") return user.display_name || "Shop Admin";
  const parts = user.display_name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
  }
  return parts[0] || "Student";
}

export function AccountBadge({ user, onLogout, onSignInClick }: AccountBadgeProps) {
  // Guest Mode (PC-G1..PC-G5 & MOB-G1..MOB-G5)
  if (!user) {
    return (
      <>
        {/* Mobile compact Guest link */}
        <button
          type="button"
          onClick={onSignInClick}
          className="tactile-press focus-ring inline-flex min-h-[36px] items-center rounded-full px-2 text-xs font-semibold sm:hidden"
          style={{ color: "var(--text-secondary)" }}
        >
          Guest • <span className="ml-1" style={{ color: "var(--action-primary)" }}>Sign In</span>
        </button>

        {/* Desktop FigCraft Guest Capsule */}
        <div
          className="hidden h-[38px] items-center gap-2.5 rounded-full border px-2 pr-3 text-xs sm:inline-flex"
          style={{
            backgroundColor: "var(--palette-slate-50)",
            borderColor: "var(--border-strong)",
          }}
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-bold"
            style={{
              backgroundColor: "var(--bg-highlight)",
              borderColor: "var(--palette-blue-100)",
              color: "var(--text-primary)",
            }}
          >
            G
          </span>
          <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
            Guest Mode
          </span>
          <button
            type="button"
            onClick={onSignInClick}
            className="tactile-press focus-ring rounded-full px-1.5 py-0.5 font-bold hover:underline"
            style={{ color: "var(--action-primary)" }}
          >
            Sign In
          </button>
        </div>
      </>
    );
  }

  const initials = user.role === "operator" ? "AD" : getInitials(user.display_name);
  const shortName = getShortDisplayName(user);

  return (
    <>
      {/* Mobile compact Account logout button (MOB-01..MOB-06: "JD • Out" / "AD • Out") */}
      <button
        type="button"
        onClick={onLogout}
        title="Log Out"
        className="tactile-press focus-ring inline-flex min-h-[36px] items-center rounded-full px-2 text-xs font-bold sm:hidden"
        style={{ color: "var(--status-error-text)" }}
      >
        {initials} • Out
      </button>

      {/* Desktop FigCraft Signed-In Capsule */}
      <div
        className="hidden h-[38px] items-center gap-2.5 rounded-full border px-2 pr-3 text-xs sm:inline-flex"
        style={{
          backgroundColor: "var(--palette-slate-50)",
          borderColor: "var(--border-strong)",
        }}
      >
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white"
          style={{ backgroundColor: "var(--action-primary)" }}
        >
          {initials}
        </span>
        <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
          {shortName}
        </span>
        <button
          type="button"
          onClick={onLogout}
          title="Log Out"
          className="tactile-press focus-ring rounded-full px-1.5 py-0.5 font-semibold hover:underline"
          style={{ color: "var(--status-error-text)" }}
        >
          Log Out
        </button>
      </div>
    </>
  );
}
