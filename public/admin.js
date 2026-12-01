/* Care2Mind – admin dashboard */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // Escape anything that came from a visitor before it goes into HTML
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function parseISO(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function todayISO() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function fmtDate(iso, opts) { return parseISO(iso).toLocaleDateString("en-GB", opts || { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
  function fmtStamp(sqlUtc) {
    // SQLite datetime('now') is UTC "YYYY-MM-DD HH:MM:SS"
    var d = new Date(sqlUtc.replace(" ", "T") + "Z");
    return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  /* ---------- API ---------- */
  function api(path, options) {
    options = options || {};
    return fetch("/api/admin" + path, {
      method: options.method || "GET",
      credentials: "same-origin",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 401 && path !== "/login") { showLogin(); throw new Error("Your session has ended. Please sign in again."); }
        if (!res.ok) throw new Error(data.error || "Request failed.");
        return data;
      });
    }, function () { throw new Error("Can't reach the server."); });
  }

  /* ---------- Toasts ---------- */
  function toast(message, type) {
    var el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = message;
    $("#toasts").appendChild(el);
    setTimeout(function () {
      el.classList.add("leaving");
      setTimeout(function () { el.remove(); }, 300);
    }, 3500);
  }

  /* ---------- Login ---------- */
  var loginView = $("#login-view");
  var appView = $("#app-view");
  var loginForm = $("#login-form");
  var loginError = $(".login-error");

  function showLogin() {
    appView.hidden = true;
    loginView.hidden = false;
    loginForm.password.value = "";
    loginForm.password.focus();
  }

  function showApp() {
    loginView.hidden = true;
    appView.hidden = false;
    selectTab(location.hash.slice(1) || "overview");
  }

  $(".pw-toggle").addEventListener("click", function () {
    var input = loginForm.password;
    var show = input.type === "password";
    input.type = show ? "text" : "password";
    this.setAttribute("aria-label", show ? "Hide password" : "Show password");
    this.innerHTML = '<ion-icon name="' + (show ? "eye-off-outline" : "eye-outline") + '"></ion-icon>';
  });

  loginForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = loginForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    loginError.hidden = true;
    api("/login", { method: "POST", body: { password: loginForm.password.value } })
      .then(showApp)
      .catch(function (err) {
        loginError.textContent = err.message;
        loginError.hidden = false;
        loginForm.classList.remove("shake");
        void loginForm.offsetWidth;
        loginForm.classList.add("shake");
        loginForm.password.select();
      })
      .then(function () { btn.disabled = false; });
  });

  $("#logout").addEventListener("click", function () {
    api("/logout", { method: "POST" }).catch(function () {}).then(function () {
      history.replaceState(null, "", location.pathname);
      showLogin();
    });
  });

  /* ---------- Tabs ---------- */
  var loaders = {};

  function selectTab(name) {
    if (!$('[data-panel="' + name + '"]')) name = "overview";
    $$(".tab").forEach(function (t) { t.setAttribute("aria-selected", t.dataset.tab === name ? "true" : "false"); });
    $$("[data-panel]").forEach(function (p) { p.hidden = p.dataset.panel !== name; });
    if (location.hash.slice(1) !== name) history.replaceState(null, "", "#" + name);
    loaders[name]();
    loadStats();
  }

  $$(".tab").forEach(function (t) { t.addEventListener("click", function () { selectTab(t.dataset.tab); }); });
  $$("[data-goto]").forEach(function (b) { b.addEventListener("click", function () { selectTab(b.dataset.goto); }); });
  $$("[data-refresh]").forEach(function (b) { b.addEventListener("click", function () { loaders.overview(); loadStats(); toast("Refreshed"); }); });

  /* ---------- Stats & pills ---------- */
  function setPill(el, n) { el.textContent = n; el.hidden = !n; }

  function renderBars(list, rows, key) {
    var max = rows.reduce(function (m, r) { return Math.max(m, r.count); }, 0);
    list.innerHTML = rows.length
      ? rows.map(function (r) {
          return '<li><div class="bar-label"><span>' + esc(r[key]) + "</span><b>" + r.count +
            '</b></div><div class="bar-track"><div class="bar-fill" style="width:' + (r.count / max) * 100 + '%"></div></div></li>';
        }).join("")
      : '<li class="muted small">No bookings yet.</li>';
  }

  function loadStats() {
    return api("/stats").then(function (s) {
      $("#st-pending").textContent = s.pending;
      $("#st-today").textContent = s.today;
      $("#st-upcoming").textContent = s.upcoming;
      $("#st-unread").textContent = s.unread;
      $("#st-total").textContent = s.total + " total";
      setPill($("#pending-pill"), s.pending);
      setPill($("#unread-pill"), s.unread);

      renderBars($("#service-bars"), s.byService, "service");
      renderBars($("#location-bars"), s.byLocation, "location");
      return s;
    }).catch(function (err) { toast(err.message, "error"); });
  }

  /* ---------- Overview ---------- */
  loaders.overview = function () {
    var h = new Date().getHours();
    $("#greeting").textContent = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    $("#today-label").textContent = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    api("/bookings?range=upcoming").then(function (data) {
      var next = data.bookings.filter(function (b) { return b.status === "pending" || b.status === "confirmed"; }).slice(0, 5);
      $("#next-list").innerHTML = next.length
        ? next.map(function (b) {
            var d = parseISO(b.date);
            return '<li><span class="date-chip"><b>' + d.getDate() + "</b><small>" +
              d.toLocaleDateString("en-GB", { month: "short" }) + "</small></span>" +
              '<div class="next-info"><strong>' + esc(b.name) + "</strong><span>" + esc(b.service) + " · " + esc(b.location) + " · " +
              (b.date === todayISO() ? "Today" : fmtDate(b.date, { weekday: "short" })) + " " + esc(b.time) + "</span></div>" +
              '<span class="badge ' + esc(b.status) + '">' + esc(b.status) + "</span></li>";
          }).join("")
        : '<li class="muted small">Nothing scheduled. Enjoy the calm.</li>';
    }).catch(function (err) { toast(err.message, "error"); });
  };

  /* ---------- Bookings ---------- */
  var filters = $("#filters");
  var searchTimer;

  function filterQuery() {
    var params = new URLSearchParams();
    var range = filters.querySelector('input[name="range"]:checked').value;
    if (range !== "all") params.set("range", range);
    if (filters.status.value) params.set("status", filters.status.value);
    if (filters.location.value) params.set("location", filters.location.value);
    if (filters.q.value.trim()) params.set("q", filters.q.value.trim());
    return params.toString();
  }

  var ACTIONS = {
    pending:   [["confirmed", "Confirm", "checkmark", "ok"], ["cancelled", "Cancel", "close", "warn"]],
    confirmed: [["completed", "Complete", "checkmark-done", "done"], ["cancelled", "Cancel", "close", "warn"]],
    completed: [],
    cancelled: [["pending", "Restore", "arrow-undo", ""]]
  };

  function bookingRow(b) {
    var buttons = (ACTIONS[b.status] || []).map(function (a) {
      return '<button type="button" class="icon-btn ' + a[3] + '" data-id="' + b.id + '" data-status="' + a[0] + '">' +
        '<ion-icon name="' + a[2] + '"></ion-icon>' + a[1] + "</button>";
    }).join("");

    var mail = "mailto:" + encodeURIComponent(b.email) +
      "?subject=" + encodeURIComponent("Your Care2Mind appointment (" + b.reference + ")") +
      "&body=" + encodeURIComponent("Hi " + b.name.split(" ")[0] + ",\n\nThank you for booking a " + b.service +
        " session " + (b.location === "Online" ? "online" : "in " + b.location) + " on " +
        fmtDate(b.date, { weekday: "long", day: "numeric", month: "long" }) + " at " + b.time + ".\n\n");

    return "<tr>" +
      '<td data-label="When"><span class="cell-main">' + esc(fmtDate(b.date)) + "</span><span class=\"cell-sub\">" + esc(b.time) +
        (b.date === todayISO() ? " · Today" : "") + '</span><span class="ref">' + esc(b.reference) + "</span></td>" +
      '<td data-label="Client"><span class="cell-main">' + esc(b.name) + '</span><span class="cell-sub"><a href="mailto:' + esc(b.email) + '">' +
        esc(b.email) + '</a></span><span class="cell-sub"><a href="tel:' + esc(b.phone.replace(/[^\d+]/g, "")) + '">' + esc(b.phone) + "</a></span>" +
        (b.message ? '<div class="note">' + esc(b.message) + "</div>" : "") + "</td>" +
      '<td data-label="Service & location">' + esc(b.service) +
        '<br><span class="loc-chip"><ion-icon name="' + (b.location === "Online" ? "videocam-outline" : "location-outline") +
        '"></ion-icon>' + esc(b.location) + "</span></td>" +
      '<td data-label="Status"><span class="badge ' + esc(b.status) + '">' + esc(b.status) + "</span></td>" +
      '<td class="right"><div class="actions">' + buttons +
        '<a class="icon-btn" href="' + esc(mail) + '" title="Email client"><ion-icon name="mail-outline"></ion-icon></a>' +
        '<button type="button" class="icon-btn danger" data-id="' + b.id + '" data-delete title="Delete booking" aria-label="Delete booking"><ion-icon name="trash-outline"></ion-icon></button>' +
      "</div></td></tr>";
  }

  loaders.bookings = function () {
    var qs = filterQuery();
    $("#export-csv").href = "/api/admin/bookings.csv" + (qs ? "?" + qs : "");
    return api("/bookings" + (qs ? "?" + qs : "")).then(function (data) {
      $("#bookings-body").innerHTML = data.bookings.map(bookingRow).join("");
      $("#bookings-empty").hidden = data.bookings.length > 0;
    }).catch(function (err) { toast(err.message, "error"); });
  };

  filters.addEventListener("change", loaders.bookings);
  filters.addEventListener("submit", function (e) { e.preventDefault(); });
  filters.q.addEventListener("input", function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loaders.bookings, 250);
  });

  $("#bookings-body").addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-id]");
    if (!btn) return;
    var id = btn.dataset.id;

    if (btn.hasAttribute("data-delete")) {
      if (!confirm("Delete this booking permanently? This can't be undone.")) return;
      btn.disabled = true;
      api("/bookings/" + id, { method: "DELETE" })
        .then(function () { toast("Booking deleted"); loaders.bookings(); loadStats(); })
        .catch(function (err) { btn.disabled = false; toast(err.message, "error"); });
      return;
    }

    var status = btn.dataset.status;
    if (status === "cancelled" && !confirm("Cancel this booking? The time slot will become available again.")) return;
    btn.disabled = true;
    api("/bookings/" + id, { method: "PATCH", body: { status: status } })
      .then(function () { toast("Booking marked " + status, "success"); loaders.bookings(); loadStats(); })
      .catch(function (err) { btn.disabled = false; toast(err.message, "error"); });
  });

  /* ---------- Messages ---------- */
  function messageItem(m) {
    var reply = "mailto:" + encodeURIComponent(m.email) + "?subject=" + encodeURIComponent("Re: " + (m.subject || "Your message to Care2Mind"));
    return '<li class="msg' + (m.is_read ? "" : " unread") + '">' +
      '<div class="msg-head"><div class="msg-from">' + (m.is_read ? "" : '<span class="new-dot" aria-label="Unread"></span>') +
        "<strong>" + esc(m.name) + '</strong><a href="mailto:' + esc(m.email) + '">' + esc(m.email) + "</a></div>" +
        '<span class="muted small">' + esc(fmtStamp(m.created_at)) + "</span></div>" +
      (m.subject ? '<p class="msg-subject">' + esc(m.subject) + "</p>" : "") +
      '<p class="msg-body">' + esc(m.body) + "</p>" +
      '<div class="actions">' +
        '<a class="icon-btn ok" href="' + esc(reply) + '"><ion-icon name="arrow-undo-outline"></ion-icon>Reply</a>' +
        '<button type="button" class="icon-btn" data-id="' + m.id + '" data-read="' + (m.is_read ? 0 : 1) + '"><ion-icon name="' +
          (m.is_read ? "mail-unread-outline" : "mail-open-outline") + '"></ion-icon>' + (m.is_read ? "Mark unread" : "Mark read") + "</button>" +
        '<button type="button" class="icon-btn danger" data-id="' + m.id + '" data-delete><ion-icon name="trash-outline"></ion-icon>Delete</button>' +
      "</div></li>";
  }

  loaders.messages = function () {
    return api("/messages").then(function (data) {
      $("#message-list").innerHTML = data.messages.map(messageItem).join("");
      $("#messages-empty").hidden = data.messages.length > 0;
    }).catch(function (err) { toast(err.message, "error"); });
  };

  $("#message-list").addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-id]");
    if (!btn) return;
    var id = btn.dataset.id;
    var req;
    if (btn.hasAttribute("data-delete")) {
      if (!confirm("Delete this message permanently?")) return;
      req = api("/messages/" + id, { method: "DELETE" });
    } else {
      req = api("/messages/" + id, { method: "PATCH", body: { is_read: btn.dataset.read === "1" } });
    }
    btn.disabled = true;
    req.then(function () { loaders.messages(); loadStats(); })
      .catch(function (err) { btn.disabled = false; toast(err.message, "error"); });
  });

  // Replying counts as reading
  $("#message-list").addEventListener("click", function (e) {
    var link = e.target.closest("a.icon-btn.ok");
    if (!link) return;
    var markBtn = link.parentNode.querySelector('button[data-read="1"]');
    if (markBtn) markBtn.click();
  });

  // Keep the dashboard fresh while it's open
  setInterval(function () {
    if (!appView.hidden && !document.hidden) loadStats();
  }, 60000);

  /* ---------- Start ---------- */
  fetch("/api/admin/me", { credentials: "same-origin" })
    .then(function (res) { if (res.ok) showApp(); else showLogin(); })
    .catch(showLogin);
})();
