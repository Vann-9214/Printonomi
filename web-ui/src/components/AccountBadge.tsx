import { SignIn, SignOut, UserCircle } from "@phosphor-icons/react";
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

export function AccountBadge({ user, onLogout, onSignInClick }: AccountBadgeProps) {
  if (!user) {
    return (
      <div
        className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <span className="inline-flex items-center gap-1 font-medium" style={{ color: "var(--text-secondary)" }}>
          <UserCircle size={16} weight="duotone" />
          Guest
        </span>
        <button
          type="button"
          onClick={onSignInClick}
          className="tactile-press inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-white"
          style={{ backgroundColor: "var(--action-primary)" }}
        >
          <SignIn size={13} weight="bold" />
          Sign In
        </button>
      </div>
    );
  }

  const firstName = user.display_name.split(" ")[0];
  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border px-2 py-1 text-xs"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <span
        className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold"
        style={{
          backgroundColor: "var(--bg-highlight)",
          color: "var(--text-brand)",
          border: "1px solid var(--border-sky)",
        }}
      >
        {getInitials(user.display_name)}
      </span>
      <span className="hidden font-semibold sm:inline" style={{ color: "var(--text-primary)" }}>
        {firstName}
      </span>
      <button
        type="button"
        onClick={onLogout}
        title="Log Out"
        className="tactile-press inline-flex items-center gap-1 rounded-full px-2 py-1 font-medium hover:opacity-80"
        style={{
          backgroundColor: "var(--bg-elevated)",
          color: "var(--text-secondary)",
        }}
      >
        <SignOut size={13} weight="bold" />
        <span className="hidden md:inline">Log Out</span>
      </button>
    </div>
  );
}
