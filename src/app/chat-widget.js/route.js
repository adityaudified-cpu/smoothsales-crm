import { NextResponse } from "next/server";

/**
 * Embeddable website live-chat widget.
 *
 *   <script src="https://crm.example.com/chat-widget.js" data-key="wc_..." async></script>
 *
 * Renders inside a closed Shadow DOM so the host site's CSS cannot break it (and ours cannot
 * leak). Talks to the public API under /api/webhooks/chat/{key}. Visitor session (conversation
 * id + secret token) is kept in localStorage per widget key. New agent replies are polled:
 * every 3s while the panel is open, every 15s while it is closed (to show an unread badge).
 *
 * The source below deliberately avoids template literals and backslashes so it can live in a
 * JS template string unchanged.
 */
const SCRIPT_SOURCE = `(function () {
  if (window.__smoothsalesChat) return;
  window.__smoothsalesChat = true;

  var s = document.currentScript || document.querySelector('script[src*="chat-widget.js"][data-key]');
  if (!s) return;
  var KEY = s.getAttribute("data-key");
  if (!KEY) return;
  var API = (s.getAttribute("data-api") || (new URL(s.src, location.href).origin + "/api")).replace(/[/]+$/, "");
  var BASE = API + "/webhooks/chat/" + encodeURIComponent(KEY);
  var STORE = "smoothsales_chat_" + KEY;
  var cfg = null, session = null, messages = [], seen = {}, lastAt = null, open = false, unread = 0, timer = null, sending = false;

  function load() { try { return JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { return null; } }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(session)); } catch (e) {} }
  function visitorId() {
    var k = "smoothsales_chat_vid", v = null;
    try { v = localStorage.getItem(k); } catch (e) {}
    if (!v) { v = "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36); try { localStorage.setItem(k, v); } catch (e) {} }
    return v;
  }
  function tracking() {
    var t = {};
    try {
      var visit = JSON.parse(localStorage.getItem("smoothsales_visit") || "{}") || {};
      Object.keys(visit).forEach(function (k) { if (typeof visit[k] === "string") t[k] = visit[k]; });
    } catch (e) {}
    try {
      var q = new URLSearchParams(location.search);
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid"].forEach(function (k) {
        if (q.get(k)) t[k] = q.get(k);
      });
    } catch (e) {}
    return t;
  }

  function req(method, path, body) {
    var h = { "Content-Type": "application/json" };
    if (session && session.token) h["X-Chat-Token"] = session.token;
    return fetch(BASE + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined, credentials: "omit", mode: "cors" })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) { var e = new Error(j.message || "Something went wrong"); e.status = r.status; throw e; }
          return j;
        });
      });
  }

  function contrast(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return "#ffffff";
    var n = parseInt(m[1], 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (c) {
      c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    var L = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    return L > 0.4 ? "#111827" : "#ffffff";
  }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "on") Object.keys(attrs.on).forEach(function (ev) { n.addEventListener(ev, attrs.on[ev]); });
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function svg(path) {
    var ns = "http://www.w3.org/2000/svg", x = document.createElementNS(ns, "svg");
    x.setAttribute("viewBox", "0 0 24 24"); x.setAttribute("aria-hidden", "true"); x.setAttribute("fill", "none");
    x.setAttribute("stroke", "currentColor"); x.setAttribute("stroke-width", "2"); x.setAttribute("stroke-linecap", "round"); x.setAttribute("stroke-linejoin", "round");
    var p = document.createElementNS(ns, "path"); p.setAttribute("d", path); x.appendChild(p);
    return x;
  }
  var ICON_CHAT = "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z";
  var ICON_X = "M18 6 6 18M6 6l12 12";
  var ICON_SEND = "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z";

  var CSS = [
    ":host{all:initial}",
    "*{box-sizing:border-box;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif}",
    ".wrap{position:fixed;bottom:20px;z-index:2147483000;display:flex;flex-direction:column;gap:12px}",
    ".wrap.right{right:20px;align-items:flex-end}.wrap.left{left:20px;align-items:flex-start}",
    ".launch{display:inline-flex;align-items:center;gap:8px;height:52px;min-width:52px;padding:0 18px 0 16px;border:0;border-radius:26px;background:var(--c);color:var(--fg);font-size:14px;font-weight:600;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.18);transition:transform .18s cubic-bezier(.23,1,.32,1)}",
    ".launch:hover{transform:translateY(-1px)}.launch:active{transform:scale(.97)}",
    ".launch svg{width:22px;height:22px}.launch.icon{padding:0;width:52px;justify-content:center}",
    ".launch:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #2563eb;outline-offset:2px}",
    ".badge{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#dc2626;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff}",
    ".lw{position:relative}",
    ".panel{width:370px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 110px);background:#fff;color:#111827;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.22);display:flex;flex-direction:column;overflow:hidden;border:1px solid rgba(0,0,0,.08);transform-origin:bottom right;animation:pop .2s cubic-bezier(.23,1,.32,1)}",
    ".left .panel{transform-origin:bottom left}",
    "@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}",
    ".head{background:var(--c);color:var(--fg);padding:16px 16px 14px;display:flex;align-items:flex-start;gap:12px}",
    ".av{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;flex-shrink:0;position:relative}",
    ".av:after{content:'';position:absolute;right:0;bottom:1px;width:10px;height:10px;border-radius:50%;background:#22c55e;border:2px solid var(--c)}",
    ".ht{flex:1;min-width:0}.ht b{display:block;font-size:15px;line-height:1.3}.ht span{display:block;font-size:12px;opacity:.85;margin-top:2px}",
    ".x{background:transparent;border:0;color:var(--fg);width:32px;height:32px;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:.9}",
    ".x:hover{background:rgba(255,255,255,.15)}.x svg{width:18px;height:18px}",
    ".body{flex:1;overflow-y:auto;padding:16px;background:#f7f7f5;display:flex;flex-direction:column;gap:8px}",
    ".msg{max-width:82%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}",
    ".in{align-self:flex-start;background:#fff;border:1px solid #e5e7eb;border-bottom-left-radius:4px}",
    ".out{align-self:flex-end;background:var(--c);color:var(--fg);border-bottom-right-radius:4px}",
    ".meta{font-size:11px;color:#6b7280;margin-top:-2px}.meta.r{align-self:flex-end}",
    ".form{display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:14px;margin-top:4px}",
    ".form p{margin:0;font-size:13px;color:#374151}",
    "label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#374151}",
    "input,textarea{font-size:14px;padding:9px 10px;border:1px solid #d1d5db;border-radius:8px;background:#fff;color:#111827;width:100%;resize:none}",
    "input:focus,textarea:focus{border-color:var(--c)}",
    ".hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}",
    ".btn{height:40px;border:0;border-radius:8px;background:var(--c);color:var(--fg);font-size:14px;font-weight:600;cursor:pointer}",
    ".btn:disabled{opacity:.6;cursor:not-allowed}",
    ".err{color:#b91c1c;font-size:12px;margin:0}",
    ".foot{display:flex;align-items:flex-end;gap:8px;padding:10px 12px;border-top:1px solid #e5e7eb;background:#fff}",
    ".foot textarea{flex:1;max-height:110px;min-height:40px;border-radius:20px;padding:10px 14px}",
    ".send{width:40px;height:40px;flex-shrink:0;border-radius:50%;border:0;background:var(--c);color:var(--fg);cursor:pointer;display:flex;align-items:center;justify-content:center}",
    ".send svg{width:18px;height:18px}.send:disabled{opacity:.5;cursor:not-allowed}",
    ".brand{text-align:center;font-size:11px;color:#9ca3af;padding:6px 0 8px;background:#fff}",
    "@media (max-width:480px){.wrap{bottom:12px}.wrap.right{right:12px}.wrap.left{left:12px}.panel{position:fixed;inset:0;width:100vw;max-width:100vw;height:100%;max-height:100%;border-radius:0}}",
    "@media (prefers-reduced-motion:reduce){.panel{animation:none}.launch{transition:none}}"
  ].join("");

  var host = el("div", { id: "smoothsales-chat" });
  var root = host.attachShadow ? host.attachShadow({ mode: "closed" }) : host;
  var wrap, panel, body, foot, launch, badge, live;

  function fmt(iso) {
    try { return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; }
  }

  function addMessage(m, scroll) {
    if (!m || seen[m.id]) return;
    seen[m.id] = true;
    messages.push(m);
    if (!lastAt || new Date(m.createdAt) > new Date(lastAt)) lastAt = m.createdAt;
    if (!body || !session) return;
    var mine = m.direction === "INBOUND";
    body.appendChild(el("div", { "class": "msg " + (mine ? "out" : "in"), text: m.body }));
    body.appendChild(el("div", { "class": "meta" + (mine ? " r" : ""), text: (mine ? "" : (m.sentByName ? m.sentByName.split(" ")[0] + " · " : "")) + fmt(m.createdAt) }));
    if (!mine) live.textContent = "New message: " + m.body;
    if (scroll !== false) body.scrollTop = body.scrollHeight;
  }

  function renderBody() {
    body.textContent = "";
    if (cfg.welcomeMessage) body.appendChild(el("div", { "class": "msg in", text: cfg.welcomeMessage }));
    if (!session) { body.appendChild(prechat()); foot.style.display = "none"; return; }
    foot.style.display = "flex";
    var list = messages.slice(); messages = []; seen = {};
    list.forEach(function (m) { addMessage(m, false); });
    body.scrollTop = body.scrollHeight;
  }

  function prechat() {
    var err = el("p", { "class": "err", role: "alert" });
    var name = el("input", { name: "name", autocomplete: "name", required: "required", maxlength: "120" });
    var phone = el("input", { name: "phone", type: "tel", autocomplete: "tel", required: "required", maxlength: "30", inputmode: "tel" });
    var email = el("input", { name: "email", type: "email", autocomplete: "email", maxlength: "150" });
    if (cfg.requireEmail) email.setAttribute("required", "required");
    var msg = el("textarea", { name: "message", rows: "3", maxlength: "2000", required: "required" });
    var hp = el("input", { name: "website", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
    var btn = el("button", { "class": "btn", type: "submit", text: "Start chat" });
    var form = el("form", { "class": "form", novalidate: "novalidate" }, [
      el("p", { text: "Share your details so we can reply even if you leave the page." }),
      el("label", null, [document.createTextNode("Name *"), name]),
      el("label", null, [document.createTextNode("Phone *"), phone]),
      el("label", null, [document.createTextNode("Email" + (cfg.requireEmail ? " *" : "")), email]),
      el("label", null, [document.createTextNode("How can we help? *"), msg]),
      el("div", { "class": "hp" }, [hp]),
      err, btn
    ]);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      err.textContent = "";
      var digits = (phone.value || "").replace(/[^0-9]/g, "");
      if (!name.value.trim()) { err.textContent = "Please enter your name."; name.focus(); return; }
      if (digits.length < 7) { err.textContent = "Please enter a valid phone number."; phone.focus(); return; }
      if (cfg.requireEmail && email.value.indexOf("@") < 1) { err.textContent = "Please enter your email."; email.focus(); return; }
      if (!msg.value.trim()) { err.textContent = "Please type your message."; msg.focus(); return; }
      btn.disabled = true; btn.textContent = "Starting...";
      req("POST", "/sessions", {
        visitorId: visitorId(), name: name.value, phone: phone.value, email: email.value, message: msg.value,
        pageUrl: location.href, referrer: document.referrer || null, tracking: tracking(), website: hp.value
      }).then(function (r) {
        session = { conversationId: r.conversationId, token: r.token };
        save();
        messages = []; seen = {};
        (r.messages || []).forEach(function (m) { messages.push(m); });
        renderBody();
        if (cfg.offlineMessage) body.appendChild(el("div", { "class": "msg in", text: cfg.offlineMessage }));
        schedule();
        var ta = foot.querySelector("textarea"); if (ta) ta.focus();
      }).catch(function (x) {
        err.textContent = x.message || "Could not start the chat. Please try again.";
        btn.disabled = false; btn.textContent = "Start chat";
      });
    });
    setTimeout(function () { if (open) name.focus(); }, 50);
    return form;
  }

  function composer() {
    var ta = el("textarea", { rows: "1", maxlength: "2000", placeholder: "Type a message", "aria-label": "Message" });
    var btn = el("button", { "class": "send", type: "submit", "aria-label": "Send message" }, [svg(ICON_SEND)]);
    var form = el("form", { "class": "foot" }, [ta, btn]);
    function submit(e) {
      if (e) e.preventDefault();
      var text = ta.value.trim();
      if (!text || sending || !session) return;
      sending = true; btn.disabled = true;
      req("POST", "/sessions/" + session.conversationId + "/messages", { body: text, pageUrl: location.href })
        .then(function (m) { ta.value = ""; addMessage(m); })
        .catch(function (x) {
          if (x.status === 404) { reset(); return; }
          live.textContent = x.message || "Message not sent";
          body.appendChild(el("p", { "class": "err", role: "alert", text: (x.message || "Message not sent") + ". Please try again." }));
        })
        .then(function () { sending = false; btn.disabled = false; ta.focus(); });
    }
    form.addEventListener("submit", submit);
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) submit(e); });
    ta.addEventListener("input", function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 110) + "px"; });
    return form;
  }

  function reset() {
    session = null; messages = []; seen = {}; lastAt = null;
    try { localStorage.removeItem(STORE); } catch (e) {}
    if (panel) renderBody();
  }

  function poll(history) {
    if (!session) return Promise.resolve();
    return req("GET", "/sessions/" + session.conversationId + "/messages" + (lastAt ? "?after=" + encodeURIComponent(lastAt) : ""))
      .then(function (r) {
        (r.messages || []).forEach(function (m) {
          var isNew = !seen[m.id];
          addMessage(m);
          if (isNew && !history && m.direction === "OUTBOUND" && !open) unread++;
        });
        paintBadge();
      })
      .catch(function (x) { if (x.status === 404) reset(); });
  }

  function schedule() {
    clearTimeout(timer);
    if (!session) return;
    timer = setTimeout(function () {
      if (document.hidden) { schedule(); return; }
      poll().then(schedule);
    }, open ? 3000 : 15000);
  }

  function paintBadge() {
    badge.style.display = unread > 0 ? "flex" : "none";
    badge.textContent = unread > 9 ? "9+" : String(unread);
    launch.setAttribute("aria-label", (cfg.launcherText || "Chat with us") + (unread ? " (" + unread + " new)" : ""));
  }

  function toggle(v) {
    open = typeof v === "boolean" ? v : !open;
    if (open) {
      unread = 0; paintBadge();
      if (!panel) build();
      panel.style.display = "flex";
      launch.setAttribute("aria-expanded", "true");
      if (session) { poll(); foot.querySelector("textarea").focus(); }
    } else if (panel) {
      panel.style.display = "none";
      launch.setAttribute("aria-expanded", "false");
      launch.focus();
    }
    schedule();
  }

  function build() {
    var initial = (cfg.brandName || "C").trim().charAt(0).toUpperCase();
    body = el("div", { "class": "body", role: "log", "aria-live": "polite", "aria-label": "Conversation" });
    foot = composer();
    panel = el("div", { "class": "panel", role: "dialog", "aria-modal": "false", "aria-label": "Chat with " + (cfg.brandName || "us"), id: "ss-chat-panel" }, [
      el("div", { "class": "head" }, [
        el("div", { "class": "av", text: initial }),
        el("div", { "class": "ht" }, [el("b", { text: cfg.brandName || "Chat" }), el("span", { text: (cfg.agentName || "Our team") + " · Online" })]),
        el("button", { "class": "x", type: "button", "aria-label": "Close chat", on: { click: function () { toggle(false); } } }, [svg(ICON_X)])
      ]),
      body, foot
    ]);
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });
    wrap.insertBefore(panel, wrap.firstChild);
    renderBody();
  }

  function mount() {
    var fg = contrast(cfg.color);
    root.appendChild(el("style", { text: CSS }));
    live = el("div", { "class": "hp", "aria-live": "assertive" });
    var label = cfg.launcherText || "Chat with us";
    launch = el("button", { "class": "launch" + (window.innerWidth < 480 ? " icon" : ""), type: "button", "aria-expanded": "false", "aria-controls": "ss-chat-panel", "aria-label": label,
      on: { click: function () { toggle(); } } }, [svg(ICON_CHAT), window.innerWidth < 480 ? null : el("span", { text: label })]);
    badge = el("span", { "class": "badge", "aria-hidden": "true" });
    wrap = el("div", { "class": "wrap " + (cfg.position === "left" ? "left" : "right") }, [el("div", { "class": "lw" }, [launch, badge]), live]);
    wrap.style.setProperty("--c", cfg.color || "#0F766E");
    wrap.style.setProperty("--fg", fg);
    root.appendChild(wrap);
    document.body.appendChild(host);
    paintBadge();
    session = load();
    if (session && session.conversationId && session.token) poll(true).then(schedule);
    else session = null;
  }

  function start() {
    req("GET", "/config?page=" + encodeURIComponent(location.href)).then(function (c) { cfg = c; mount(); })
      .catch(function (e) { if (window.console) console.warn("[SmoothSales chat] not shown:", e.message); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
`;

export function GET() {
  return new NextResponse(SCRIPT_SOURCE, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
