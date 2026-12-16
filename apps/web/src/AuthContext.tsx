import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Profile } from "@resume-lab/shared";
import { api } from "./api";

type AuthState = {
  loading: boolean;
  email: string | null;
  profile: Profile | null;
  refresh: () => Promise<void>;
  setProfile: (p: Profile) => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api.me();
      setEmail(data.user.email);
      setProfile(data.profile);
    } catch {
      setEmail(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await api.logout();
    setEmail(null);
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({ loading, email, profile, refresh, setProfile, logout }),
    [loading, email, profile, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}