/* roadMAP · Rosewood OS HIG posh pass helpers (hig-posh-pass, Dec 27 2026)
   Custom Rosewood dialogs (replace alert/confirm/prompt), data-tip tooltips, host toast bridge,
   keyboard shortcuts, and a quiet right-click menu. Loaded after app.js. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const ROM_ID = "bb.grm";
  const ROM_NAME = "roadMAP";

  /* ---------- host detection + toast bridge ---------- */
  function rwHosted() {
    const h = document.documentElement;
    if (h.getAttribute("data-rosewood-hosted") === "true" || h.getAttribute("data-rw-framed") === "true") return true;
    try { return window.self !== window.top; } catch (_) { return true; }
  }
  function kindFor(msg) {
    const m = String(msg || "").toLowerCase();
    if (/fail|error|required|couldn|invalid/.test(m)) return "warn";
    if (/saved|created|removed|deleted|filled|aligned|changed|recomputed|updated|rebrand|copied/.test(m)) return "success";
    return "info";
  }
  window.rwHostToast = function (message, kind) {
    if (!message || !rwHosted()) return;
    try {
      window.parent.postMessage({ type: "rosewood:toast", message: String(message), text: String(message), kind: kind || kindFor(message), rom: ROM_ID, source: ROM_NAME }, "*");
    } catch (_) { /* host bridge optional */ }
  };
  const toastEl = $("toast");
  if (toastEl) {
    let last = "";
    new MutationObserver(() => {
      if (toastEl.hidden) { last = ""; return; }
      const msg = toastEl.textContent || "";
      if (msg && msg !== last) { last = msg; window.rwHostToast(msg); }
    }).observe(toastEl, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  }

  /* ---------- title -> data-tip (zero browser-default tooltips) ---------- */
  function rwRetip(root) {
    const scope = root && root.querySelectorAll ? root : document;
    const nodes = [];
    if (scope.nodeType === 1 && scope.hasAttribute("title")) nodes.push(scope);
    scope.querySelectorAll("[title]").forEach((n) => nodes.push(n));
    nodes.forEach((n) => {
      if (n.tagName && n.tagName.toLowerCase() === "title") return;
      const t = n.getAttribute("title");
      n.removeAttribute("title");
      if (t && t.trim()) {
        n.setAttribute("data-tip", t.trim());
        if (!n.getAttribute("aria-label") && !n.textContent.trim()) n.setAttribute("aria-label", t.trim());
      }
    });
    if (document.title && /Great Road Mapper/i.test(document.title)) document.title = document.title.replace(/Great Road Mapper/i, "roadMAP");
  }
  rwRetip(document);
  new MutationObserver(() => rwRetip(document)).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["title"] });

  const tip = $("rwTip");
  let tipFor = null;
  let tipTimer = 0;
  function showTip(target) {
    const text = target.getAttribute("data-tip");
    if (!text || !tip) return;
    tip.textContent = text;
    tip.hidden = false;
    const r = target.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    let left = r.left + r.width / 2 - tr.width / 2;
    left = Math.max(6, Math.min(left, window.innerWidth - tr.width - 6));
    let top = r.bottom + 7;
    if (top + tr.height > window.innerHeight - 6) top = r.top - tr.height - 7;
    tip.style.left = Math.round(left) + "px";
    tip.style.top = Math.round(top) + "px";
    tipFor = target;
  }
  function hideTip() { clearTimeout(tipTimer); if (tip) tip.hidden = true; tipFor = null; }
  document.addEventListener("pointerover", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-tip]") : null;
    if (t && t !== tipFor) { hideTip(); tipTimer = setTimeout(() => showTip(t), 380); }
  });
  document.addEventListener("pointerout", (e) => {
    if (tipFor && !(e.relatedTarget instanceof Node && tipFor.contains(e.relatedTarget))) hideTip();
    else if (!tipFor) clearTimeout(tipTimer);
  });
  document.addEventListener("pointerdown", hideTip, true);
  document.addEventListener("focusin", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-tip]") : null;
    if (t && t.matches(":focus-visible")) { hideTip(); showTip(t); }
  });
  document.addEventListener("focusout", hideTip);
  window.addEventListener("scroll", hideTip, true);

  /* ---------- custom Rosewood ask dialog ---------- */
  const ask = $("rwAsk");
  const askForm = $("rwAskForm");
  let askDone = null;
  let askMode = "confirm";
  function finishAsk(value) {
    if (!askDone) return;
    const done = askDone;
    askDone = null;
    ask.hidden = true;
    done(value);
  }
  function cancelValue() { return askMode === "prompt" ? null : false; }
  function openAsk(opts, mode) {
    return new Promise((resolve) => {
      if (askDone) finishAsk(cancelValue());
      askMode = mode;
      askDone = resolve;
      $("rwAskTitle").textContent = opts.title || (mode === "prompt" ? "Enter a value" : "Are you sure?");
      const msg = $("rwAskMsg");
      msg.textContent = opts.message || "";
      msg.hidden = !opts.message;
      const fields = $("rwAskFields");
      fields.innerHTML = "";
      if (mode === "prompt") {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.id = "rwAskInput";
        inp.className = "rw-ask-input";
        inp.autocomplete = "off";
        inp.value = opts.value == null ? "" : String(opts.value);
        if (opts.placeholder) inp.placeholder = opts.placeholder;
        fields.appendChild(inp);
      }
      const ok = $("rwAskOk");
      ok.textContent = opts.ok || (mode === "prompt" ? "Save" : "OK");
      ok.classList.toggle("rw-danger-btn", !!opts.danger);
      ok.classList.toggle("rw-btn-primary", !opts.danger);
      $("rwAskCancel").textContent = opts.cancel || "Cancel";
      ask.hidden = false;
      const focusEl = mode === "prompt" ? $("rwAskInput") : ok;
      setTimeout(() => { focusEl.focus(); if (mode === "prompt") focusEl.select(); }, 0);
    });
  }
  window.rwConfirm = (opts) => openAsk(typeof opts === "string" ? { title: opts } : (opts || {}), "confirm");
  window.rwPrompt = (opts) => openAsk(typeof opts === "string" ? { title: opts } : (opts || {}), "prompt");
  if (askForm) {
    askForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = $("rwAskInput");
      finishAsk(inp ? inp.value : true);
    });
    $("rwAskCancel").addEventListener("click", () => finishAsk(cancelValue()));
    ask.addEventListener("mousedown", (e) => { if (e.target === ask) finishAsk(cancelValue()); });
  }

  /* ---------- keyboard shortcuts dialog ---------- */
  const keys = $("rwKeys");
  const keysBtn = $("btnKeys");
  function setKeys(open) {
    if (!keys) return;
    keys.hidden = !open;
    if (keysBtn) keysBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) setTimeout(() => $("rwKeysClose") && $("rwKeysClose").focus(), 0);
  }
  if (keysBtn) keysBtn.addEventListener("click", () => setKeys(keys.hidden));
  if ($("rwKeysClose")) $("rwKeysClose").addEventListener("click", () => setKeys(false));
  if (keys) keys.addEventListener("mousedown", (e) => { if (e.target === keys) setKeys(false); });

  function typing(e) {
    const t = e.target;
    return t instanceof Element && (t.matches("input, textarea, select") || t.isContentEditable);
  }
  function anyModalOpen() {
    return Array.from(document.querySelectorAll(".grm-modal")).some((m) => !m.hidden);
  }
  const VIEWS = ["board", "list", "gantt", "quarters", "vocab", "people", "config"];

  /* ---------- quiet right-click menu with Rosewood icons ---------- */
  const IC = {
    open: '<path d="M5 12h13"/><path d="m13 6.5 5.5 5.5-5.5 5.5"/>',
    back: '<path d="M19 12H6"/><path d="m11 6.5-5.5 5.5 5.5 5.5"/>',
    rename: '<use href="assets/rosewood-action-icons-sprite.svg#rw-ic-rename"/>',
    edit: '<use href="assets/rosewood-action-icons-sprite.svg#rw-ic-edit"/>',
    copy: '<use href="assets/rosewood-action-icons-sprite.svg#rw-ic-copy-path"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.9 12.2h9.2L17.5 7"/>',
    keys: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><path d="M7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8 14h8"/>',
  };
  const ctx = document.createElement("div");
  ctx.className = "rw-ctx-menu";
  ctx.setAttribute("role", "menu");
  ctx.hidden = true;
  document.body.appendChild(ctx);
  function closeCtx() { ctx.hidden = true; ctx.innerHTML = ""; }
  function localToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => { toastEl.hidden = true; }, 2600);
  }
  function copyText(text, what) {
    const done = () => localToast(what + " copied");
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
    else done();
  }
  const escHtml = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  function item(label, icon, fn, opts) {
    opts = opts || {};
    const b = document.createElement("button");
    b.type = "button";
    b.className = "rw-ctx-item" + (opts.danger ? " is-danger" : "");
    b.setAttribute("role", "menuitem");
    b.innerHTML = '<svg class="rw-ic" viewBox="0 0 24 24" aria-hidden="true">' + (IC[icon] || "") + "</svg><span>" + escHtml(label) + "</span>" + (opts.key ? '<span class="rw-ctx-key">' + escHtml(opts.key) + "</span>" : "");
    b.addEventListener("click", () => { closeCtx(); fn(); });
    ctx.appendChild(b);
  }
  function sep() { ctx.appendChild(document.createElement("hr")); }
  function menuFor(t) {
    if (t.closest("input, textarea, select, [contenteditable], .grm-modal")) return null;
    const items = [];
    const binRow = t.closest(".grm-bin-row");
    if (binRow) {
      const open = binRow.querySelector("[data-open]");
      const ren = binRow.querySelector("[data-rename]");
      const rm = binRow.querySelector("[data-remove]");
      if (open) items.push(["Open board", "open", () => open.click()]);
      if (ren) items.push(["Rename bin", "rename", () => ren.click()]);
      if (rm) { items.push("-"); items.push(["Remove bin…", "trash", () => rm.click(), { danger: true }]); }
      return items;
    }
    const home = document.body.classList.contains("is-home");
    if (home) {
      const nb = $("btnNewBin");
      if (nb && !nb.hidden) items.push(["New bin", "plus", () => nb.click(), { key: "N" }]);
      items.push(["Keyboard shortcuts", "keys", () => setKeys(true), { key: "?" }]);
      return items;
    }
    const inDrawer = t.closest("#drawer");
    const card = t.closest("[data-id]");
    if (card && !inDrawer && card.getAttribute("data-id")) {
      items.push(["Open title", "open", () => card.click()]);
      return items;
    }
    if (inDrawer) return null;
    items.push(["Back to production boards", "back", () => $("btnBins").click(), { key: "B" }]);
    const nt = $("btnNew");
    if (nt && !nt.hidden) items.push(["New title", "plus", () => nt.click(), { key: "N" }]);
    items.push("-");
    items.push(["Keyboard shortcuts", "keys", () => setKeys(true), { key: "?" }]);
    return items;
  }
  document.addEventListener("contextmenu", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.closest(".rw-ctx-menu")) { e.preventDefault(); return; }
    const sel = String((window.getSelection && window.getSelection().toString()) || "").trim();
    const items = menuFor(t);
    if (!items || !items.length) { closeCtx(); return; }
    e.preventDefault();
    closeCtx();
    ctx.hidden = false;
    if (sel) { item("Copy selection", "copy", () => copyText(sel, "Selection")); sep(); }
    items.forEach((it) => { if (it === "-") sep(); else item(it[0], it[1], it[2], it[3]); });
    const box = ctx.getBoundingClientRect();
    ctx.style.left = Math.max(6, Math.min(e.clientX, window.innerWidth - box.width - 6)) + "px";
    ctx.style.top = Math.max(6, Math.min(e.clientY, window.innerHeight - box.height - 6)) + "px";
    const first = ctx.querySelector(".rw-ctx-item");
    if (first) first.focus({ preventScroll: true });
  });
  document.addEventListener("pointerdown", (e) => { if (!ctx.hidden && !(e.target instanceof Node && ctx.contains(e.target))) closeCtx(); }, true);
  window.addEventListener("blur", closeCtx);
  window.addEventListener("resize", closeCtx);
  ctx.addEventListener("keydown", (e) => {
    const btns = Array.from(ctx.querySelectorAll(".rw-ctx-item"));
    const at = btns.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); btns[(at + 1) % btns.length].focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); btns[(at - 1 + btns.length) % btns.length].focus(); }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (askDone) { e.preventDefault(); e.stopPropagation(); finishAsk(cancelValue()); return; }
      if (keys && !keys.hidden) { e.preventDefault(); setKeys(false); return; }
      if (!ctx.hidden) { closeCtx(); return; }
      for (const id of ["modalBin", "modalNew"]) {
        const m = $(id);
        if (m && !m.hidden) { m.hidden = true; return; }
      }
      const drawer = $("drawer");
      if (drawer && !drawer.hidden && !anyModalOpen()) { const c = $("btnCloseDrawer"); if (c) c.click(); }
      return;
    }
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || anyModalOpen()) return;
    const home = document.body.classList.contains("is-home");
    if (e.key === "?") { e.preventDefault(); setKeys(keys.hidden); return; }
    if (e.key === "n" || e.key === "N") {
      const b = home ? $("btnNewBin") : $("btnNew");
      if (b && !b.hidden) { e.preventDefault(); b.click(); }
      return;
    }
    if ((e.key === "b" || e.key === "B") && !home) { e.preventDefault(); $("btnBins").click(); return; }
    if (!home && /^[1-7]$/.test(e.key)) {
      const tab = document.querySelector('.grm-tab[data-view="' + VIEWS[Number(e.key) - 1] + '"]');
      if (tab) { e.preventDefault(); tab.click(); }
    }
  }, true);
})();
