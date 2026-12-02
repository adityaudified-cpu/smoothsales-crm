"use client";
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { whatsappAccountsApi, subscribeAccountChanges } from "@/lib/api/whatsapp";

/**
 * The workspace's WhatsApp numbers (Cloud API and WhatsApp Business app coexistence), loaded
 * from the backend. Shared by every WhatsApp page.
 */
const WaAccountsContext = createContext(null);

export function mapAccount(acc) {
  return {
    id: String(acc.id),
    type: acc.connectionType === "WEB_QR" ? "qr" : "meta",
    connectionType: acc.connectionType || "CLOUD_API",
    /** Linked by QR code: no templates, no 24-hour window. */
    isQr: acc.connectionType === "WEB_QR",
    autoLead: acc.autoLead ?? null,
    label: acc.label || acc.verifiedName || acc.displayPhoneNumber || "WhatsApp number",
    phoneNumberId: acc.phoneNumberId,
    phoneId: acc.phoneNumberId,
    wabaId: acc.wabaId,
    number: acc.displayPhoneNumber || "",
    displayPhoneNumber: acc.displayPhoneNumber || "",
    verifiedName: acc.verifiedName || "",
    qualityRating: acc.qualityRating || null,
    messagingLimit: acc.messagingLimit || null,
    status: acc.status || "CONNECTED",
    isDefault: Boolean(acc.isDefault),
    webhookSubscribed: Boolean(acc.webhookSubscribed),
    lastVerifiedAt: acc.lastVerifiedAt || null,
    lastError: acc.lastError || null,
    createdAt: acc.createdAt || null,
    templateManagerUrl: acc.templateManagerUrl,
  };
}

/** "Sales line · +91 98765 43210" */
export function accountName(acc) {
  if (!acc) return "";
  return acc.number ? `${acc.label} · ${acc.number}` : acc.label;
}

export function WaAccountsProvider({ children }) {
  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshAccounts = useCallback(async () => {
    try {
      const data = await whatsappAccountsApi.list();
      const mapped = data.map(mapAccount);
      setAccounts(mapped);
      setError(null);
      return mapped;
    } catch (e) {
      setError(e?.message || "Could not load WhatsApp numbers");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { refreshAccounts(); }, [refreshAccounts]);

  // A QR number linked, logged out or reconnected somewhere: update in place.
  useEffect(() => subscribeAccountChanges((acc) => {
    if (!acc?.id) return;
    const next = mapAccount(acc);
    setAccounts((list) => (list.some((a) => a.id === next.id) ? list.map((a) => (a.id === next.id ? next : a)) : list));
  }), []);

  const value = useMemo(() => {
    const defaultAccount = accounts.find((a) => a.isDefault) || accounts[0] || null;
    const cloudAccounts = accounts.filter((a) => !a.isQr);
    return {
      accounts,
      /** Numbers that can use templates (WhatsApp Business API). */
      cloudAccounts,
      defaultCloudAccount: cloudAccounts.find((a) => a.isDefault) || cloudAccounts[0] || null,
      defaultAccount,
      /** Kept for older pages: the default number. */
      metaAccount: defaultAccount,
      isConnected: accounts.length > 0,
      isLoading,
      error,
      refreshAccounts,
      accountById: (id) => accounts.find((a) => a.id === String(id)) || null,
    };
  }, [accounts, isLoading, error, refreshAccounts]);

  return <WaAccountsContext.Provider value={value}>{children}</WaAccountsContext.Provider>;
}

export function useWaAccounts() {
  const ctx = useContext(WaAccountsContext);
  if (!ctx) throw new Error("useWaAccounts must be used inside WaAccountsProvider");
  return ctx;
}

export const CHANNEL_BADGE = {
  meta: { label: "Cloud API", cls: "bg-info/10 text-info border-info/20" },
  CLOUD_API: { label: "Cloud API", cls: "bg-info/10 text-info border-info/20" },
  BUSINESS_APP: { label: "Business app", cls: "bg-success/10 text-success border-success/20" },
  WEB_QR: { label: "QR linked", cls: "bg-accent text-accent-foreground border-primary/20" },
};
