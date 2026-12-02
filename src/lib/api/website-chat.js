import { apiRequest } from "./client";
export { subscribeWebsiteChat } from "./whatsapp";

/** Website live chat: widget settings (integration page) and lead conversations (lead page). */
export const websiteChatApi = {
  widget: () => apiRequest("/website-chat/widget"),
  updateWidget: (body) => apiRequest("/website-chat/widget", { method: "PUT", body }),
  rotateKey: () => apiRequest("/website-chat/widget/rotate-key", { method: "POST" }),
  conversations: ({ unread = false, size = 30 } = {}) => apiRequest("/website-chat/conversations", { query: { unread, size } }),
  leadChat: (customerId, { markRead = true, signal } = {}) =>
    apiRequest(`/website-chat/leads/${customerId}`, { query: { markRead }, signal }),
  reply: (conversationId, body) => apiRequest(`/website-chat/conversations/${conversationId}/messages`, { method: "POST", body: { body } }),
  setStatus: (conversationId, status) => apiRequest(`/website-chat/conversations/${conversationId}`, { method: "PATCH", body: { status } }),
};
