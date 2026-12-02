"use client";

import { useEffect, useState } from "react";
import { subscribeAuthState } from "@/lib/firebase/auth";
import type { SignalUser } from "@/types/user";

export function useAuth() {
  const [user, setUser] = useState<SignalUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeAuthState((u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  return { user, loading };
}
