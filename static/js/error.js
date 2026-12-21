(function () {
  "use strict";
  function logError(value) {
    var logged = true;
    try { console.error(value); } catch (e) { logged = false; void e; }
    return logged;
  }
  async function readBody(resp) {
    try { return await resp.clone().json(); } catch (e) { void e; }
    var text = null;
    try { text = await resp.clone().text(); } catch (e) { void e; }
    return text;
  }
  function detail(err, ctx) {
    var payload = {
      message: err && err.message ? err.message : String(err),
      stack: err && err.stack ? err.stack : null,
      url: ctx && ctx.url ? ctx.url : location.href,
      method: ctx && ctx.method ? ctx.method : null,
      status: ctx && ctx.status ? ctx.status : null,
      request_id: ctx && ctx.request_id ? ctx.request_id : null,
      body: ctx && ctx.body ? ctx.body : null,
      timestamp: new Date().toISOString(),
    };
    if (!logError(payload)) console.error(err);
    // also surface a short toast if available
    try {
      var msg = payload.message + (payload.request_id ? " [" + payload.request_id + "]" : "");
      if (window.showToast) window.showToast(msg, "error");
      else if (window.toastr) window.toastr.error(msg);
    } catch (e) {
      // A missing or broken toast helper must not hide the logged error.
      void e;
    }
    return payload;
  }
  window.addEventListener("error", function (e) {
    detail(e.error || e.message, { url: location.href });
  });
  window.addEventListener("unhandledrejection", function (e) {
    detail(e.reason, { url: location.href });
  });
  window.apiFetch = async function (url, opts) {
    opts = opts || {};
    try {
      var resp = await fetch(url, opts);
      if (!resp.ok) {
        var rid = resp.headers.get("X-Request-ID") || "";
        var body = await readBody(resp);
        detail(new Error("apiFetch " + (opts.method || "GET") + " " + url + " -> " + resp.status), {
          url: url, method: opts.method || "GET", status: resp.status, request_id: rid, body: body,
        });
        // re-throw with request_id for caller correlation
        var err = new Error(body && body.error && body.error.message ? body.error.message : "Request failed (" + resp.status + ")");
        err.status = resp.status; err.request_id = rid; err.body = body;
        throw err;
      }
      return resp;
    } catch (err) {
      if (!err.status) detail(err, { url: url, method: opts.method || "GET" });
      throw err;
    }
  };
})();
