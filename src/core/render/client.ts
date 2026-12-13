/**
 * Client side behaviour for the standalone report: theme, workspace switching,
 * search and action filters.
 *
 * Deliberately dependency free and ES5-compatible so the report opens from
 * `file://` in whatever browser the reviewer happens to have.
 */
export const CLIENT_SCRIPT = String.raw`
(function () {
  "use strict";

  var STORAGE_KEY = "tf-diff-viz:theme";
  var root = document.documentElement;

  /* ---------- theme ---------- */

  function preferredTheme() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (e) { /* private browsing */ }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.textContent = theme === "dark" ? "☀ Light" : "☾ Dark";
      btn.setAttribute("aria-label", "Switch to " + (theme === "dark" ? "light" : "dark") + " theme");
    }
  }

  applyTheme(preferredTheme());

  /* ---------- colour theme ---------- */

  var SKIN_KEY = "tf-diff-viz:skin";
  var skinSelect = document.getElementById("skin-select");

  function knownSkin(name) {
    if (!skinSelect) return false;
    for (var i = 0; i < skinSelect.options.length; i++) {
      if (skinSelect.options[i].value === name) return true;
    }
    return false;
  }

  function applySkin(name) {
    if (!knownSkin(name)) return;
    root.setAttribute("data-skin", name);
    skinSelect.value = name;
  }

  // The report opens with the theme its author picked; a reader who has
  // chosen another one before keeps their choice.
  try {
    var savedSkin = localStorage.getItem(SKIN_KEY);
    if (savedSkin) applySkin(savedSkin);
  } catch (e) { /* private browsing */ }

  if (skinSelect) {
    skinSelect.addEventListener("change", function () {
      applySkin(skinSelect.value);
      try { localStorage.setItem(SKIN_KEY, skinSelect.value); } catch (e) { /* ignore */ }
      syncTopbarHeight();
    });
  }

  /* ---------- sticky offsets ---------- */

  // Every sticky element sits below the top bar, whose height changes when its
  // contents wrap on a narrow screen. Measure it instead of guessing.
  function syncTopbarHeight() {
    var bar = document.querySelector(".topbar");
    if (!bar) return;
    var height = Math.round(bar.getBoundingClientRect().height);
    if (height > 0) root.style.setProperty("--topbar-h", height + "px");
  }

  syncTopbarHeight();
  window.addEventListener("resize", syncTopbarHeight);
  window.addEventListener("orientationchange", syncTopbarHeight);
  if (typeof ResizeObserver === "function") {
    var observed = document.querySelector(".topbar");
    if (observed) new ResizeObserver(syncTopbarHeight).observe(observed);
  }

  var themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- filtering within one workspace ---------- */

  var AUTO_OPEN_LIMIT = 12;

  function applyFilters(section) {
    var input = section.querySelector(".search");
    var query = input ? input.value.trim().toLowerCase() : "";
    var filter = section.getAttribute("data-filter") || "all";
    var resources = section.querySelectorAll(".res");
    var visible = 0;
    var i;

    for (i = 0; i < resources.length; i++) {
      var res = resources[i];
      var haystack = res.getAttribute("data-search") || "";
      var matchesAction = filter === "all" || res.getAttribute("data-action") === filter;
      var matchesQuery = query === "" || haystack.indexOf(query) !== -1;
      var show = matchesAction && matchesQuery;
      res.hidden = !show;
      if (show) visible++;
    }

    var groups = section.querySelectorAll(".module");
    for (i = 0; i < groups.length; i++) {
      groups[i].hidden = groups[i].querySelectorAll(".res:not([hidden])").length === 0;
    }

    // Searching is usually a hunt for a specific attribute, so open the hits -
    // but only when the result set is small enough to stay readable.
    if (query !== "" && visible > 0 && visible <= AUTO_OPEN_LIMIT) {
      for (i = 0; i < resources.length; i++) {
        if (!resources[i].hidden) resources[i].open = true;
      }
    }

    var empty = section.querySelector(".no-results");
    if (empty) empty.style.display = visible === 0 ? "block" : "none";
  }

  function wireSection(section) {
    var input = section.querySelector(".search");
    if (input) {
      input.addEventListener("input", function () { applyFilters(section); });
      input.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { input.value = ""; applyFilters(section); }
      });
    }

    var pills = section.querySelectorAll(".pill");
    for (var i = 0; i < pills.length; i++) {
      pills[i].addEventListener("click", function (event) {
        var pill = event.currentTarget;
        var value = pill.getAttribute("data-filter");
        var current = section.getAttribute("data-filter") || "all";
        var next = current === value ? "all" : value;
        section.setAttribute("data-filter", next);
        var all = section.querySelectorAll(".pill");
        for (var j = 0; j < all.length; j++) {
          all[j].setAttribute("aria-pressed", all[j].getAttribute("data-filter") === next ? "true" : "false");
        }
        applyFilters(section);
      });
    }

    var tabs = section.querySelectorAll(".tab");
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].addEventListener("click", function (event) {
        var wanted = event.currentTarget.getAttribute("data-tab");
        var buttons = section.querySelectorAll(".tab");
        for (var b = 0; b < buttons.length; b++) {
          buttons[b].setAttribute(
            "aria-selected",
            buttons[b].getAttribute("data-tab") === wanted ? "true" : "false",
          );
        }
        var panels = section.querySelectorAll(".tabpanel");
        for (var q = 0; q < panels.length; q++) {
          panels[q].hidden = panels[q].getAttribute("data-panel") !== wanted;
        }
      });
    }

    var expand = section.querySelector(".js-expand");
    if (expand) {
      expand.addEventListener("click", function () {
        var open = expand.getAttribute("data-state") !== "open";
        var items = section.querySelectorAll(".res:not([hidden])");
        for (var i = 0; i < items.length; i++) items[i].open = open;
        expand.setAttribute("data-state", open ? "open" : "closed");
        expand.textContent = open ? "Collapse all" : "Expand all";
      });
    }
  }

  var sections = document.querySelectorAll(".ws");
  for (var s = 0; s < sections.length; s++) wireSection(sections[s]);

  /* ---------- workspace navigation ---------- */

  function selectWorkspace(slug, updateHash) {
    // Resolve first: a stale or unknown hash must not hide every section and
    // leave the reader staring at a blank page.
    var target = null;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getAttribute("data-ws") === slug) {
        target = sections[i];
        break;
      }
    }
    if (!target) return false;

    for (var k = 0; k < sections.length; k++) {
      sections[k].hidden = sections[k] !== target;
    }

    var links = document.querySelectorAll(".ws-link");
    for (var j = 0; j < links.length; j++) {
      var active = links[j].getAttribute("data-ws") === slug;
      links[j].classList.toggle("active", active);
      links[j].setAttribute("aria-current", active ? "true" : "false");
    }

    var picker = document.getElementById("ws-picker");
    if (picker && picker.value !== slug) picker.value = slug;
    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#" + slug);
    }
    return true;
  }

  var navLinks = document.querySelectorAll(".ws-link");
  for (var n = 0; n < navLinks.length; n++) {
    navLinks[n].addEventListener("click", function (event) {
      selectWorkspace(event.currentTarget.getAttribute("data-ws"), true);
      window.scrollTo(0, 0);
    });
  }

  var picker = document.getElementById("ws-picker");
  if (picker) {
    picker.addEventListener("change", function () {
      selectWorkspace(picker.value, true);
      window.scrollTo(0, 0);
    });
  }

  /* ---------- deep links ---------- */

  function openFromHash() {
    var hash = decodeURIComponent((window.location.hash || "").replace(/^#/, ""));
    if (!hash) return;

    if (selectWorkspace(hash, false)) return;

    // A resource anchor also tells us which workspace to reveal.
    var target = document.getElementById(hash);
    if (!target) return;
    var owner = target.closest ? target.closest(".ws") : null;
    if (owner) selectWorkspace(owner.getAttribute("data-ws"), false);
    if (target.tagName === "DETAILS") target.open = true;
    if (target.scrollIntoView) target.scrollIntoView({ block: "center" });
  }

  if (sections.length > 0) {
    selectWorkspace(sections[0].getAttribute("data-ws"), false);
    openFromHash();
  }
  window.addEventListener("hashchange", openFromHash);

  /* ---------- copy a link to a single resource ---------- */

  document.addEventListener("click", function (event) {
    var button = event.target.closest && event.target.closest(".js-anchor");
    if (!button) return;
    event.preventDefault();
    var url = window.location.href.split("#")[0] + "#" + button.getAttribute("data-anchor");
    var restore = button.textContent;
    function done(text) {
      button.textContent = text;
      setTimeout(function () { button.textContent = restore; }, 1200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { done("copied"); }, function () { done("press ⌘C"); });
    } else {
      done("press ⌘C");
    }
  });
})();
`;
