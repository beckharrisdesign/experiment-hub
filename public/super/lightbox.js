/*
 * Image lightbox for beckharrisdesign.com (Notion → Super).
 *
 * Replaces Super's stock snippet (sites.super.so/snippets/v2/lightbox.js),
 * which opens one image at a time with no keyboard, no captions, no
 * neighbours and no hi-res: it re-shows the same 1920px file the page
 * already loaded, and the only way out is the close button or a click.
 *
 * What this one does:
 *   - Gallery: every content image on the page, in reading order,
 *     including ::links thumbnails rendered by components.js (captioned
 *     with their row's title and description).
 *     ← / → keys, on-screen buttons, and swipe on touch screens.
 *   - Caption: the Notion caption under the image (alt text as fallback),
 *     plus a "3 / 7" counter.
 *   - Hi-res: shows the already-loaded image instantly, then swaps in a
 *     larger Cloudflare variant once it arrives. Neighbours are preloaded.
 *   - Zoom: click the image (or press Z) to see it at full size and pan by
 *     scrolling or dragging. Only offered when there is more to see.
 *   - Accessible: images are keyboard-focusable buttons; the viewer is a
 *     modal dialog that traps focus, closes on Esc, and returns focus to the
 *     image that opened it. Honours prefers-reduced-motion.
 *   - Locks page scroll while open.
 *
 * Install: Super's head code carries one line (and Super's own lightbox
 * snippet comes out — see experiments/super-css-control/README.md):
 *
 *   <script src="https://labs.beckharrisdesign.com/super/lightbox.js" async></script>
 *
 * Styles live in site.css, section 10, so they load render-blocking in the
 * head with the rest of the library.
 *
 * Super is a Next.js app: pages change without a reload. Clicks are handled
 * by one delegated listener, and a light MutationObserver keeps newly
 * rendered images keyboard-reachable, so client-side navigation just works.
 */
(function () {
  "use strict";
  if (window.__bhdLightbox) return; // loaded twice — keep the first
  window.__bhdLightbox = true;

  /* Content images only: Notion image blocks. Linked images keep their link. */
  var IMAGE_SELECTOR = ".notion-image img";
  /* Images inside a components.js component (an open shadow root on a
     [data-bhd] host) that opt in. The ::links thumbnails do, and carry their
     row's text as the caption in data-bhd-caption. */
  var COMPONENT_HOST = "[data-bhd]";
  var COMPONENT_IMAGE_SELECTOR = "img[data-bhd-lightbox]";
  /* Cloudflare Images flexible variant used by Super: w=1920,quality=90,… */
  var HIRES_WIDTH = 3200;
  var SWIPE_PX = 50;

  var reduceMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var root, stage, img, caption, counter, announcer, btnPrev, btnNext, btnClose, btnZoom;
  var inerted = []; // page siblings made inert while the viewer is open
  var items = [];
  var index = 0;
  var opener = null;
  var isOpen = false;
  var loadToken = 0;

  /* ---------- helpers ---------- */

  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    return n;
  }

  /* The component host an image renders inside, or null for a page image. */
  function componentHost(node) {
    var r = node.getRootNode && node.getRootNode();
    var host = r && r !== document && r.host;
    return host && host.matches(COMPONENT_HOST) ? host : null;
  }

  function isEligible(node) {
    return (
      !!node &&
      node.tagName === "IMG" &&
      (node.matches(IMAGE_SELECTOR) ||
        (node.matches(COMPONENT_IMAGE_SELECTOR) && !!componentHost(node))) &&
      !node.closest("a") &&
      !(root && root.contains(node))
    );
  }

  /* Page images plus component images, in reading order. A component image
     sorts by its host's place on the page. */
  function eligibleImages() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll(IMAGE_SELECTOR));
    Array.prototype.forEach.call(document.querySelectorAll(COMPONENT_HOST), function (host) {
      if (!host.shadowRoot) return;
      nodes = nodes.concat(
        Array.prototype.slice.call(host.shadowRoot.querySelectorAll(COMPONENT_IMAGE_SELECTOR))
      );
    });
    nodes = nodes.filter(isEligible);
    var anchor = function (n) { return componentHost(n) || n; };
    return nodes.sort(function (a, b) {
      var x = anchor(a), y = anchor(b);
      if (x === y) return 0;
      return x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
  }

  /* Clicks and focus inside a shadow root are retargeted to its host;
     the real target is the first node on the composed path. */
  function realTarget(e) {
    return (e.composedPath && e.composedPath()[0]) || e.target;
  }

  function displaySrc(node) {
    return node.currentSrc || node.src;
  }

  function hiresSrc(node) {
    var src = displaySrc(node);
    if (/images\.spr\.so\/cdn-cgi\/imagedelivery\//.test(src) && /\bw=\d+/.test(src)) {
      return src.replace(/\bw=\d+/, "w=" + HIRES_WIDTH);
    }
    return src;
  }

  function captionFor(node) {
    var given = node.getAttribute("data-bhd-caption");
    if (given) return given.trim();
    var block = node.closest(".notion-image");
    var fig = block && block.querySelector("figcaption, .notion-caption");
    var text = fig ? fig.textContent.trim() : "";
    return text || (node.alt || "").trim();
  }

  function enhance(node) {
    if (!isEligible(node) || node.hasAttribute("data-bhd-lb")) return;
    node.setAttribute("data-bhd-lb", "");
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    var label = (node.alt || "").trim();
    node.setAttribute("aria-label", label ? "Enlarge image: " + label : "Enlarge image");
  }

  function enhanceAll() {
    eligibleImages().forEach(enhance);
  }

  /* ---------- build the dialog once ---------- */

  function build() {
    root = el("div", "bhd-lb", {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Image viewer",
      hidden: "",
    });
    if (reduceMotion) root.classList.add("bhd-lb--still");

    stage = el("div", "bhd-lb__stage");
    img = el("img", "bhd-lb__img", { alt: "", draggable: "false" });
    stage.appendChild(img);

    var bar = el("div", "bhd-lb__bar");
    // The visible "3 / 7" is for sighted users; the announcer below says
    // "Image 3 of 7: <caption>" for screen readers instead.
    counter = el("p", "bhd-lb__count", { "aria-hidden": "true" });
    announcer = el("p", "bhd-lb__sr", { "aria-live": "polite", "aria-atomic": "true" });
    announcer.style.cssText = "position:absolute;width:1px;height:1px;padding:0;margin:-1px;" +
      "overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0";
    caption = el("p", "bhd-lb__caption");
    bar.appendChild(counter);
    bar.appendChild(caption);
    bar.appendChild(announcer);

    btnClose = button("bhd-lb__btn bhd-lb__close", "Close image viewer (Esc)", "×");
    btnPrev = button("bhd-lb__btn bhd-lb__prev", "Previous image (←)", "‹");
    btnNext = button("bhd-lb__btn bhd-lb__next", "Next image (→)", "›");
    btnZoom = button("bhd-lb__btn bhd-lb__zoom", "Zoom to full size (Z)", "+");

    root.appendChild(stage);
    root.appendChild(bar);
    root.appendChild(btnPrev);
    root.appendChild(btnNext);
    root.appendChild(btnZoom);
    root.appendChild(btnClose);
    document.body.appendChild(root);

    btnClose.addEventListener("click", close);
    btnPrev.addEventListener("click", function () { go(-1); });
    btnNext.addEventListener("click", function () { go(1); });
    btnZoom.addEventListener("click", function () { toggleZoom(); });
    root.addEventListener("keydown", onKey);
    stage.addEventListener("click", onStageClick);
    img.addEventListener("load", syncZoomAvailability);
    wireTouch();
    wireDragPan();
  }

  function button(cls, label, glyph) {
    var b = el("button", cls, { type: "button", "aria-label": label, title: label });
    b.innerHTML = '<span aria-hidden="true">' + glyph + "</span>";
    return b;
  }

  /* ---------- open / close / navigate ---------- */

  function open(node) {
    items = eligibleImages();
    index = Math.max(0, items.indexOf(node));
    opener = node;
    if (!root || !document.body.contains(root)) build();

    root.hidden = false;
    document.documentElement.classList.add("bhd-lb-open");
    // Everything behind the dialog is inert: no focus, clicks or virtual-
    // cursor reading (aria-modal alone isn't honoured by every reader).
    inerted = [];
    Array.prototype.forEach.call(document.body.children, function (c) {
      if (c !== root && !c.inert && c.tagName !== "SCRIPT") {
        c.inert = true;
        inerted.push(c);
      }
    });
    isOpen = true;
    show(index);
    // next frame so the fade-in transition runs
    requestAnimationFrame(function () { root.classList.add("is-visible"); });
    btnClose.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    setZoom(false);
    root.classList.remove("is-visible");
    document.documentElement.classList.remove("bhd-lb-open");
    var done = function () {
      if (!isOpen) {
        root.hidden = true;
        img.removeAttribute("src");
      }
    };
    if (reduceMotion) done(); else setTimeout(done, 200);
    inerted.forEach(function (c) { c.inert = false; });
    inerted = [];
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }

  function go(step) {
    if (items.length < 2) return;
    show((index + step + items.length) % items.length);
  }

  function show(i) {
    index = i;
    var node = items[i];
    var token = ++loadToken;
    setZoom(false);

    // Instant: the file the page already has. Then upgrade.
    img.src = displaySrc(node);
    img.alt = (node.alt || "").trim();
    var hi = hiresSrc(node);
    if (hi !== img.src) {
      var pre = new Image();
      pre.onload = function () {
        if (token === loadToken && isOpen) img.src = hi;
      };
      pre.src = hi;
    }

    var text = captionFor(node);
    caption.textContent = text;
    caption.hidden = !text;
    var multi = items.length > 1;
    counter.textContent = multi ? i + 1 + " / " + items.length : "";
    counter.hidden = !multi;
    btnPrev.hidden = btnNext.hidden = !multi;

    // Cleared then set on the next frame so a repeat still announces.
    var said = (multi ? "Image " + (i + 1) + " of " + items.length : "Image") +
      (text || img.alt ? ": " + (text || img.alt) : "");
    announcer.textContent = "";
    requestAnimationFrame(function () { if (token === loadToken) announcer.textContent = said; });

    preload(i + 1);
    preload(i - 1);
  }

  function preload(i) {
    if (items.length < 2) return;
    var node = items[(i + items.length) % items.length];
    new Image().src = hiresSrc(node);
  }

  /* ---------- zoom ---------- */

  function canZoom() {
    // only when the image has more pixels than the fitted view shows
    return (
      img.naturalWidth > img.clientWidth + 8 ||
      img.naturalHeight > img.clientHeight + 8
    );
  }

  function syncZoomAvailability() {
    if (root.classList.contains("is-zoomed")) return;
    var ok = canZoom();
    btnZoom.hidden = !ok;
    stage.classList.toggle("can-zoom", ok);
  }

  function setZoom(on, focusX, focusY) {
    if (!root) return;
    var was = root.classList.contains("is-zoomed");
    if (on === was) return;
    if (on) {
      var rect = img.getBoundingClientRect();
      var fx = focusX == null ? 0.5 : (focusX - rect.left) / rect.width;
      var fy = focusY == null ? 0.5 : (focusY - rect.top) / rect.height;
      root.classList.add("is-zoomed");
      btnZoom.setAttribute("aria-label", "Fit to screen (Z)");
      btnZoom.title = "Fit to screen (Z)";
      btnZoom.firstChild.textContent = "−";
      // keep the clicked point under the cursor
      stage.scrollLeft = fx * img.offsetWidth - stage.clientWidth / 2;
      stage.scrollTop = fy * img.offsetHeight - stage.clientHeight / 2;
    } else {
      root.classList.remove("is-zoomed");
      btnZoom.setAttribute("aria-label", "Zoom to full size (Z)");
      btnZoom.title = "Zoom to full size (Z)";
      btnZoom.firstChild.textContent = "+";
      stage.scrollLeft = stage.scrollTop = 0;
    }
  }

  function toggleZoom(x, y) {
    var zoomed = root.classList.contains("is-zoomed");
    if (!zoomed && !canZoom()) return;
    setZoom(!zoomed, x, y);
  }

  var dragMoved = false;

  function onStageClick(e) {
    if (dragMoved) { dragMoved = false; return; }
    if (e.target === img) toggleZoom(e.clientX, e.clientY);
    else if (!root.classList.contains("is-zoomed")) close(); // backdrop click
  }

  function wireDragPan() {
    var startX, startY, sl, st, down = false;
    stage.addEventListener("mousedown", function (e) {
      if (!root.classList.contains("is-zoomed") || e.button !== 0) return;
      down = true; dragMoved = false;
      startX = e.clientX; startY = e.clientY;
      sl = stage.scrollLeft; st = stage.scrollTop;
      e.preventDefault();
    });
    window.addEventListener("mousemove", function (e) {
      if (!down) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
      stage.scrollLeft = sl - dx;
      stage.scrollTop = st - dy;
    });
    window.addEventListener("mouseup", function () { down = false; });
  }

  /* ---------- touch ---------- */

  function wireTouch() {
    var x0 = null, y0 = null;
    stage.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1 || root.classList.contains("is-zoomed")) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0;
      var dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
        dragMoved = true; // swallow the click that follows
        go(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  /* ---------- keyboard ---------- */

  function onKey(e) {
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        if (root.classList.contains("is-zoomed")) setZoom(false); else close();
        break;
      case "ArrowRight":
        if (!root.classList.contains("is-zoomed")) { e.preventDefault(); go(1); }
        break;
      case "ArrowLeft":
        if (!root.classList.contains("is-zoomed")) { e.preventDefault(); go(-1); }
        break;
      case "z":
      case "Z":
        e.preventDefault(); toggleZoom();
        break;
      case "Tab":
        trapFocus(e);
        break;
    }
  }

  function trapFocus(e) {
    var focusables = Array.prototype.filter.call(
      root.querySelectorAll("button"),
      function (b) { return !b.hidden; }
    );
    if (!focusables.length) return;
    var first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- page wiring ---------- */

  // Capture phase on window runs before any listener on the image itself,
  // so if Super's stock lightbox is still installed it never sees the click.
  window.addEventListener("click", function (e) {
    var node = realTarget(e);
    if (!isEligible(node) || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    open(node);
  }, true);

  document.addEventListener("keydown", function (e) {
    if (isOpen || (e.key !== "Enter" && e.key !== " ")) return;
    var node = realTarget(e);
    if (isEligible(node)) { e.preventDefault(); open(node); }
  });

  // Close if the page changes underneath (client-side navigation).
  ["pushState", "replaceState"].forEach(function (method) {
    var original = history[method];
    history[method] = function () {
      var result = original.apply(this, arguments);
      if (isOpen && method === "pushState") close();
      return result;
    };
  });
  window.addEventListener("popstate", close);

  function start() {
    enhanceAll();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; enhanceAll(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * Collection-table rows are not links (2026-10-15).
 *
 * Not part of the lightbox: it rides in this file because the site already
 * loads it, so no extra line in Super's head code. Super links each table
 * row's name to the item's own page; Katy retired the Labs experiment
 * detail pages, so the name must not navigate by mouse OR keyboard.
 * site.css (section 8) stops the mouse; CSS can't stop Tab + Enter, so:
 *   - the link leaves the tab order (tabindex -1) and reads as disabled,
 *   - clicks and Enter on it are cancelled in the capture phase, before
 *     Super's (React's) own link handler can route to the page.
 * Applies to every collection table, matching the CSS rule.
 */
(function () {
  "use strict";
  if (window.__bhdNoRowLinks) return;
  window.__bhdNoRowLinks = true;

  var SELECTOR = ".notion-collection-table td.title a";

  function disableAll() {
    var links = document.querySelectorAll(SELECTOR);
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute("tabindex") === "-1") continue;
      links[i].setAttribute("tabindex", "-1");
      links[i].setAttribute("aria-disabled", "true");
    }
  }

  function block(event) {
    if (event.type === "keydown" && event.key !== "Enter") return;
    var target = event.target;
    if (!(target instanceof Element) || !target.closest(SELECTOR)) return;
    event.preventDefault();
    event.stopPropagation();
  }
  document.addEventListener("click", block, true);
  document.addEventListener("auxclick", block, true);
  document.addEventListener("keydown", block, true);

  function start() {
    disableAll();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; disableAll(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * Accessibility patches for Super's renderer (review 2026-11-10).
 *
 * Also not part of the lightbox; same reason as the block above (the site
 * already loads this file). Each patch fixes markup Super renders and the
 * custom code can't change at the source. Report the first two to Super.
 *
 *   1. Phone menu button: Super renders a bare <div> with tabindex -1, no
 *      role and no name, so keyboard and screen-reader users could never
 *      open the nav below 680px. It becomes a named, focusable button with
 *      aria-expanded kept in sync, and Enter/Space open it.
 *   2. List rows (home "Speaking + teaching"): each row's link is an EMPTY
 *      overlay <a>, read as "link" with no name. It gets the row's title.
 *   3. Gallery card covers repeat the card title as alt text, so every
 *      card was announced three times. The cover is decorative next to
 *      its visible title, so its alt is cleared.
 *
 * Idempotent and cheap: it re-runs on DOM changes (client-side navigation
 * replaces the whole page tree) and skips anything already patched.
 */
(function () {
  "use strict";
  if (window.__bhdA11yPatches) return;
  window.__bhdA11yPatches = true;

  var MENU = ".super-navbar__menu-open";

  // Super mounts the wrapper on open and unmounts it on close (verified
  // 2026-11-10: absent on load, present while open, absent after Esc or
  // close). During the close transition it is briefly still mounted with
  // react-transition-group's exit-* classes, so those count as closed too;
  // that also keeps this right if Super ever keeps it mounted when closed.
  function menuIsOpen() {
    var wrapper = document.querySelector(".super-navbar__menu-wrapper");
    return !!wrapper && !/(^|\s)exit(-active|-done)?(\s|$)/.test(wrapper.className);
  }

  function patch() {
    var btn = document.querySelector(MENU);
    if (btn) {
      if (!btn.hasAttribute("data-bhd-a11y")) {
        btn.setAttribute("data-bhd-a11y", "");
        btn.setAttribute("role", "button");
        btn.setAttribute("tabindex", "0");
        btn.setAttribute("aria-label", "Menu");
      }
      var expanded = menuIsOpen() ? "true" : "false";
      if (btn.getAttribute("aria-expanded") !== expanded) {
        btn.setAttribute("aria-expanded", expanded);
      }
    }

    var rows = document.querySelectorAll(".notion-collection-list__item-anchor:not([aria-label])");
    for (var i = 0; i < rows.length; i++) {
      var item = rows[i].closest(".notion-collection-list__item");
      var title = item && item.querySelector(".notion-property__title");
      var text = title && title.textContent.trim();
      if (text) rows[i].setAttribute("aria-label", text);
    }

    var covers = document.querySelectorAll("img.notion-collection-card__cover:not([data-bhd-alt])");
    for (var j = 0; j < covers.length; j++) {
      covers[j].setAttribute("data-bhd-alt", "");
      covers[j].setAttribute("alt", "");
    }
  }

  // Enter/Space activate the menu "button" the way a real <button> would.
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    var target = event.target;
    if (!(target instanceof Element) || !target.matches(MENU)) return;
    event.preventDefault();
    target.click();
  }, true);

  function start() {
    patch();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * One booking link (2026-11-10).
 *
 * Not part of the lightbox; same reason as the blocks above. The site had
 * two Google Calendar booking pages: the navbar CTA (set in Super) used
 * 3eHc…, while five Notion BUTTON blocks (Home hero and footer, All
 * projects footer, Consulting hero and footer) used jc9q…. Katy chose the
 * navbar's. Notion's API cannot edit button blocks, so the published links
 * are rewritten here instead, and every one reads "Book a 30m call" to
 * match the navbar.
 *
 * The clean fix is still in Notion: edit each button's link to
 * BOOKING_URL. Once that is done this block matches nothing and can go.
 */
(function () {
  "use strict";
  if (window.__bhdBookingLink) return;
  window.__bhdBookingLink = true;

  var OLD = "https://calendar.app.google/jc9qDdyEVvNbTutd6";
  var BOOKING_URL = "https://calendar.app.google/3eHcrEXPG1VmqGrQ6";
  var LABEL = "Book a 30m call";

  // Replace the text of the deepest non-empty text node, so the button's
  // own wrappers (and their styles) stay intact.
  function setLabel(link) {
    var walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
    var last = null;
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue.trim()) last = walker.currentNode;
    }
    if (last && last.nodeValue.trim() !== LABEL) last.nodeValue = LABEL;
  }

  function patch() {
    var links = document.querySelectorAll('a[href^="' + OLD + '"]');
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute("href", BOOKING_URL);
      setLabel(links[i]);
    }
  }

  function start() {
    patch();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * Footer email is a link (2026-11-11).
 *
 * Not part of the lightbox; same reason as the blocks above. The address
 * lives in Super's footer "footnote" setting, which renders plain text.
 * Wrap an email address found there in a mailto: link so it can be tapped.
 * Change the address in Super (Navigation > Footer), not here.
 */
(function () {
  "use strict";
  if (window.__bhdFooterEmail) return;
  window.__bhdFooterEmail = true;

  var EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

  function patch() {
    var note = document.querySelector(".super-footer__footnote");
    if (!note || note.querySelector("a")) return;
    var match = note.textContent.match(EMAIL);
    if (!match) return;
    var link = document.createElement("a");
    link.href = "mailto:" + match[0];
    link.textContent = match[0];
    var before = note.textContent.slice(0, match.index);
    var after = note.textContent.slice(match.index + match[0].length);
    note.textContent = "";
    if (before) note.appendChild(document.createTextNode(before));
    note.appendChild(link);
    if (after) note.appendChild(document.createTextNode(after));
  }

  function start() {
    patch();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * Home on phones: Lagniappe folds away (2026-12-02).
 *
 * Not part of the lightbox; same reason as the blocks above. Home ran
 * 15.5 phone screens, and the 13 Lagniappe extras alone took about 3.
 * A "Show extras" button after the heading toggles them. The button and
 * the folding only apply at 600px and below (site.css §12); on wider
 * screens the button is hidden and the extras always show.
 */
(function () {
  "use strict";
  if (window.__bhdLagniappe) return;
  window.__bhdLagniappe = true;

  var PANEL_ID = "bhd-lagniappe";

  function label(btn, panel) {
    var open = !panel.classList.contains("bhd-folded");
    var n = panel.querySelectorAll(".notion-collection-card").length;
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = (open ? "Hide extras" : "Show extras") + (n ? " (" + n + ")" : "");
  }

  function patch() {
    var root = document.querySelector("#page-index .notion-root");
    if (!root || root.querySelector(".bhd-extras-toggle")) return;
    var heading = null;
    for (var i = 0; i < root.children.length; i++) {
      var el = root.children[i];
      if (el.classList.contains("notion-heading") && el.textContent.trim() === "Lagniappe") { heading = el; break; }
    }
    var panel = heading && heading.nextElementSibling;
    if (!panel || !panel.classList.contains("notion-column-list")) return;
    panel.id = PANEL_ID;
    panel.classList.add("bhd-folded");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bhd-extras-toggle";
    btn.setAttribute("aria-controls", PANEL_ID);
    btn.addEventListener("click", function () {
      panel.classList.toggle("bhd-folded");
      label(btn, panel);
    });
    heading.insertAdjacentElement("afterend", btn);
    label(btn, panel);
  }

  function start() {
    patch();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * Heading outline (2026-12-02).
 *
 * Not part of the lightbox; same reason as the blocks above. Notion's only
 * large-text style is a heading, so the site uses headings for looks:
 *   1. Stat numbers (Consulting's "20+ / 2 / 1 / ∞") are H1s, giving the
 *      page five H1s. A short numeric H1 inside a column loses its heading
 *      role (role="none"); it still reads in order with its label.
 *   2. Home's section heads are H4s directly under the H1. On a page with
 *      no H2 or H3, H4s are announced as level 2 (aria-level).
 * Nothing changes visually.
 */
(function () {
  "use strict";
  if (window.__bhdHeadings) return;
  window.__bhdHeadings = true;

  var STAT = /^[\d∞][\d∞.,+%×xkKmMbB$]*\+?$/;

  function patch() {
    var root = document.querySelector("main .notion-root");
    if (!root) return;
    root.querySelectorAll(".notion-column h1:not([data-bhd-stat])").forEach(function (h) {
      if (STAT.test(h.textContent.trim())) {
        h.setAttribute("role", "none");
        h.setAttribute("data-bhd-stat", "");
      }
    });
    if (!root.querySelector("h2, h3")) {
      root.querySelectorAll("h4:not([aria-level])").forEach(function (h) {
        h.setAttribute("role", "heading");
        h.setAttribute("aria-level", "2");
      });
    }
  }

  function start() {
    patch();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * New-tab links say so (2026-12-02).
 *
 * Not part of the lightbox; same reason as the blocks above. The booking
 * links, footer social icons and press/patent links open a new tab with no
 * warning. Each target="_blank" link is described by a hidden
 * "Opens in a new tab" note (aria-describedby), so its name and visible
 * text are untouched. That matters: components.js builds ::links rows from
 * the original link's textContent, and the booking patch rewrites link
 * text, so adding words to the link itself leaked into visible titles.
 * Links inside components' open shadow roots ([data-bhd] hosts) get a note
 * in their own root (IDs don't cross shadow boundaries), and each root is
 * observed for later changes.
 */
(function () {
  "use strict";
  if (window.__bhdNewTab) return;
  window.__bhdNewTab = true;

  var NOTE_ID = "bhd-newtab-note";
  var watched = typeof WeakSet === "function" ? new WeakSet() : null;
  var schedule = function () {};

  function roots() {
    var list = [document];
    document.querySelectorAll("[data-bhd]").forEach(function (host) {
      var r = host.shadowRoot;
      if (!r) return;
      list.push(r);
      if (watched && !watched.has(r)) {
        watched.add(r);
        new MutationObserver(function () { schedule(); }).observe(r, { childList: true, subtree: true });
      }
    });
    return list;
  }

  function ensureNote(root) {
    if (root.getElementById(NOTE_ID)) return;
    var n = document.createElement("span");
    n.id = NOTE_ID;
    n.hidden = true;
    n.textContent = "Opens in a new tab";
    (root === document ? document.body : root).appendChild(n);
  }

  function patchIn(root) {
    var links = root.querySelectorAll('a[target="_blank"]');
    if (!links.length) return;
    ensureNote(root);
    links.forEach(function (a) {
      var ids = (a.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      if (ids.indexOf(NOTE_ID) === -1) {
        ids.push(NOTE_ID);
        a.setAttribute("aria-describedby", ids.join(" "));
      }
    });
  }

  function patch() {
    roots().forEach(patchIn);
  }

  function start() {
    var pending = false;
    schedule = function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    };
    patch();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * Skip link (2026-12-02).
 *
 * Not part of the lightbox; same reason as the blocks above. Keyboard
 * users had to tab through the whole navbar on every page. A "Skip to
 * content" link is the first thing in the page; it stays off-screen until
 * focused (site.css §12) and moves focus to <main>.
 */
(function () {
  "use strict";
  if (window.__bhdSkip) return;
  window.__bhdSkip = true;

  function patch() {
    if (document.querySelector(".bhd-skip")) return;
    var main = document.querySelector("main");
    if (!main) return;
    var a = document.createElement("a");
    a.className = "bhd-skip";
    a.href = "#" + (main.id || "");
    a.textContent = "Skip to content";
    a.addEventListener("click", function (e) {
      var target = document.querySelector("main");
      if (!target) return;
      e.preventDefault();
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      target.scrollIntoView();
    });
    document.body.insertBefore(a, document.body.firstChild);
  }

  function start() {
    patch();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    }).observe(document.body, { childList: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

/*
 * Wide tables scroll accessibly (2026-12-02).
 *
 * Not part of the lightbox; same reason as the blocks above. On phones a
 * Notion table (Labs: 732px in a 354px screen) scrolls sideways with no
 * name and no hint. Each overflowing table wrapper becomes a named,
 * focusable region (arrow keys scroll it), and gets .bhd-more-right while
 * content remains off to the right; site.css fades that edge.
 */
(function () {
  "use strict";
  if (window.__bhdTableScroll) return;
  window.__bhdTableScroll = true;

  function title(wrap) {
    var col = wrap.closest(".notion-collection");
    var t = col && col.querySelector(".notion-collection__header-title, .notion-collection-header__title");
    if (t && t.textContent.trim()) return t.textContent.trim();
    // No visible title: name it by its columns ("Table: Name, Tagline, …").
    var cols = [];
    wrap.querySelectorAll(".notion-collection-table__head *, thead th").forEach(function (el) {
      if (el.children.length) return;
      var s = el.textContent.trim();
      if (s && cols.indexOf(s) === -1) cols.push(s);
    });
    return cols.length ? "Table: " + cols.slice(0, 5).join(", ") : "Table";
  }

  function update(wrap) {
    var more = wrap.scrollWidth - wrap.clientWidth - wrap.scrollLeft > 2;
    wrap.classList.toggle("bhd-more-right", more);
  }

  function patch() {
    document.querySelectorAll(".notion-collection-table__wrapper").forEach(function (wrap) {
      var overflows = wrap.scrollWidth > wrap.clientWidth + 2;
      if (overflows && !wrap.hasAttribute("data-bhd-scroll")) {
        wrap.setAttribute("data-bhd-scroll", "");
        wrap.setAttribute("role", "region");
        wrap.setAttribute("tabindex", "0");
        wrap.setAttribute("aria-label", title(wrap) + " (scrolls sideways)");
        wrap.addEventListener("scroll", function () { update(wrap); }, { passive: true });
      }
      if (wrap.hasAttribute("data-bhd-scroll")) update(wrap);
    });
  }

  function start() {
    patch();
    window.addEventListener("resize", patch, { passive: true });
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; patch(); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
