"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { mobileSidebarStore, Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { useAuth } from "@/lib/auth/auth-context";
import { hasRouteAccess } from "@/lib/auth/permissions";
import { AccessDenied } from "@/components/auth/access-denied";
import { CallOutcomeProvider } from "@/lib/call-outcome-context";

export default function TenantLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  // Check role-based route access
  const isAllowed = user ? hasRouteAccess(user, pathname) : true;

  const isWhatsAppChat = pathname === "/whatsapp/chat" || pathname?.startsWith("/whatsapp/chat");
  const isWhatsApp = pathname?.startsWith("/whatsapp");

  return (
    <CallOutcomeProvider>
    <div suppressHydrationWarning className="flex h-screen bg-background text-foreground antialiased w-full overflow-hidden">
      {/* Dynamic Left Sidebar (Collapsible & Compact) */}
      <Sidebar />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex shrink-0">
          <button
            className="md:hidden flex items-center justify-center h-14 w-12 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => mobileSidebarStore.toggle()}
            aria-label="Open navigation"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <div className="flex-1 min-w-0">
            <Topbar />
          </div>
        </div>
        <main
          className={
            isWhatsAppChat
              ? "flex-1 min-h-0 overflow-hidden"
              : isWhatsApp
              ? "flex-1 min-h-0 overflow-y-auto"
              : "flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 max-w-[1700px] w-full mx-auto min-w-0"
          }
        >
          {!isAllowed ? <AccessDenied targetRoute={pathname} /> : children}
        </main>
      </div>
    </div>
    </CallOutcomeProvider>
  );
}

