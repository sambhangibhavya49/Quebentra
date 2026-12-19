"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  getStoredDemoSession,
  lendingApi,
  setStoredDemoSession,
  type StoredDemoSession,
} from "@/services/api";
import type { UserRole } from "@/types/lending";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  demoSession: StoredDemoSession | null;
  role: UserRole | null;
  userId: string | null;
  email: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signInWithSupabase: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithSupabase: (
    email: string,
    password: string,
    role: UserRole
  ) => Promise<{ error?: string }>;
  selectDemoRole: (role: UserRole, email?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [demoSession, setDemoSession] = useState<StoredDemoSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const stored = getStoredDemoSession();
    if (stored && mounted) {
      setDemoSession(stored);
    }

    if (!supabase) {
      setIsLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setIsLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signInWithSupabase = async (email: string, password: string) => {
    if (!supabase) {
      return {
        error:
          "Supabase client not configured (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY missing). Use Demo Role Selector below.",
      };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    setStoredDemoSession(null);
    setDemoSession(null);
    setSession(data.session ?? null);
    return {};
  };

  const signUpWithSupabase = async (email: string, password: string, role: UserRole) => {
    if (!supabase) {
      return {
        error:
          "Supabase client not configured. Use Demo Role Selector below for local testing.",
      };
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { role },
      },
    });
    if (error) return { error: error.message };
    if (data.session) {
      setStoredDemoSession(null);
      setDemoSession(null);
      setSession(data.session);
    }
    return {};
  };

  const selectDemoRole = async (role: UserRole, email?: string) => {
    const resolvedEmail =
      email?.trim() || (role === "borrower" ? "borrower.demo@finforge.local" : "lender.demo@finforge.local");
    const fallbackUserId = role === "borrower" ? "usr_borrower_001" : "usr_lender_001";

    try {
      const res = await lendingApi.selectDemoRole({ role, email: resolvedEmail });
      const next: StoredDemoSession = {
        role: res.role || role,
        user_id: res.user_id || fallbackUserId,
        email: res.email || resolvedEmail,
        access_token: res.access_token,
      };
      setStoredDemoSession(next);
      setDemoSession(next);
    } catch {
      // If backend is offline, still allow local demo session so UI can surface connection state
      const next: StoredDemoSession = {
        role,
        user_id: fallbackUserId,
        email: resolvedEmail,
      };
      setStoredDemoSession(next);
      setDemoSession(next);
    }
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setStoredDemoSession(null);
    setDemoSession(null);
    setSession(null);
  };

  const supabaseRole = (session?.user?.user_metadata?.role as UserRole | undefined) ?? null;
  const role: UserRole | null = session ? (supabaseRole ?? demoSession?.role ?? null) : (demoSession?.role ?? null);
  const userId = session?.user?.id ?? demoSession?.user_id ?? null;
  const email = session?.user?.email ?? demoSession?.email ?? null;
  const isAuthenticated = Boolean(session || demoSession);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        demoSession,
        role,
        userId,
        email,
        isAuthenticated,
        isLoading,
        signInWithSupabase,
        signUpWithSupabase,
        selectDemoRole,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
