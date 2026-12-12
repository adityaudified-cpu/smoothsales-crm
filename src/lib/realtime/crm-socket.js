"use client";

import { apiBaseUrl, getAccessToken } from "@/lib/api/client";

const USER_QUEUES = [
  "/user/queue/reminders",
  "/user/queue/notifications",
  "/user/queue/disposition",
];

let shared = null; // { client, token, connected, listeners: Map<string, Set<Function>>, subs: Map<string, any> }

function parseFrameBody(frame) {
  try {
    return frame?.body ? JSON.parse(frame.body) : null;
  } catch {
    return frame?.body || null;
  }
}

function wsBaseUrl() {
  const httpBase = apiBaseUrl().replace(/\/$/, "");
  return `${httpBase.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:")}/ws`;
}

function attachQueueSubscriptions(state) {
  if (!state?.client?.connected) return;
  for (const dest of USER_QUEUES) {
    if (state.subs.has(dest)) continue;
    const sub = state.client.subscribe(dest, (frame) => {
      const payload = parseFrameBody(frame);
      const listeners = state.listeners.get(dest);
      if (!listeners) return;
      listeners.forEach((fn) => {
        try {
          fn(payload);
        } catch {
          // Ignore individual listener errors so sibling widgets stay live.
        }
      });
    });
    state.subs.set(dest, sub);
  }
}

function ensureSocketClient() {
  if (typeof window === "undefined") return null;
  const token = getAccessToken();
  if (!token) return null;

  if (shared && shared.token === token) {
    return shared;
  }

  if (shared?.client) {
    try {
      shared.client.deactivate();
    } catch {
      // Ignore cleanup failures
    }
    shared = null;
  }

  const state = {
    client: null,
    token,
    connected: false,
    hasConnected: false,
    triedFallback: false,
    listeners: new Map(),
    subs: new Map(),
  };
  shared = state;

  import("@stomp/stompjs")
    .then(({ Client }) => {
      if (shared !== state) return;

      const startSockJsFallback = () => {
        if (shared !== state || state.hasConnected || state.triedFallback) return;
        state.triedFallback = true;
        import("sockjs-client")
          .then((sockModule) => {
            if (shared !== state) return;
            const SockJS = sockModule.default || sockModule;
            const fallbackClient = new Client({
              webSocketFactory: () => new SockJS(`${apiBaseUrl()}/ws`),
              connectHeaders: { Authorization: `Bearer ${token}` },
              reconnectDelay: 5000,
              heartbeatIncoming: 15000,
              heartbeatOutgoing: 15000,
              debug: () => {},
              onConnect: () => {
                state.connected = true;
                state.hasConnected = true;
                attachQueueSubscriptions(state);
              },
              onDisconnect: () => {
                state.connected = false;
                state.subs.clear();
              },
              onWebSocketClose: () => {
                state.connected = false;
                state.subs.clear();
              },
            });
            state.client = fallbackClient;
            fallbackClient.activate();
          })
          .catch(() => {
            // Fall back silently to REST polling if WebSocket/SockJS bootstrap fails.
          });
      };

      const hasNativeWs = typeof window.WebSocket === "function";
      if (!hasNativeWs) {
        startSockJsFallback();
        return;
      }

      // Connect via native STOMP WebSocket first so Chrome does not load sockjs-client's deprecated unload listener.
      const nativeClient = new Client({
        brokerURL: wsBaseUrl(),
        connectHeaders: { Authorization: `Bearer ${token}` },
        reconnectDelay: 5000,
        heartbeatIncoming: 15000,
        heartbeatOutgoing: 15000,
        debug: () => {},
        onConnect: () => {
          state.connected = true;
          state.hasConnected = true;
          attachQueueSubscriptions(state);
        },
        onDisconnect: () => {
          state.connected = false;
          state.subs.clear();
        },
        onWebSocketClose: () => {
          state.connected = false;
          state.subs.clear();
        },
        onWebSocketError: () => {
          state.connected = false;
        },
      });
      state.client = nativeClient;
      nativeClient.activate();
    })
    .catch(() => {
      // Fall back silently to REST polling if WebSocket bootstrap fails.
    });

  return state;
}

/**
 * Subscribe to a user-scoped CRM STOMP queue (`/user/queue/reminders`,
 * `/user/queue/notifications`, `/user/queue/disposition`).
 * Returns an unsubscribe callback safe to return from `useEffect`.
 */
export function subscribeCrmQueue(destination, handler) {
  if (typeof window === "undefined" || typeof handler !== "function") {
    return () => {};
  }
  const state = ensureSocketClient();
  if (!state) return () => {};

  if (!state.listeners.has(destination)) {
    state.listeners.set(destination, new Set());
  }
  state.listeners.get(destination).add(handler);

  if (state.connected) {
    attachQueueSubscriptions(state);
  }

  return () => {
    const set = state.listeners.get(destination);
    if (set) {
      set.delete(handler);
      if (set.size === 0) state.listeners.delete(destination);
    }
    const totalListeners = Array.from(state.listeners.values()).reduce(
      (acc, listeners) => acc + listeners.size,
      0
    );
    if (totalListeners === 0 && shared === state) {
      try {
        state.client?.deactivate();
      } catch {
        // Ignore
      }
      shared = null;
    }
  };
}
