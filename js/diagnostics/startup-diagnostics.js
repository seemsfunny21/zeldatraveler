/* Temporary startup and touch diagnostics. No gameplay state or credentials are read. */
(function () {
  "use strict";
  if (window.ZeldaStartupDiagnostics) return;

  const STORAGE_KEY = "ztStartupDiagnosticsV1";
  const startedAt = performance.now();
  const events = [];
  let flushTimer = 0;
  let lastScrollAt = 0;
  let lastTouchMoveAt = 0;
  let zipExported = false;
  const AUTO_EXPORT_DELAY_MS = 45000;
  const MAX_EVENTS = 3500;
  const MAX_STORAGE_CHARS = 850000;
  try {
    const previous = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(previous)) events.push(...previous.filter(item => item && typeof item.type === "string").slice(-MAX_EVENTS));
  } catch (_) {}

  function safeUrl(value) {
    try {
      const url = new URL(String(value || ""), location.href);
      url.hash = "";
      for (const key of [...url.searchParams.keys()]) {
        url.searchParams.set(key, "[redacted]");
      }
      return url.origin === location.origin ? url.pathname + url.search : url.origin + url.pathname + url.search;
    } catch (_) { return String(value || "").slice(0, 300); }
  }
  function record(type, detail) {
    const item = { n: events.length + 1, ms: Math.round(performance.now() - startedAt), at: new Date().toISOString(), type, detail: detail || {} };
    events.push(item);
    if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
    if (!flushTimer) flushTimer = setTimeout(flush, 250);
    updateCount();
    return item;
  }
  function flush() {
    flushTimer = 0;
    try {
      let payload = JSON.stringify(events);
      while (payload.length > MAX_STORAGE_CHARS && events.length > 20) {
        events.shift();
        payload = JSON.stringify(events);
      }
      sessionStorage.setItem(STORAGE_KEY, payload);
    } catch (error) {
      // Storage may be disabled or full; in-memory capture remains available.
    }
  }
  function describeElement(element) {
    if (!(element instanceof Element)) return null;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      tag: element.tagName.toLowerCase(),
      id: element.id || "",
      class: typeof element.className === "string" ? element.className.slice(0, 180) : "",
      role: element.getAttribute("role") || "",
      hidden: !!element.hidden,
      open: element.open === true,
      position: style.position,
      zIndex: style.zIndex,
      display: style.display,
      visibility: style.visibility,
      opacity: style.opacity,
      pointerEvents: style.pointerEvents,
      rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) }
    };
  }
  function pointStack(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !document.elementsFromPoint) return [];
    try { return document.elementsFromPoint(x, y).slice(0, 8).map(describeElement); }
    catch (_) { return []; }
  }
  function targetName(target) {
    if (!(target instanceof Element)) return String(target && target.nodeName || "unknown");
    const parts = [];
    let node = target;
    while (node && parts.length < 5) {
      let part = node.tagName.toLowerCase();
      if (node.id) part += "#" + node.id;
      if (typeof node.className === "string" && node.className.trim()) part += "." + node.className.trim().split(/\s+/).slice(0, 3).join(".");
      parts.unshift(part);
      node = node.parentElement;
    }
    return parts.join(" > ").slice(0, 400);
  }
  function eventPoint(event) {
    const touch = event.changedTouches && event.changedTouches[0] || event.touches && event.touches[0];
    return { x: touch ? touch.clientX : event.clientX, y: touch ? touch.clientY : event.clientY };
  }
  function captureInput(event) {
    const now = performance.now();
    if (event.type === "scroll") {
      if (now - lastScrollAt < 180) return;
      lastScrollAt = now;
    }
    if (event.type === "touchmove") {
      if (now - lastTouchMoveAt < 150) return;
      lastTouchMoveAt = now;
    }
    const p = eventPoint(event);
    record("input:" + event.type, {
      target: targetName(event.target),
      x: Number.isFinite(p.x) ? Math.round(p.x) : null,
      y: Number.isFinite(p.y) ? Math.round(p.y) : null,
      trusted: event.isTrusted,
      stack: pointStack(p.x, p.y)
    });
  }
  ["touchstart", "touchmove", "touchend", "touchcancel", "pointerdown", "pointerup", "pointercancel", "click", "wheel", "scroll"].forEach(type => {
    document.addEventListener(type, captureInput, { capture: true, passive: true });
  });

  window.addEventListener("error", event => {
    record("javascript:error", {
      message: String(event.message || "Resource or script error").slice(0, 500),
      file: safeUrl(event.filename),
      line: event.lineno || 0,
      column: event.colno || 0,
      target: event.target && (event.target.src || event.target.href) ? safeUrl(event.target.src || event.target.href) : ""
    });
  }, true);
  window.addEventListener("unhandledrejection", event => {
    const reason = event.reason;
    record("javascript:unhandledrejection", {
      message: String(reason && (reason.message || reason) || "Unknown rejection").slice(0, 700),
      name: reason && reason.name || ""
    });
  });

  document.addEventListener("load", event => {
    const target = event.target;
    if (target instanceof Element && /^(SCRIPT|LINK|IMG|VIDEO|SOURCE)$/.test(target.tagName)) {
      record("resource:loaded", { tag: target.tagName.toLowerCase(), url: safeUrl(target.src || target.href || target.currentSrc), rel: target.rel || "" });
    }
  }, true);
  document.addEventListener("error", event => {
    const target = event.target;
    if (target instanceof Element && /^(SCRIPT|LINK|IMG|VIDEO|SOURCE)$/.test(target.tagName)) {
      record("resource:failed", { tag: target.tagName.toLowerCase(), url: safeUrl(target.src || target.href || target.currentSrc), rel: target.rel || "" });
    }
  }, true);

  const nativeFetch = window.fetch;
  if (typeof nativeFetch === "function") {
    window.fetch = function () {
      const args = arguments;
      const requestUrl = safeUrl(args[0] && args[0].url || args[0]);
      const method = String(args[1] && args[1].method || args[0] && args[0].method || "GET").toUpperCase();
      const started = performance.now();
      record("network:fetch:start", { method, url: requestUrl });
      return nativeFetch.apply(this, args).then(response => {
        record("network:fetch:done", { method, url: requestUrl, status: response.status, ok: response.ok, durationMs: Math.round(performance.now() - started) });
        return response;
      }, error => {
        record("network:fetch:failed", { method, url: requestUrl, message: String(error && error.message || error).slice(0, 300), durationMs: Math.round(performance.now() - started) });
        throw error;
      });
    };
  }
  if (window.XMLHttpRequest) {
    const nativeOpen = XMLHttpRequest.prototype.open;
    const nativeSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__ztDiagRequest = { method: String(method || "GET").toUpperCase(), url: safeUrl(url) };
      return nativeOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      const xhr = this;
      const meta = xhr.__ztDiagRequest || { method: "UNKNOWN", url: "" };
      const started = performance.now();
      record("network:xhr:start", meta);
      xhr.addEventListener("loadend", function () {
        record("network:xhr:done", { method: meta.method, url: meta.url, status: xhr.status, durationMs: Math.round(performance.now() - started) });
      }, { once: true });
      return nativeSend.apply(this, arguments);
    };
  }

  function isOverlay(element) {
    if (!(element instanceof Element)) return false;
    const marker = [element.id, typeof element.className === "string" ? element.className : "", element.getAttribute("role") || ""].join(" ");
    return /overlay|modal|popup|dialog|wizard|confirm|welcome|reminder/i.test(marker) || element.tagName === "DIALOG";
  }
  function isPotentialTouchBlocker(element) {
    if (!(element instanceof Element)) return false;
    if (isOverlay(element)) return true;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") return false;
    const rect = element.getBoundingClientRect();
    const highLayer = Number.parseInt(style.zIndex, 10) >= 100;
    const coversScreen = rect.width >= innerWidth * 0.8 && rect.height >= innerHeight * 0.8;
    return (style.position === "fixed" || style.position === "absolute") && (highLayer || coversScreen);
  }
  function overlaySnapshot() {
    const nodes = new Set(document.querySelectorAll("dialog, [role='dialog'], [class*='overlay'], [id*='Overlay'], [class*='popup'], [class*='modal'], [class*='wizard']"));
    const all = document.body ? document.body.querySelectorAll("*") : [];
    for (let i = 0; i < all.length && i < 2500 && nodes.size < 160; i++) {
      if (isPotentialTouchBlocker(all[i])) nodes.add(all[i]);
    }
    return [...nodes].slice(0, 160).map(el => describeElement(el));
  }
  if (window.MutationObserver && document.documentElement) {
    const observer = new MutationObserver(records => {
      records.forEach(change => {
        const el = change.target instanceof Element ? change.target : change.target.parentElement;
        if (change.type === "childList") {
          [...change.addedNodes, ...change.removedNodes].forEach(node => {
            if (!(node instanceof Element)) return;
            const action = [...change.addedNodes].includes(node) ? "added" : "removed";
            if (node.tagName === "SCRIPT") {
              record("script:dom-" + action, { url: safeUrl(node.src || "inline"), type: node.type || "classic", async: !!node.async, defer: !!node.defer });
            }
            if (isOverlay(node) || node.querySelector && node.querySelector("dialog,[role='dialog'],[class*='overlay']")) {
              record("dom:overlay-node", { action, element: describeElement(node) });
            }
          });
        } else if (el && (isPotentialTouchBlocker(el) || el.id || el.hasAttribute("hidden") || el.hasAttribute("open"))) {
          record("dom:attribute-change", {
            attribute: change.attributeName,
            element: describeElement(el),
            oldValue: String(change.oldValue || "").slice(0, 180)
          });
        }
      });
    });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ["class", "style", "hidden", "open", "aria-hidden"] });
  }

  function resourceSnapshot() {
    return performance.getEntriesByType("resource").map(entry => ({
      name: safeUrl(entry.name), initiatorType: entry.initiatorType,
      durationMs: Math.round(entry.duration), transferSize: entry.transferSize || 0,
      decodedBodySize: entry.decodedBodySize || 0,
      responseStatus: entry.responseStatus || null
    }));
  }
  function serviceWorkerSnapshot() {
    return Promise.resolve().then(async () => {
      if (!("serviceWorker" in navigator)) return { supported: false };
      const registrations = await navigator.serviceWorker.getRegistrations().catch(() => []);
      return {
        supported: true,
        controller: navigator.serviceWorker.controller ? safeUrl(navigator.serviceWorker.controller.scriptURL) : null,
        registrations: registrations.map(reg => ({
          scope: safeUrl(reg.scope), active: reg.active ? safeUrl(reg.active.scriptURL) : null,
          waiting: reg.waiting ? safeUrl(reg.waiting.scriptURL) : null,
          installing: reg.installing ? safeUrl(reg.installing.scriptURL) : null
        })),
        caches: "caches" in window ? await caches.keys().catch(() => []) : []
      };
    });
  }
  function environmentSnapshot() {
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform || "",
      language: navigator.language,
      online: navigator.onLine,
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      screen: { width: screen.width, height: screen.height, orientation: screen.orientation && screen.orientation.type || "" },
      document: { readyState: document.readyState, visibilityState: document.visibilityState, compatMode: document.compatMode },
      page: location.origin + location.pathname,
      startedAt: new Date(performance.timeOrigin).toISOString(),
      appBuild: (document.querySelector('script[src*="startup-diagnostics.js"]') || {}).src || ""
    };
  }
  function makeBundle() {
    flush();
    return Promise.all([serviceWorkerSnapshot()]).then(([serviceWorker]) => ({
      format: "zelda-traveler-diagnostics",
      version: 1,
      generatedAt: new Date().toISOString(),
      environment: environmentSnapshot(),
      serviceWorker,
      events: events.slice(),
      resources: resourceSnapshot(),
      overlaysAtExport: overlaySnapshot(),
      note: "No localStorage, game progress, account credentials, PINs, tokens, form values or network bodies are included."
    }));
  }
  function crc32(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
    }
    return (crc ^ -1) >>> 0;
  }
  function zipStore(files) {
    const encoder = new TextEncoder();
    const local = [], central = [];
    let offset = 0;
    const put16 = (arr, value) => { arr.push(value & 255, (value >>> 8) & 255); };
    const put32 = (arr, value) => { arr.push(value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255); };
    const dos = new Date();
    const dosTime = (dos.getHours() << 11) | (dos.getMinutes() << 5) | Math.floor(dos.getSeconds() / 2);
    const dosDate = ((Math.max(1980, dos.getFullYear()) - 1980) << 9) | ((dos.getMonth() + 1) << 5) | dos.getDate();
    files.forEach(file => {
      const name = encoder.encode(file.name);
      const data = encoder.encode(file.content);
      const crc = crc32(data);
      const header = [];
      put32(header, 0x04034b50); put16(header, 20); put16(header, 0); put16(header, 0);
      put16(header, dosTime); put16(header, dosDate); put32(header, crc);
      put32(header, data.length); put32(header, data.length); put16(header, name.length); put16(header, 0);
      local.push(new Uint8Array(header), name, data);
      const directory = [];
      put32(directory, 0x02014b50); put16(directory, 20); put16(directory, 20); put16(directory, 0); put16(directory, 0);
      put16(directory, dosTime); put16(directory, dosDate); put32(directory, crc);
      put32(directory, data.length); put32(directory, data.length); put16(directory, name.length);
      put16(directory, 0); put16(directory, 0); put16(directory, 0); put16(directory, 0); put32(directory, 0); put32(directory, offset);
      central.push(new Uint8Array(directory), name);
      offset += header.length + name.length + data.length;
    });
    const centralSize = central.reduce((sum, part) => sum + part.length, 0);
    const end = [];
    put32(end, 0x06054b50); put16(end, 0); put16(end, 0); put16(end, files.length);
    put16(end, files.length); put32(end, centralSize); put32(end, offset); put16(end, 0);
    return new Blob([...local, ...central, new Uint8Array(end)], { type: "application/zip" });
  }
  function downloadBlob(blob) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "zelda-traveler-diagnostics-" + new Date().toISOString().replace(/[:.]/g, "-") + ".zip";
    anchor.style.position = "fixed";
    anchor.style.left = "-10000px";
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => { URL.revokeObjectURL(url); anchor.remove(); }, 15000);
    return anchor.download;
  }
  async function exportZip() {
    if (zipExported) return "Το ZIP έχει ήδη δημιουργηθεί σε αυτή την επίσκεψη";
    record("diagnostics:export-requested", { eventsBeforeExport: events.length });
    const bundle = await makeBundle();
    const files = [
      { name: "diagnostics.json", content: JSON.stringify(bundle, null, 2) },
      { name: "README.txt", content: "Zelda Traveler diagnostic bundle\n\nOpen diagnostics.json. It contains startup events, touch/pointer hit-test stacks, JavaScript errors, network request metadata, loaded resources, overlay snapshots and Service Worker/cache information.\n\nThe bundle intentionally excludes localStorage, game progress, form values, account credentials, PINs, passwords, tokens and request/response bodies.\n" }
    ];
    const filename = downloadBlob(zipStore(files));
    zipExported = true;
    record("diagnostics:export-created", { filename, eventCount: events.length });
    flush();
    return filename;
  }
  function updateCount() {
    const count = document.getElementById("ztDiagnosticsCount");
    if (count) count.textContent = String(events.length);
  }
  function setStatus(message) {
    const status = document.getElementById("ztDiagnosticsStatus");
    if (status) status.textContent = message;
  }
  function bindExportButton(button, statusTarget) {
    if (!button || button.dataset.bound) return;
    button.dataset.bound = "1";
    button.addEventListener("click", async event => {
      event.stopPropagation();
      button.disabled = true;
      if (statusTarget) statusTarget.textContent = "Συλλογή καταγραφών και δημιουργία ZIP…";
      try {
        const filename = await exportZip();
        if (statusTarget) statusTarget.textContent = "Δημιουργήθηκε το " + filename + ". Αν δεν ξεκίνησε η λήψη, έλεγξε τις λήψεις του Chrome.";
      } catch (error) {
        if (statusTarget) statusTarget.textContent = "Δεν δημιουργήθηκε το ZIP: " + String(error && error.message || error);
      } finally { button.disabled = false; updateCount(); }
    });
  }
  function bindUI() {
    bindExportButton(document.getElementById("ztDiagnosticsDownloadBtn"), document.getElementById("ztDiagnosticsStatus"));
    let floating = document.getElementById("ztDiagnosticsEmergencyDownload");
    if (!floating) {
      floating = document.createElement("button");
      floating.type = "button";
      floating.id = "ztDiagnosticsEmergencyDownload";
      floating.textContent = "LOG ZIP";
      floating.setAttribute("aria-label", "Άμεση λήψη διαγνωστικών ZIP");
      floating.style.cssText = "position:fixed;right:8px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:2147483647;min-height:42px;padding:8px 12px;border:2px solid #d9b45e;border-radius:12px;background:#211a12;color:#ffe6a5;font:700 12px system-ui,sans-serif;box-shadow:0 3px 14px rgba(0,0,0,.65);touch-action:manipulation;pointer-events:auto;";
      document.body.appendChild(floating);
    }
    bindExportButton(floating, null);
    updateCount();
    record("diagnostics:auto-export-scheduled", { delayMs: AUTO_EXPORT_DELAY_MS });
    setTimeout(async () => {
      if (zipExported) return;
      record("diagnostics:auto-export-started", { delayMs: AUTO_EXPORT_DELAY_MS });
      try {
        const filename = await exportZip();
        setStatus("Αυτόματη λήψη διαγνωστικού ZIP: " + filename);
        floating.textContent = "ZIP ΕΤΟΙΜΟ";
      } catch (error) {
        setStatus("Απέτυχε η αυτόματη λήψη ZIP: " + String(error && error.message || error));
        floating.textContent = "LOG ZIP";
      }
    }, AUTO_EXPORT_DELAY_MS);
  }

  const api = { record, exportZip, snapshot: () => ({ events: events.slice(), resources: resourceSnapshot(), overlays: overlaySnapshot() }) };
  window.ZeldaStartupDiagnostics = api;
  record("startup:logger-ready", { href: location.origin + location.pathname, readyState: document.readyState });
  record("startup:document-start", { timeOrigin: performance.timeOrigin });
  document.addEventListener("readystatechange", () => record("document:readyState", { state: document.readyState }));
  document.addEventListener("DOMContentLoaded", () => {
    record("document:DOMContentLoaded", { scripts: [...document.scripts].map(script => safeUrl(script.src || "inline")) });
    bindUI();
  }, { once: true });
  window.addEventListener("load", () => {
    record("window:load", { resourceCount: performance.getEntriesByType("resource").length });
    record("startup:overlay-snapshot", { overlays: overlaySnapshot() });
    flush();
  }, { once: true });
  window.addEventListener("pageshow", event => record("window:pageshow", { persisted: event.persisted }));
  window.addEventListener("pagehide", event => { record("window:pagehide", { persisted: event.persisted }); flush(); });
  document.addEventListener("visibilitychange", () => record("document:visibilitychange", { state: document.visibilityState }));
  window.addEventListener("online", () => record("network:online"));
  window.addEventListener("offline", () => record("network:offline"));
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("controllerchange", () => record("serviceworker:controllerchange", { controller: navigator.serviceWorker.controller ? safeUrl(navigator.serviceWorker.controller.scriptURL) : null }));
    navigator.serviceWorker.getRegistration().then(reg => record("serviceworker:registration", {
      found: !!reg, scope: reg ? safeUrl(reg.scope) : null,
      active: reg && reg.active ? safeUrl(reg.active.scriptURL) : null,
      waiting: !!(reg && reg.waiting), installing: !!(reg && reg.installing)
    })).catch(error => record("serviceworker:error", { message: String(error && error.message || error) }));
  }
  updateCount();
})();