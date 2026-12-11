"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/** Gündə bir dəfə "visit" hadisəsi yazır (aktiv istifadəçi sayı üçün). */
export default function VisitPing() {
  useEffect(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem("ld-visit-day") === today) return;
      localStorage.setItem("ld-visit-day", today);
      track("visit");
    } catch {
      /* brauzer yaddaşı bağlıdır */
    }
  }, []);
  return null;
}
