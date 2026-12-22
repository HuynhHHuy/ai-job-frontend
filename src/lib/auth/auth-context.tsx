"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { authControllerLogout } from "@/lib/api/generated/auth/auth";
import type { AuthResponse, User } from "@/lib/api/generated/model";
import {
  refreshSession,
  setAccessToken,
  setSessionHandlers,
} from "@/lib/api/mutator";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  setSession: (auth: AuthResponse) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Holds the signed-in user in memory and silently restores a session from the
 * `__Secure-refresh` cookie on load (ADR-010, AUTH-03, AUTH-04).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const sessionVersionRef = useRef(0);
  const queryClient = useQueryClient();
  const router = useRouter();

  const setSession = useCallback((auth: AuthResponse) => {
    sessionVersionRef.current += 1;
    // An expired session leaves the previous user's data in the cache.
    queryClient.clear();
    setAccessToken(auth.accessToken);
    setUser(auth.user);
    setIsLoading(false);
  }, [queryClient]);

  const logout = useCallback(async () => {
    sessionVersionRef.current += 1;
    setAccessToken(null);
    setUser(null);
    try {
      await authControllerLogout();
    } catch {
      // Clear local session even if the server already revoked the cookie.
    } finally {
      queryClient.clear();
      router.push("/");
    }
  }, [queryClient, router]);

  useEffect(() => {
    setSessionHandlers({
      onRefreshed: (session) => {
        if (session.user && typeof session.user === "object") {
          setUser(session.user as User);
        }
      },
      onExpired: () => {
        setUser(null);
      },
    });

    let active = true;
    const versionAtMount = sessionVersionRef.current;

    // Deduplicated across React 19 StrictMode remounts so token rotation never collides.
    void refreshSession().then((session) => {
      if (!active || sessionVersionRef.current !== versionAtMount) return;
      if (session?.user && typeof session.user === "object") {
        setUser(session.user as User);
      } else {
        setUser(null);
      }
      setIsLoading(false);
    });

    return () => {
      active = false;
      setSessionHandlers({});
    };
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, setSession, logout }),
    [user, isLoading, setSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
