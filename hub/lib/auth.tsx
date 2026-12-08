"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, getAuthToken, setAuthToken, type AuthSession, type SessionUser } from "@/lib/api";

type AuthStatus = "loading" | "authenticated" | "anonymous";

type AuthContextValue = {
  user: SessionUser | null;
  status: AuthStatus;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<void>;
  /** Signs into a fresh, pre-filled demo twin private to this visitor. */
  signInDemo: () => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    // Resolve the stored session asynchronously in both cases, so state is only
    // ever set from a promise callback (no synchronous setState in the effect).
    const token = getAuthToken();
    let active = true;
    (token ? api.me() : Promise.resolve(null))
      .then((profile) => {
        if (!active) return;
        if (!profile) {
          setStatus("anonymous");
          return;
        }
        setUser({ id: profile.id, email: profile.email, full_name: profile.full_name, is_demo: profile.is_demo });
        setStatus("authenticated");
      })
      .catch(() => {
        if (!active) return;
        setAuthToken(null);
        setUser(null);
        setStatus("anonymous");
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const apply = (session: AuthSession) => {
      setAuthToken(session.access_token);
      setUser(session.user);
      setStatus("authenticated");
      void queryClient.resetQueries();
    };
    return {
      user,
      status,
      signIn: async (email, password) => {
        apply(await api.login({ email, password }));
      },
      signUp: async (fullName, email, password) => {
        apply(await api.register({ full_name: fullName, email, password }));
      },
      signInDemo: async () => {
        apply(await api.demo());
      },
      signOut: () => {
        setAuthToken(null);
        setUser(null);
        setStatus("anonymous");
        void queryClient.resetQueries();
      },
    };
  }, [queryClient, status, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}

export function initialsFrom(name: string | null | undefined) {
  const parts = name?.trim().split(/\s+/).filter(Boolean).slice(0, 2) ?? [];
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "PS";
}
