import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  HealthStatus,
  OwnedJobRecord,
  PublicQueueSnapshot,
  SystemSettings,
  User,
} from "@shared/contracts/types";
import { apiClient } from "../lib/apiClient";
import { clearAllStagedPdfBuffers } from "../lib/indexedDbStaging";

const GUEST_MODE_KEY = "printonomi_guest_mode";
const LOCAL_TICKETS_KEY = "printonomi_local_tickets";

export interface LocalTicketRef {
  queue_id: string;
  job_pin: string;
  filename: string;
}

interface AuthContextValue {
  loading: boolean;
  user: User | null;
  guestMode: boolean;
  hasEnteredApp: boolean;
  config: SystemSettings;
  publicQueue: PublicQueueSnapshot;
  health: HealthStatus | null;
  localTickets: LocalTicketRef[];
  ownedQueueIds: Set<string>;
  myActiveCount: number;
  refreshAll: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (displayName: string, email: string, password: string) => Promise<User>;
  continueAsGuest: () => void;
  logout: () => Promise<void>;
  rememberTicket: (job: OwnedJobRecord) => void;
  setMyActiveCount: (count: number) => void;
}

const DEFAULT_CONFIG: SystemSettings = {
  bw_price_per_page: 2.0,
  color_price_per_page: 5.0,
  supports_color: true,
  max_upload_mb: 25,
  pickup_timeout_minutes: 30,
  local_wifi_ssid: "Printonomi-Kiosk",
  updated_at: new Date().toISOString(),
};

const DEFAULT_QUEUE: PublicQueueSnapshot = {
  machine_status: "online_ready",
  status_message: null,
  summary: { active_jobs_count: 0, ready_pickup_count: 0, estimated_wait_minutes: 0 },
  now_printing: null,
  queued: [],
  ready_for_pickup: [],
};

const AuthContext = createContext<AuthContextValue | null>(null);

function readLocalTickets(): LocalTicketRef[] {
  try {
    const raw = sessionStorage.getItem(LOCAL_TICKETS_KEY);
    return raw ? (JSON.parse(raw) as LocalTicketRef[]) : [];
  } catch {
    return [];
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState<boolean>(
    () => sessionStorage.getItem(GUEST_MODE_KEY) === "1",
  );
  const [config, setConfig] = useState<SystemSettings>(DEFAULT_CONFIG);
  const [publicQueue, setPublicQueue] = useState<PublicQueueSnapshot>(DEFAULT_QUEUE);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [localTickets, setLocalTickets] = useState<LocalTicketRef[]>(() => readLocalTickets());
  const [accountQueueIds, setAccountQueueIds] = useState<string[]>([]);
  const [myActiveCount, setMyActiveCount] = useState<number>(0);

  const refreshAll = useCallback(async () => {
    try {
      const [meRes, cfgRes, qRes, healthRes] = await Promise.all([
        apiClient.getMe(),
        apiClient.getConfig(),
        apiClient.getPublicQueue(),
        apiClient.getHealth(),
      ]);
      setUser(meRes.user);
      setConfig(cfgRes);
      setPublicQueue(qRes);
      setHealth(healthRes);

      if (meRes.user && meRes.user.role === "customer") {
        try {
          const mine = await apiClient.getMyJobs();
          setMyActiveCount(mine.active_jobs.length);
          setAccountQueueIds(mine.active_jobs.map((j) => j.queue_id));
        } catch {
          // ignore if unauthenticated mid-flight
        }
      } else {
        setAccountQueueIds([]);
        setMyActiveCount(0);
      }
    } catch {
      // keep existing state when offline during dev startup
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
    const unsub = apiClient.subscribeLive((msg) => {
      if (msg.event === "state_snapshot") {
        const snap = msg.payload as {
          config?: SystemSettings;
          queue?: PublicQueueSnapshot;
          health?: HealthStatus;
        };
        if (snap.config) setConfig(snap.config);
        if (snap.queue) setPublicQueue(snap.queue);
        if (snap.health) setHealth(snap.health);
      } else if (msg.event === "config_updated") {
        setConfig(msg.payload as unknown as SystemSettings);
      } else if (msg.event === "queue_updated") {
        setPublicQueue(msg.payload as unknown as PublicQueueSnapshot);
      } else if (msg.event === "machine_status_changed") {
        void apiClient.getPublicQueue().then(setPublicQueue).catch(() => {});
        void apiClient.getHealth().then(setHealth).catch(() => {});
      }
    });
    return unsub;
  }, [refreshAll]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiClient.login(email, password);
    sessionStorage.removeItem(GUEST_MODE_KEY);
    setGuestMode(false);
    setUser(res.user);
    if (res.user.role === "customer") {
      try {
        const mine = await apiClient.getMyJobs();
        setMyActiveCount(mine.active_jobs.length);
        setAccountQueueIds(mine.active_jobs.map((j) => j.queue_id));
      } catch {
        // ignore
      }
    }
    return res.user;
  }, []);

  const register = useCallback(async (displayName: string, email: string, password: string) => {
    const res = await apiClient.register(displayName, email, password);
    sessionStorage.removeItem(GUEST_MODE_KEY);
    setGuestMode(false);
    setUser(res.user);
    setMyActiveCount(0);
    setAccountQueueIds([]);
    return res.user;
  }, []);

  const continueAsGuest = useCallback(() => {
    sessionStorage.setItem(GUEST_MODE_KEY, "1");
    setGuestMode(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } finally {
      sessionStorage.removeItem(GUEST_MODE_KEY);
      sessionStorage.removeItem(LOCAL_TICKETS_KEY);
      await clearAllStagedPdfBuffers();
      setUser(null);
      setGuestMode(false);
      setLocalTickets([]);
      setAccountQueueIds([]);
      setMyActiveCount(0);
    }
  }, []);

  const rememberTicket = useCallback((job: OwnedJobRecord) => {
    if (!job.job_pin) return;
    setLocalTickets((prev) => {
      const next = [
        { queue_id: job.queue_id, job_pin: job.job_pin!, filename: job.filename },
        ...prev.filter((item) => item.queue_id !== job.queue_id),
      ].slice(0, 12);
      try {
        sessionStorage.setItem(LOCAL_TICKETS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setAccountQueueIds((prev) => (prev.includes(job.queue_id) ? prev : [job.queue_id, ...prev]));
  }, []);

  const ownedQueueIds = useMemo(() => {
    const set = new Set<string>(accountQueueIds);
    localTickets.forEach((t) => set.add(t.queue_id));
    return set;
  }, [accountQueueIds, localTickets]);

  const value: AuthContextValue = {
    loading,
    user,
    guestMode,
    hasEnteredApp: Boolean(user) || guestMode,
    config,
    publicQueue,
    health,
    localTickets,
    ownedQueueIds,
    myActiveCount: user ? myActiveCount : localTickets.length,
    refreshAll,
    login,
    register,
    continueAsGuest,
    logout,
    rememberTicket,
    setMyActiveCount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
