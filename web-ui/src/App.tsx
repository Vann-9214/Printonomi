import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Printer } from "@phosphor-icons/react";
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
  const isCheckout = location.pathname === "/checkout";
  const isLiveQueue = location.pathname === "/live-queue";
  const isOperator = user?.role === "operator";
  const isGuest = !user;

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  if (loading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center text-sm font-semibold"
        style={{ color: "var(--text-secondary)" }}
      >
        Connecting to Printonomi...
      </div>
    );
  }

  // Matches FigCraft PC-ADM-01/02 (Live Queue | Operator Console), PC-01..05 (Signed-In), PC-G1..G5 (Guest)
  const navItems = isOperator
    ? [
        { to: "/live-queue", label: "Live Queue", mobileLabel: "Live Queue" },
        { to: "/operator", label: "Operator Console", mobileLabel: "Operator Console" },
      ]
    : isGuest
      ? [
          { to: "/studio", label: "Print Studio", mobileLabel: "Studio" },
          { to: "/my-jobs", label: "Track by PIN", mobileLabel: "Track PIN" },
          { to: "/live-queue", label: "Live Queue", mobileLabel: "Live Queue" },
        ]
      : [
          { to: "/studio", label: "Print Studio", mobileLabel: "Studio" },
          {
            to: "/my-jobs",
            label: myActiveCount > 0 ? `My Jobs (${myActiveCount})` : "My Jobs",
            mobileLabel: myActiveCount > 0 ? `My Jobs (${myActiveCount})` : "My Jobs",
          },
          { to: "/live-queue", label: "Live Queue", mobileLabel: "Live Queue" },
        ];

  const activeQueueCount = publicQueue.summary.active_jobs_count;
  const estWait = publicQueue.summary.estimated_wait_minutes;

  const statusContextLabel = isOperator
    ? "Operator Mode"
    : isLiveQueue
      ? "Public Board"
      : `${activeQueueCount} in Queue`;

  const statusMobileLabel = isOperator
    ? "Operator"
    : isLiveQueue
      ? `Wait ~${estWait}m`
      : "Online";

  const showAppChrome = !isLanding && !isCheckout;

  return (
    <div className="min-h-dvh lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      <PortfolioDemoBanner />

      {/* Shared Desktop (58px) & Mobile (56px) Top Bar — hidden on Auth Landing (has own header) & Checkout modal */}
      {showAppChrome && (
        <header
          className="sticky top-0 z-30 shrink-0 border-b"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <div className="mx-auto flex h-[56px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-8 lg:h-[58px] lg:px-12">
            {/* Left Cluster: Brand + Segmented Pill Nav (1:1 FigCraft PC-01..PC-G5) */}
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => navigate(isOperator ? "/live-queue" : "/studio")}
                className="tactile-press focus-ring flex items-center gap-2.5 rounded-[10px] text-left"
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-[8px] text-white sm:h-[34px] sm:w-[34px] sm:rounded-[10px]"
                  style={{ backgroundColor: "var(--action-primary)" }}
                >
                  <Printer size={18} weight="bold" aria-hidden="true" />
                </span>
                <span
                  className="text-base font-bold tracking-tight sm:text-[18px]"
                  style={{ color: "var(--text-primary)" }}
                >
                  Printonomi
                </span>
              </button>

              <nav
                aria-label="Primary Navigation"
                className="hidden h-[38px] items-center gap-1 rounded-[12px] p-1 md:inline-flex"
                style={{ backgroundColor: "var(--bg-elevated)" }}
              >
                {navItems.map(({ to, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className="tab-pill-transition focus-ring inline-flex h-[30px] items-center rounded-[8px] px-3.5 text-[13px] font-semibold whitespace-nowrap"
                    style={({ isActive }) => ({
                      backgroundColor: isActive ? "var(--bg-surface)" : "transparent",
                      color: isActive ? "var(--action-primary)" : "var(--text-secondary)",
                      boxShadow: isActive ? "var(--shadow-pill)" : "none",
                    })}
                  >
                    {label}
                  </NavLink>
                ))}
              </nav>
            </div>

            {/* Right Cluster: Contextual Status Pill + Account Capsule */}
            <div className="flex items-center gap-2 sm:gap-3">
              <StatusPill
                status={publicQueue.machine_status}
                compact
                contextLabel={statusContextLabel}
                mobileLabel={statusMobileLabel}
              />
              <AccountBadge
                user={user}
                onLogout={handleLogout}
                onSignInClick={() => navigate("/")}
              />
            </div>
          </div>
        </header>
      )}

      <main className="lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <Routes>
          <Route
            path="/"
            element={
              user ? (
                <Navigate to={user.role === "operator" ? "/live-queue" : "/studio"} replace />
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

      {/* Mobile Bottom Navigation Bar (64px, FigCraft MOB-01/04/05/ADM/G1..G5) */}
      {showAppChrome && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed right-0 bottom-0 left-0 z-30 h-[64px] border-t px-3 md:hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <div
            className="mx-auto grid h-full max-w-md items-center gap-2"
            style={{
              gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
            }}
          >
            {navItems.map(({ to, mobileLabel }) => (
              <NavLink
                key={to}
                to={to}
                className="tab-pill-transition focus-ring flex h-[46px] items-center justify-center rounded-[12px] px-2 text-[13px] font-semibold whitespace-nowrap"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? "var(--bg-highlight)" : "transparent",
                  color: isActive ? "var(--text-brand)" : "var(--text-secondary)",
                })}
              >
                <span className="truncate">{mobileLabel}</span>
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
