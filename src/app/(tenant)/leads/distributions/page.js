"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LeadDistributionsRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/distribution-rules"); }, [router]);
  return null;
}
