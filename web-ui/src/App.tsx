import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  FileArrowUp,
  ListChecks,
  Printer,
  Queue,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { StatusPill } from "./components/StatusPill";
import { AccountBadge } from "./components/AccountBadge";
import { PortfolioDemoBanner } from "./components/PortfolioDemoBanner";
import { AuthLandingPage } from "./pages/AuthLandingPage";
import { PrintStudioPage } from "./pages/PrintStudioPage";
import { CheckoutPreviewPage } from "./pages/CheckoutPreviewPage";
import { MyJobsPage } from "./pages/MyJobsPage";
import { LiveQueuePage } from "./pages/LiveQueuePage";
import { OperatorPage } from "./pages/OperatorPage";
import { KioskPreviewPage } from "./pages/KioskPreviewPage";
import { IS_CLOUD_DEMO } from "./lib/apiClient";

function AppShell() {
  const { loading, user, hasEnteredApp, publicQueue, myActiveCount, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isLanding = location.pathname === "/";
  const isOperator = user?.role === "operator";

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-semibold" style={{ color: "var(--text-secondary)" }}>
        Connecting to Printonomi...
      </div>
    );
  }

  // Operator-scoped navbar (PC-06 & MOB-06: Operator Console | Live Queue ONLY)
  const navItems = isOperator
    ? [
        { to: "/operator", label: "Operator Console", icon: SlidersHorizontal, badge: 0 },
        { to: "/live-queue", label: "Live Queue", icon: Queue, badge: 0 },
      ]
    : [
        { to: "/studio", label: "Print Studio", icon: FileArrowUp, badge: 0 },
        { to: "/my-jobs", label: "My Jobs", icon: ListChecks, badge: myActiveCount },
        { to: "/live-queue", label: "Live Queue", icon: Queue, badge: 0 },
      ];

  return (
    <div className="min-h-screen">
      <PortfolioDemoBanner />

      {/* Desktop & Mobile Top Navigation (hidden on default Auth/Guest landing) */}
      {!isLanding && (
        <header
          className="sticky top-0 z-30 border-b"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-crisp)",
          }}
        >
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            {/* Brand */}
            <button
              type="button"
              onClick={() => navigate(isOperator ? "/operator" : "/studio")}
              className="flex items-center gap-2 text-left"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-[10px] text-white"
                style={{ backgroundColor: "var(--action-primary)" }}
              >
                <Printer size={19} weight="bold" />
              </span>
              <span className="text-base font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
                Printonomi
              </span>
            </button>

            {/* Desktop Segmented Pill Nav */}
            <nav
              aria-label="Primary Navigation"
              className="hidden items-center gap-1 rounded-full p-1 md:flex"
              style={{ backgroundColor: "var(--bg-elevated)" }}
            >
              {navItems.map(({ to, label, icon: Icon, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `tactile-press inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
                      isActive ? "shadow-xs" : ""
                    }`
                  }
                  style={({ isActive }) => ({
                    backgroundColor: isActive ? "var(--bg-surface)" : "transparent",
                    color: isActive ? "var(--text-brand)" : "var(--text-secondary)",
                  })}
                >
                  <Icon size={15} weight="bold" />
                  <span>{label}</span>
                  {badge > 0 && (
                    <span
                      className="font-mono-tabular rounded-full px-1.5 py-0.2 text-[10px] font-bold text-white"
                      style={{ backgroundColor: "var(--action-primary)" }}
                    >
                      {badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>

            {/* Right Status + Account Capsule */}
            <div className="flex items-center gap-2">
              <StatusPill status={publicQueue.machine_status} compact />
              <AccountBadge
                user={user}
                onLogout={handleLogout}
                onSignInClick={() => navigate("/")}
              />
            </div>
          </div>
        </header>
      )}

      <main>
        <Routes>
          <Route
            path="/"
            element={
              user ? (
                <Navigate to={user.role === "operator" ? "/operator" : "/studio"} replace />
              ) : (
                <AuthLandingPage />
              )
            }
          />
          <Route
            path="/studio"
            element={hasEnteredApp ? <PrintStudioPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/checkout"
            element={hasEnteredApp ? <CheckoutPreviewPage /> : <Navigate to="/" replace />}
          />
          <Route
            path="/my-jobs"
            element={hasEnteredApp ? <MyJobsPage /> : <Navigate to="/" replace />}
          />
          <Route path="/live-queue" element={<LiveQueuePage />} />
          <Route path="/operator" element={<OperatorPage />} />
          {IS_CLOUD_DEMO && <Route path="/kiosk-preview" element={<KioskPreviewPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Mobile Bottom Segmented Pill Bar (MOB-01..MOB-06) */}
      {!isLanding && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed right-0 bottom-0 left-0 z-30 border-t px-3 py-2 md:hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-crisp)",
          }}
        >
          <div
            className="mx-auto grid max-w-md gap-1 rounded-full p-1"
            style={{
              backgroundColor: "var(--bg-elevated)",
              gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
            }}
          >
            {navItems.map(({ to, label, icon: Icon, badge }) => (
              <NavLink
                key={to}
                to={to}
                className="tactile-press flex min-h-[48px] flex-col items-center justify-center rounded-full px-2 py-1 text-[11px] font-semibold"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? "var(--bg-surface)" : "transparent",
                  color: isActive ? "var(--text-brand)" : "var(--text-secondary)",
                })}
              >
                <div className="relative">
                  <Icon size={18} weight="bold" />
                  {badge > 0 && (
                    <span
                      className="font-mono-tabular absolute -top-1.5 -right-3 rounded-full px-1 text-[9px] font-bold text-white"
                      style={{ backgroundColor: "var(--action-primary)" }}
                    >
                      {badge}
                    </span>
                  )}
                </div>
                <span className="mt-0.5 truncate">{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
