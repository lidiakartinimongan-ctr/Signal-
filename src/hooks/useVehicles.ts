"use client";

import { useEffect, useState } from "react";
import { subscribeUserVehicles } from "@/lib/firebase/firestore";
import type { Vehicle } from "@/types/user";

export function useVehicles(ownerUid?: string) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ownerUid) {
      setVehicles([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeUserVehicles(ownerUid, (list) => {
      setVehicles(list);
      setLoading(false);
    });
    return () => unsub();
  }, [ownerUid]);

  return { vehicles, loading };
}
