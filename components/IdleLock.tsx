"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function IdleLock() {
  const router = useRouter();
  useEffect(() => {
    const minutes = Number(localStorage.getItem("kash-idle-minutes") || "10");
    if (!minutes || minutes < 1) return;
    const limit = minutes * 60_000;
    let timer: ReturnType<typeof setTimeout>;
    async function lock() {
      await fetch("/api/lock", { method: "POST" }).catch(() => {});
      router.replace("/login?reason=idle");
      router.refresh();
    }
    function arm() {
      clearTimeout(timer);
      timer = setTimeout(lock, limit);
    }
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "visibilitychange"];
    events.forEach(ev => window.addEventListener(ev, arm, { passive: true }));
    arm();
    return () => { clearTimeout(timer); events.forEach(ev => window.removeEventListener(ev, arm)); };
  }, [router]);
  return null;
}
