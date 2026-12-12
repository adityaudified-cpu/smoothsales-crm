"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LeadDocumentsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/leads/uploads");
  }, [router]);
  return null;
}
