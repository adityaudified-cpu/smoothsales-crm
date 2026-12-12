"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { LogCallOutcomeDrawer } from "@/components/leads/log-call-outcome-drawer";
import { callsApi } from "@/lib/api/customers";
import { toast } from "sonner";

const CallOutcomeContext = createContext({
  openCallOutcomeDrawer: () => {},
});

export function CallOutcomeProvider({ children }) {
  const [drawerState, setDrawerState] = useState({
    open: false,
    lead: null,
    callId: null,
    sourceLabel: "Web-initiated call",
    onSaved: null,
  });
  const telephonyCache = useRef({ checkedAt: 0, status: null });

  const getTelephonyStatus = useCallback(async () => {
    const now = Date.now();
    if (telephonyCache.current.status && now - telephonyCache.current.checkedAt < 60000) {
      return telephonyCache.current.status;
    }
    try {
      const s = await callsApi.telephonyStatus();
      telephonyCache.current = { checkedAt: now, status: s };
      return s;
    } catch {
      return null;
    }
  }, []);

  const openCallOutcomeDrawer = useCallback(async (lead, options = {}) => {
    if (!lead) return;
    const { dial = true, callId = null, sourceLabel = "Web-initiated call", onSaved = null, mode = "auto" } = options;
    const phone = String(lead.mobile_number || lead.phone || lead.customerPhone || "").replace(/[^\d+]/g, "");

    let activeCallId = callId;
    let resolvedLabel = sourceLabel;
    let bridgedViaExotel = false;

    if (dial) {
      if (!phone) {
        toast.info("Opening call outcome logger (no phone number on lead)");
      } else if (mode !== "tel" && lead.id) {
        const status = await getTelephonyStatus();
        if (status?.ready) {
          bridgedViaExotel = true;
          resolvedLabel = "Exotel Cloud Call";
          try {
            const call = await callsApi.initiate(lead.id);
            if (call?.id) activeCallId = call.id;
            if (call?.status === "FAILED") {
              toast.error("Exotel bridge call failed", {
                description: "Check ExoPhone / agent phone format, or tap Dial Again in the drawer.",
              });
            } else {
              toast.success("Exotel connecting your phone", {
                description: `Ringing agent phone first, then ${phone}`,
              });
            }
          } catch (e) {
            toast.error("Could not start Exotel bridge call", {
              description: e?.message || "Check Integrations → Exotel settings.",
            });
          }
        }
      }

      if (phone && !bridgedViaExotel) {
        try {
          window.location.href = `tel:${phone}`;
        } catch {}
      }
    }

    setDrawerState({
      open: true,
      lead,
      callId: activeCallId,
      sourceLabel: resolvedLabel,
      onSaved,
    });
  }, [getTelephonyStatus]);

  return (
    <CallOutcomeContext.Provider value={{ openCallOutcomeDrawer }}>
      {children}
      <LogCallOutcomeDrawer
        open={drawerState.open}
        onOpenChange={(open) => setDrawerState((prev) => ({ ...prev, open }))}
        lead={drawerState.lead}
        callId={drawerState.callId}
        sourceLabel={drawerState.sourceLabel}
        onSaved={drawerState.onSaved}
      />
    </CallOutcomeContext.Provider>
  );
}

export function useCallOutcome() {
  return useContext(CallOutcomeContext);
}
