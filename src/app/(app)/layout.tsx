"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "@/components/shell";
import { Boot } from "@/components/ui";
import { useLibrary } from "@/lib/store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, authed } = useLibrary();
  const router = useRouter();

  useEffect(() => {
    if (ready && !authed) router.replace("/login");
  }, [ready, authed, router]);

  if (!ready || !authed) return <Boot />;
  return <Shell>{children}</Shell>;
}
