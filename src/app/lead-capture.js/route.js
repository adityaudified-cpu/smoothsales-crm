import { NextResponse } from "next/server";

const SCRIPT_SOURCE = `(function () {
  var s = document.currentScript || document.querySelector('script[src*="lead-capture.js"][data-endpoint]');
  var endpoint = s && s.getAttribute("data-endpoint");
  var KEY = "smoothsales_visit";
  var TTL = 90 * 86400000;
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
  var CLICK_KEYS = ["gclid", "gbraid", "wbraid", "fbclid"];
  var TRACK = UTM_KEYS.concat(CLICK_KEYS);
  var memVisit = null;

  function readStore() {
    try {
      var raw = localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      if (parsed && parsed.ts && Date.now() - parsed.ts > TTL) return {};
      return parsed || {};
    } catch (e) {
      return memVisit || {};
    }
  }

  function writeStore(v) {
    memVisit = v;
    var serialized = JSON.stringify(v);
    try { localStorage.setItem(KEY, serialized); } catch (e) {}
    try { sessionStorage.setItem(KEY, serialized); } catch (e) {}
  }

  function cookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }

  function syncVisit() {
    var prev = readStore();
    var p = new URLSearchParams(window.location.search);
    var urlUtms = {};
    var hasAnyUtm = false;
    UTM_KEYS.forEach(function (k) {
      var v = p.get(k);
      if (v) { urlUtms[k] = v; hasAnyUtm = true; }
    });
    var urlClicks = {};
    var hasAnyClick = false;
    CLICK_KEYS.forEach(function (k) {
      var v = p.get(k);
      if (v) { urlClicks[k] = v; hasAnyClick = true; }
    });

    var visit = {};
    if (prev && typeof prev === "object") {
      Object.keys(prev).forEach(function (k) { visit[k] = prev[k]; });
    }
    if (hasAnyUtm) {
      UTM_KEYS.forEach(function (k) { delete visit[k]; });
      Object.keys(urlUtms).forEach(function (k) { visit[k] = urlUtms[k]; });
    }
    if (hasAnyClick) {
      Object.keys(urlClicks).forEach(function (k) { visit[k] = urlClicks[k]; });
    }
    if (!visit.landing_page || hasAnyUtm || hasAnyClick) {
      visit.landing_page = window.location.href;
    }
    visit.page_url = window.location.href;
    if (!visit.referrer && document.referrer) {
      visit.referrer = document.referrer;
    }
    var fbp = cookie("_fbp");
    var fbc = cookie("_fbc");
    if (fbp) visit.fbp = fbp;
    if (fbc) {
      visit.fbc = fbc;
    } else if (visit.fbclid && !visit.fbc) {
      visit.fbc = "fb.1." + Date.now() + "." + visit.fbclid;
    }
    visit.ts = Date.now();
    writeStore(visit);
    return visit;
  }

  syncVisit();
  window.addEventListener("popstate", syncVisit);
  window.addEventListener("hashchange", syncVisit);

  function buildPayload(extra) {
    var v = syncVisit();
    var body = {};
    TRACK.concat(["fbc", "fbp", "landing_page", "page_url", "referrer"]).forEach(function (k) {
      if (v[k]) body[k] = v[k];
    });
    if (extra && typeof extra === "object") {
      Object.keys(extra).forEach(function (k) {
        if (extra[k] !== undefined && extra[k] !== null && String(extra[k]).trim() !== "") {
          body[k] = extra[k];
        }
      });
    }
    return body;
  }

  function postPayload(targetUrl, payload) {
    var url = targetUrl || endpoint;
    if (!url) return Promise.reject(new Error("Missing webhook endpoint"));
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(buildPayload(payload))
    });
  }

  window.SmoothSalesCapture = {
    getVisit: syncVisit,
    buildPayload: buildPayload,
    send: postPayload
  };

  function injectHiddenAttribution(form) {
    var attr = buildPayload();
    Object.keys(attr).forEach(function (k) {
      var existing = form.querySelector('input[name="' + k + '"]');
      if (existing) {
        if (!existing.value) existing.value = attr[k];
        return;
      }
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = k;
      input.value = attr[k];
      form.appendChild(input);
    });
  }

  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (!form || !form.matches) return;

    // Option A: Plain HTML <form action=".../webhooks/leads/..." method="POST"> (not data-smoothsales)
    if (!form.matches("form[data-smoothsales]")) {
      var action = form.getAttribute("action") || "";
      if (action.indexOf("/webhooks/leads/") !== -1) {
        injectHiddenAttribution(form);
      }
      return;
    }

    // Option B: JS-intercepted <form data-smoothsales>
    var url = form.getAttribute("data-endpoint") || form.getAttribute("action") || endpoint;
    if (!url) return;
    e.preventDefault();
    var formObj = {};
    new FormData(form).forEach(function (val, key) { formObj[key] = val; });
    var thanks = form.querySelector("[data-smoothsales-thanks]");
    var err = form.querySelector("[data-smoothsales-error]");
    var submitBtn = form.querySelector('[type="submit"]');
    if (thanks) thanks.hidden = true;
    if (err) err.hidden = true;
    if (submitBtn) submitBtn.disabled = true;

    postPayload(url, formObj).then(function (r) {
      if (r.ok) {
        form.reset();
        var redirect = form.getAttribute("data-redirect");
        if (redirect && !/^\\s*(javascript|data|vbscript):/i.test(redirect)) {
          window.location.assign(redirect);
          return;
        }
        if (thanks) thanks.hidden = false;
      } else if (err) {
        err.hidden = false;
      }
    }).catch(function () {
      if (err) err.hidden = false;
    }).finally(function () {
      if (submitBtn) submitBtn.disabled = false;
    });
  });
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
