"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function LegacyTeamsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const tab = sp.get("tab");
    if (tab === "audit") {
      router.replace("/settings/access?section=permissions&tab=policies");
      return;
    }
    const targetTab = ["users", "teams", "hierarchy"].includes(tab) ? tab : "users";
    router.replace(`/settings/access?section=teams&tab=${targetTab}`);
  }, [router]);

  return (
    <div className="py-20 flex items-center justify-center gap-2 text-xs text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      Opening Settings → Teams &amp; Permissions...
    </div>
  );
}
