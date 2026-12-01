/* Care2Mind Psychology – site behaviour */
(function () {
  "use strict";

  var PHONE = "264812233937"; // WhatsApp number (no + or spaces)

  /* ---------- Helpers ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function toISO(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parseISO(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function formatDate(iso) {
    return parseISO(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  function api(path, options) {
    options = options || {};
    return fetch(path, {
      method: options.method || "GET",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || "Something went wrong. Please try again.");
          err.status = res.status;
          err.fields = data.errors || {};
          throw err;
        }
        return data;
      });
    }, function () {
      var err = new Error("We couldn't reach the server. Check your connection and try again.");
      err.fields = {};
      throw err;
    });
  }

  /* ---------- Toasts ---------- */
  var stack = document.createElement("div");
  stack.className = "toast-stack";
  stack.setAttribute("aria-live", "polite");
  document.body.appendChild(stack);

  function toast(message, type) {
    var el = document.createElement("div");
    el.className = "toast " + (type || "");
    var icon = type === "error" ? "alert-circle-outline" : "checkmark-circle-outline";
    el.innerHTML = '<ion-icon name="' + icon + '"></ion-icon><span></span>';
    el.querySelector("span").textContent = message;
    stack.appendChild(el);
    setTimeout(function () {
      el.classList.add("leaving");
      setTimeout(function () { el.remove(); }, 300);
    }, 4500);
  }

  function setBusy(btn, busy) {
    btn.disabled = busy;
    btn.classList.toggle("loading", busy);
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- Navigation ---------- */
  var toggle = document.getElementById("nav-toggle");
  var header = document.querySelector(".site-header");

  document.querySelectorAll(".nav nav a").forEach(function (link) {
    link.addEventListener("click", function () { if (toggle) toggle.checked = false; });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && toggle) toggle.checked = false;
  });

  var page = location.pathname.split("/").pop() || "home.html";
  if (page === "about") page = "about.html";
  document.querySelectorAll(".nav nav a:not(.btn)").forEach(function (link) {
    if (link.getAttribute("href") === page) link.classList.add("active");
  });

  /* ---------- Scroll progress, header shadow, back-to-top ---------- */
  var progress = document.createElement("div");
  progress.className = "scroll-progress";
  document.body.appendChild(progress);

  var toTop = document.createElement("button");
  toTop.className = "to-top";
  toTop.type = "button";
  toTop.setAttribute("aria-label", "Back to top");
  toTop.innerHTML = '<ion-icon name="arrow-up"></ion-icon>';
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  document.body.appendChild(toTop);

  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";
    if (header) header.classList.toggle("scrolled", y > 10);
    toTop.classList.toggle("show", y > 600);
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll + stat counters ---------- */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealTargets = document.querySelectorAll(
    ".section-head, .card, .step-list li, .accordion details, .value, .member, .story-grid > *, .hours, .bookingform, .mission-card, .quote-card, .contact-form, .contact-intro"
  );

  function countUp(el) {
    var target = +el.getAttribute("data-count");
    var suffix = el.getAttribute("data-suffix") || "";
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var t = Math.min((ts - start) / 1200, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  if ("IntersectionObserver" in window && !reduceMotion) {
    revealTargets.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        if (entry.target.hasAttribute("data-count")) countUp(entry.target);
        else entry.target.classList.add("visible");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealTargets.forEach(function (el) { io.observe(el); });
    document.querySelectorAll("[data-count]").forEach(function (el) { io.observe(el); });
  }

  /* ---------- FAQ: one open at a time ---------- */
  var faqItems = document.querySelectorAll(".accordion details");
  faqItems.forEach(function (item) {
    item.addEventListener("toggle", function () {
      if (!item.open) return;
      faqItems.forEach(function (other) { if (other !== item) other.open = false; });
    });
  });

  /* ---------- Testimonials carousel ---------- */
  document.querySelectorAll("[data-carousel]").forEach(function (carousel) {
    var track = carousel.querySelector(".carousel-track");
    var cards = track.children;
    var dots = carousel.querySelector(".carousel-dots");

    function perView() {
      return Math.max(1, Math.round(track.clientWidth / cards[0].getBoundingClientRect().width));
    }
    function pageCount() { return Math.max(1, cards.length - perView() + 1); }
    function current() {
      var w = cards[0].getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0);
      return Math.round(track.scrollLeft / w);
    }
    function goTo(i) {
      var n = pageCount();
      i = (i + n) % n;
      track.scrollTo({ left: cards[i].offsetLeft - track.offsetLeft, behavior: reduceMotion ? "auto" : "smooth" });
    }

    function buildDots() {
      dots.innerHTML = "";
      for (var i = 0; i < pageCount(); i++) {
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-label", "Show testimonial " + (i + 1));
        b.addEventListener("click", goTo.bind(null, i));
        dots.appendChild(b);
      }
      updateDots();
    }
    function updateDots() {
      var c = current();
      Array.prototype.forEach.call(dots.children, function (d, i) {
        d.setAttribute("aria-selected", i === c ? "true" : "false");
      });
    }

    carousel.querySelectorAll(".carousel-btn").forEach(function (btn) {
      btn.addEventListener("click", function () { goTo(current() + +btn.getAttribute("data-dir")); });
    });
    track.addEventListener("scroll", function () { requestAnimationFrame(updateDots); }, { passive: true });
    window.addEventListener("resize", buildDots);
    buildDots();

    // Gentle autoplay, paused while the visitor interacts
    if (!reduceMotion) {
      var paused = false;
      ["mouseenter", "focusin", "touchstart"].forEach(function (ev) {
        carousel.addEventListener(ev, function () { paused = true; }, { passive: true });
      });
      ["mouseleave", "focusout"].forEach(function (ev) {
        carousel.addEventListener(ev, function () { paused = false; });
      });
      setInterval(function () { if (!paused && !document.hidden) goTo(current() + 1); }, 6000);
    }
  });

  /* ---------- Locations slider (infinite marquee) ---------- */
  document.querySelectorAll("[data-marquee]").forEach(function (marquee) {
    var track = marquee.querySelector(".marquee-track");
    var section = marquee.closest("section") || marquee;
    var pauseBtn = section.querySelector("[data-marquee-pause]");
    var originals = Array.prototype.slice.call(track.children);

    // Duplicate the cards so the strip can loop without a gap
    originals.forEach(function (li) {
      var clone = li.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });

    var SPEED = 40;               // px per second
    var x = 0;                    // current offset (negative = moved left)
    var setWidth = 0;             // width of one full set of cards
    var hoverPause = false;
    var userPaused = reduceMotion;
    var nudge = null;             // {from, to, start} for arrow-button animation
    var drag = null;
    var last = null;

    function measure() {
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      setWidth = track.children[originals.length].offsetLeft - track.children[0].offsetLeft;
      if (!setWidth) setWidth = track.scrollWidth / 2 + gap / 2;
    }
    function wrap() {
      if (!setWidth) return;
      while (x <= -setWidth) x += setWidth;
      while (x > 0) x -= setWidth;
    }
    function render() { track.style.transform = "translate3d(" + x + "px,0,0)"; }

    function setPaused(p) {
      userPaused = p;
      if (pauseBtn) {
        pauseBtn.setAttribute("aria-label", p ? "Play slider" : "Pause slider");
        pauseBtn.innerHTML = '<ion-icon name="' + (p ? "play" : "pause") + '"></ion-icon>';
      }
    }
    setPaused(userPaused);

    function frame(ts) {
      var dt = last == null ? 0 : Math.min((ts - last) / 1000, 0.1);
      last = ts;
      if (nudge) {
        var t = Math.min((ts - nudge.start) / 450, 1);
        var eased = 1 - Math.pow(1 - t, 3);
        x = nudge.from + (nudge.to - nudge.from) * eased;
        if (t >= 1) nudge = null;
      } else if (!drag && !hoverPause && !userPaused && !document.hidden) {
        x -= SPEED * dt;
      }
      wrap();
      render();
      requestAnimationFrame(frame);
    }

    // Pause while the visitor is looking at or interacting with the cards
    marquee.addEventListener("mouseenter", function () { hoverPause = true; });
    marquee.addEventListener("mouseleave", function () { hoverPause = false; });
    marquee.addEventListener("focusin", function () { hoverPause = true; });
    marquee.addEventListener("focusout", function () { hoverPause = false; });

    // Drag / swipe
    marquee.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      drag = { startX: e.clientX, startOffset: x, moved: false };
      nudge = null;
      marquee.setPointerCapture(e.pointerId);
    });
    marquee.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.startX;
      if (Math.abs(dx) > 4) {
        drag.moved = true;
        marquee.classList.add("dragging");
      }
      x = drag.startOffset + dx;
    });
    function endDrag() {
      drag = null;
      marquee.classList.remove("dragging");
    }
    marquee.addEventListener("pointerup", endDrag);
    marquee.addEventListener("pointercancel", endDrag);

    // Arrow buttons move by one card
    section.querySelectorAll("[data-marquee-dir]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var card = track.children[0];
        var step = card.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0);
        var dir = +btn.getAttribute("data-marquee-dir");
        var from = nudge ? nudge.to : x;
        nudge = { from: x, to: from - dir * step, start: performance.now() };
      });
    });
    if (pauseBtn) pauseBtn.addEventListener("click", function () { setPaused(!userPaused); });

    window.addEventListener("resize", measure);
    window.addEventListener("load", measure);
    measure();
    requestAnimationFrame(frame);
  });

  /* ---------- Shared field validation ---------- */
  function setError(field, message) {
    var wrap = field.closest(".field");
    var slot = wrap && wrap.querySelector(".error");
    if (slot) slot.textContent = message || "";
    if (wrap) wrap.classList.toggle("invalid", !!message);
    field.setAttribute("aria-invalid", message ? "true" : "false");
  }

  function showServerErrors(form, fields) {
    var first = null;
    Object.keys(fields).forEach(function (name) {
      var field = form.elements[name];
      if (!field) return;
      setError(field, fields[name]);
      if (!first) first = field;
    });
    if (first) first.focus();
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ---------- Booking form ---------- */
  var form = document.getElementById("booking-form");
  if (form) {
    var dateInput = form.elements.date;
    var timeSelect = form.elements.time;
    var success = document.getElementById("form-success");
    var alertBox = form.querySelector(".form-alert");
    var submitBtn = form.querySelector('button[type="submit"]');
    var slotRequest = 0;

    var maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 90);
    dateInput.min = toISO(new Date());
    dateInput.max = toISO(maxDate);

    function setTimeOptions(placeholder, slots) {
      timeSelect.innerHTML = "";
      timeSelect.add(new Option(placeholder, ""));
      (slots || []).forEach(function (s) {
        var opt = new Option(s.available ? s.time : s.time + " (booked)", s.time);
        opt.disabled = !s.available;
        timeSelect.add(opt);
      });
      timeSelect.disabled = !slots || !slots.some(function (s) { return s.available; });
    }

    function loadTimes() {
      var value = dateInput.value;
      if (!value) return setTimeOptions("Pick a date first");
      var id = ++slotRequest;
      setTimeOptions("Checking availability…");
      return api("/api/availability?date=" + encodeURIComponent(value)).then(function (data) {
        if (id !== slotRequest) return;
        if (data.closed) return setTimeOptions("Closed on Sundays");
        var free = data.slots.filter(function (s) { return s.available; }).length;
        if (!data.slots.length) return setTimeOptions("No times left today");
        if (!free) return setTimeOptions("Fully booked – try another day", data.slots);
        setTimeOptions("Choose a time (" + free + " free)", data.slots);
      }).catch(function (err) {
        if (id !== slotRequest) return;
        setTimeOptions("Unavailable");
        setError(dateInput, err.message);
      });
    }

    dateInput.addEventListener("change", function () {
      if (validateField(dateInput)) loadTimes();
      else setTimeOptions("Pick another date");
    });

    function validateField(field) {
      var v = (field.value || "").trim();
      var msg = "";
      switch (field.name) {
        case "name": if (v.length < 2) msg = "Please enter your full name."; break;
        case "email": if (!EMAIL_RE.test(v)) msg = "Please enter a valid email address."; break;
        case "phone": if (v.replace(/[^\d]/g, "").length < 7) msg = "Please enter a valid phone number."; break;
        case "service": if (!v) msg = "Please choose a service."; break;
        case "date":
          if (!v) msg = "Please choose a date.";
          else if (v < dateInput.min) msg = "Please choose a future date.";
          else if (v > dateInput.max) msg = "Bookings open up to 90 days ahead.";
          else if (parseISO(v).getDay() === 0) msg = "We're closed on Sundays. Please pick another day.";
          break;
        case "time": if (!v) msg = dateInput.value ? "Please choose a time." : "Please choose a date first."; break;
      }
      setError(field, msg);
      return !msg;
    }

    var bookingFields = ["name", "email", "phone", "service", "date", "time"];
    bookingFields.forEach(function (name) {
      var field = form.elements[name];
      field.addEventListener("blur", function () { validateField(field); });
      field.addEventListener("input", function () {
        if (field.closest(".field").classList.contains("invalid")) validateField(field);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      alertBox.hidden = true;

      var firstInvalid = null;
      bookingFields.forEach(function (name) {
        var field = form.elements[name];
        if (!validateField(field) && !firstInvalid) firstInvalid = field;
      });
      if (firstInvalid) return firstInvalid.focus();

      var payload = {};
      bookingFields.concat("message").forEach(function (n) { payload[n] = form.elements[n].value.trim(); });

      setBusy(submitBtn, true);
      api("/api/bookings", { method: "POST", body: payload })
        .then(function (b) {
          var when = formatDate(b.date) + " at " + b.time;
          document.getElementById("success-name").textContent = b.name.split(" ")[0];
          document.getElementById("success-ref").textContent = b.reference;
          document.getElementById("success-service").textContent = b.service;
          document.getElementById("success-when").textContent = when;
          document.getElementById("success-wa").href = "https://wa.me/" + PHONE + "?text=" + encodeURIComponent(
            "Hello Care2Mind, I just requested a " + b.service + " session for " + when + ". My reference is " + b.reference + "."
          );
          form.hidden = true;
          success.hidden = false;
          success.focus({ preventScroll: true });
          success.scrollIntoView({ behavior: "smooth", block: "center" });
          toast("Booking request received. Reference " + b.reference, "success");
        })
        .catch(function (err) {
          alertBox.textContent = err.message;
          alertBox.hidden = false;
          showServerErrors(form, err.fields);
          if (err.status === 409) loadTimes();
          toast(err.message, "error");
        })
        .then(function () { setBusy(submitBtn, false); });
    });

    document.getElementById("form-reset").addEventListener("click", function () {
      form.reset();
      form.querySelectorAll(".field").forEach(function (f) { f.classList.remove("invalid"); });
      form.querySelectorAll(".error").forEach(function (s) { s.textContent = ""; });
      alertBox.hidden = true;
      setTimeOptions("Pick a date first");
      success.hidden = true;
      form.hidden = false;
      form.elements.name.focus();
    });
  }

  /* ---------- Contact form ---------- */
  var contact = document.getElementById("contact-form");
  if (contact) {
    var contactBtn = contact.querySelector('button[type="submit"]');

    function validateContact(field) {
      var v = field.value.trim();
      var msg = "";
      if (field.name === "name" && v.length < 2) msg = "Please enter your name.";
      if (field.name === "email" && !EMAIL_RE.test(v)) msg = "Please enter a valid email address.";
      if (field.name === "body" && v.length < 10) msg = "Please write at least 10 characters.";
      setError(field, msg);
      return !msg;
    }

    ["name", "email", "body"].forEach(function (n) {
      var f = contact.elements[n];
      f.addEventListener("blur", function () { validateContact(f); });
      f.addEventListener("input", function () {
        if (f.closest(".field").classList.contains("invalid")) validateContact(f);
      });
    });

    contact.addEventListener("submit", function (e) {
      e.preventDefault();
      var first = null;
      ["name", "email", "body"].forEach(function (n) {
        if (!validateContact(contact.elements[n]) && !first) first = contact.elements[n];
      });
      if (first) return first.focus();

      setBusy(contactBtn, true);
      api("/api/messages", {
        method: "POST",
        body: {
          name: contact.elements.name.value,
          email: contact.elements.email.value,
          subject: contact.elements.subject.value,
          body: contact.elements.body.value
        }
      })
        .then(function () {
          contact.reset();
          toast("Thanks! Your message has been sent. We'll reply soon.", "success");
        })
        .catch(function (err) {
          showServerErrors(contact, err.fields);
          toast(err.message, "error");
        })
        .then(function () { setBusy(contactBtn, false); });
    });
  }
})();
