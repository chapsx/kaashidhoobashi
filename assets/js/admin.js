/* =========================================================
   Kaashidhoo Bashi Team — Content Portal
   Edits all site content + brand. Changes are kept as a
   draft in this browser, previewable on the live pages,
   and published to GitHub (or downloaded as content.js).
   ========================================================= */
(function () {
  "use strict";
  const K = window.KBT;
  const { esc, ic, $, $$, clone } = K;

  const AUTH_KEY = "kbt_auth";
  const GH_KEY = "kbt_github";
  const DEFAULT_PASSWORD = "bashi2027";

  /* ---------- Small utilities ---------- */
  // Simple non-cryptographic hash (cyrb53). The portal gate is a convenience lock;
  // real write-protection is your GitHub token, which never leaves this device.
  function hash(str, seed = 7) {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  const uid = (p) => (p || "x") + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
  function h(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  const ICONS = ["champion", "medal-01", "award-01", "tennis-ball", "running-shoes", "user-group", "user", "star", "fire", "sparkles", "target-02", "flag-01",
    "calendar-03", "clock-01", "ticket-01", "video-01", "image-01", "news", "package", "store-01", "shopping-bag-01", "cloud-download", "delivery-truck-01",
    "wallet-01", "location-01", "call", "mail-01", "globe-02", "shield-01", "chart-line-data-01", "checkmark-circle-02", "information-circle", "home-01", "link-01"];
  const FONTS = ["Outfit", "Inter", "Poppins", "Manrope", "DM Sans", "Plus Jakarta Sans", "Sora", "Montserrat", "Raleway", "Lexend", "Urbanist", "Figtree", "Rubik", "Nunito", "Work Sans", "Barlow"];
  const PRESETS = [
    { name: "Lagoon", primary: "#0E7C86", accent: "#FF6B4A", dark: "#0B1F2A", light: "#F5F8F9" },
    { name: "Ocean", primary: "#1D4ED8", accent: "#F59E0B", dark: "#0F172A", light: "#F4F7FB" },
    { name: "Coral reef", primary: "#E1473D", accent: "#0EA5A4", dark: "#1F1A24", light: "#FBF6F4" },
    { name: "Palm", primary: "#15803D", accent: "#EAB308", dark: "#0F1E17", light: "#F5F8F4" },
    { name: "Sunset", primary: "#7C3AED", accent: "#F97316", dark: "#1A1530", light: "#F7F5FB" },
    { name: "Night match", primary: "#0F172A", accent: "#22D3EE", dark: "#020617", light: "#F1F5F9" }
  ];

  /* ---------- State ---------- */
  let state = K.draft() || K.published();
  K.data = state;
  let current = "dashboard";

  function isDirty() { return JSON.stringify(state) !== JSON.stringify(K.published()); }
  function save(silent) {
    try {
      localStorage.setItem(K.DRAFT_KEY, JSON.stringify(state));
    } catch (e) {
      K.toast("Browser storage is full — use smaller images or publish now", "information-circle");
      return;
    }
    K.applyBrand(state);
    updateStatus();
    if (!silent) K.toast("Draft saved");
  }
  let saveTimer;
  const autosave = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => save(true), 350); };
  function updateStatus() {
    const s = $("#status");
    if (!s) return;
    const d = isDirty();
    s.classList.toggle("dirty", d);
    s.textContent = d ? "Draft — not published" : "Live & up to date";
  }

  /* ---------- Image handling (resize in browser) ---------- */
  function readImage(file, maxW, cb) {
    if (!file || !/^image\//.test(file.type)) { K.toast("Please choose an image file", "information-circle"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (file.type === "image/svg+xml") { cb(reader.result); return; }
      const im = new Image();
      im.onload = () => {
        const scale = Math.min(1, maxW / im.width);
        const c = document.createElement("canvas");
        c.width = Math.round(im.width * scale); c.height = Math.round(im.height * scale);
        const ctx = c.getContext("2d");
        ctx.drawImage(im, 0, 0, c.width, c.height);
        const png = file.type === "image/png" && maxW <= 600; // keep transparency for logos
        cb(c.toDataURL(png ? "image/png" : "image/jpeg", .82));
      };
      im.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* =========================================================
     Form engine
     field: { k, label, type, hint, options, full, max }
     ========================================================= */
  function fieldEl(f, obj, onChange) {
    const val = obj[f.k];
    const wrap = document.createElement("div");
    if (f.full || ["textarea", "image", "icon", "longtext"].includes(f.type)) wrap.className = "full";
    const hint = f.hint ? ` <span class="hint">${esc(f.hint)}</span>` : "";
    const set = (v) => { obj[f.k] = v; onChange && onChange(f.k, v); };

    switch (f.type) {
      case "textarea":
      case "longtext": {
        wrap.innerHTML = `<label class="field"><span>${esc(f.label)}${hint}</span><textarea class="input" style="${f.type === "longtext" ? "min-height:360px;font-family:ui-monospace,Consolas,monospace;font-size:.85rem" : ""}"></textarea></label>`;
        const t = wrap.querySelector("textarea"); t.value = val || ""; t.addEventListener("input", () => set(t.value));
        break;
      }
      case "select": {
        const opts = typeof f.options === "function" ? f.options() : f.options;
        wrap.innerHTML = `<label class="field"><span>${esc(f.label)}${hint}</span><select class="input">${opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}">${esc(l)}</option>`; }).join("")}</select></label>`;
        const s = wrap.querySelector("select"); s.value = val == null ? "" : val; s.addEventListener("change", () => set(s.value));
        break;
      }
      case "number": {
        wrap.innerHTML = `<label class="field"><span>${esc(f.label)}${hint}</span><input class="input" type="number" step="any" min="0"></label>`;
        const i = wrap.querySelector("input"); i.value = val == null ? "" : val; i.addEventListener("input", () => set(i.value === "" ? 0 : Number(i.value)));
        break;
      }
      case "checkbox": {
        wrap.innerHTML = `<label class="check"><input type="checkbox"> ${esc(f.label)}</label>`;
        const i = wrap.querySelector("input"); i.checked = !!val; i.addEventListener("change", () => set(i.checked));
        break;
      }
      case "color": {
        wrap.innerHTML = `<label class="field"><span>${esc(f.label)}${hint}</span><div class="color-field"><input type="color"><input class="input" maxlength="7"></div></label>`;
        const [c, t] = wrap.querySelectorAll("input"); c.value = val || "#000000"; t.value = val || "";
        c.addEventListener("input", () => { t.value = c.value; set(c.value); });
        t.addEventListener("input", () => { if (/^#[0-9a-f]{6}$/i.test(t.value)) { c.value = t.value; set(t.value); } });
        break;
      }
      case "range": {
        wrap.innerHTML = `<label class="field">${esc(f.label)} <span class="hint" id="rv">${val}px</span><input type="range" min="${f.min || 0}" max="${f.max || 40}" style="accent-color:var(--primary)"></label>`;
        const i = wrap.querySelector("input"); i.value = val || 0;
        i.addEventListener("input", () => { wrap.querySelector("#rv").textContent = i.value + "px"; set(Number(i.value)); });
        break;
      }
      case "icon": {
        wrap.innerHTML = `<label class="field"><span>${esc(f.label)}${hint}</span></label><div class="icon-grid">${ICONS.map((n) => `<button type="button" title="${n}" data-i="${n}" class="${n === val ? "active" : ""}">${ic(n)}</button>`).join("")}</div>`;
        $$("[data-i]", wrap).forEach((b) => b.addEventListener("click", () => { $$("[data-i]", wrap).forEach((x) => x.classList.remove("active")); b.classList.add("active"); set(b.dataset.i); }));
        break;
      }
      case "image": {
        wrap.innerHTML = `
          <label class="field"><span>${esc(f.label)}${hint}</span></label>
          <div class="img-field">
            <div class="img-prev"></div>
            <div class="ctl">
              <div class="btns">
                <label class="btn btn-ghost btn-sm">${ic("upload-04")} Upload image<input type="file" accept="image/*" hidden></label>
                <button type="button" class="btn btn-ghost btn-sm" data-clear>${ic("delete-02")} Remove</button>
              </div>
              <input class="input" placeholder="…or paste an image URL" style="font-size:.85rem">
            </div>
          </div>`;
        const prev = wrap.querySelector(".img-prev"), url = wrap.querySelector(".input"), file = wrap.querySelector("input[type=file]");
        const draw = (v) => { prev.innerHTML = v ? `<img src="${esc(v)}" alt="">` : ic("image-01"); url.value = v && !v.startsWith("data:") ? v : v ? "(uploaded image)" : ""; };
        draw(val);
        file.addEventListener("change", () => readImage(file.files[0], f.max || 1600, (data) => { set(data); draw(data); file.value = ""; }));
        url.addEventListener("change", () => { if (url.value === "(uploaded image)") return; set(url.value.trim()); draw(url.value.trim()); });
        wrap.querySelector("[data-clear]").addEventListener("click", () => { set(""); draw(""); });
        break;
      }
      default: {
        const type = { date: "date", time: "time", url: "url", email: "email" }[f.type] || "text";
        wrap.innerHTML = `<label class="field"><span>${esc(f.label)}${hint}</span><input class="input" type="${type}"></label>`;
        const i = wrap.querySelector("input"); i.value = val == null ? "" : val; i.addEventListener("input", () => set(i.value));
      }
    }
    return wrap;
  }
  function formEl(fields, obj, onChange) {
    const g = document.createElement("div"); g.className = "fgrid";
    fields.forEach((f) => g.appendChild(fieldEl(f, obj, onChange)));
    return g;
  }

  /* ---------- Modal for list items ---------- */
  function editModal(title, fields, item, onSave) {
    const work = clone(item);
    let m = $("#edit-modal");
    if (!m) {
      m = h(`<div class="modal" id="edit-modal" role="dialog" aria-modal="true"><div class="modal-box narrow" style="width:min(760px,100%)"></div></div>`);
      document.body.appendChild(m);
      document.body.appendChild(h(`<div class="overlay" id="edit-overlay"></div>`));
    }
    const box = m.querySelector(".modal-box");
    box.innerHTML = `
      <button class="icon-btn modal-close" data-x aria-label="Close">${ic("cancel-01")}</button>
      <div style="padding:30px 30px 0"><h2 style="font-size:1.4rem">${esc(title)}</h2></div>
      <div style="padding:10px 30px 20px" id="edit-form"></div>
      <div style="display:flex;justify-content:flex-end;gap:10px;padding:18px 30px;border-top:1px solid var(--line);position:sticky;bottom:0;background:#fff">
        <button class="btn btn-ghost" data-x>Cancel</button>
        <button class="btn btn-primary" data-save>${ic("checkmark-circle-02")} Save</button>
      </div>`;
    $("#edit-form", box).appendChild(formEl(fields, work));
    const close = () => { m.classList.remove("open"); $("#edit-overlay").classList.remove("open"); document.body.style.overflow = ""; };
    $$("[data-x]", box).forEach((b) => b.addEventListener("click", close));
    $("[data-save]", box).addEventListener("click", () => { onSave(work); close(); });
    m.onclick = (e) => { if (e.target === m) close(); };
    m.classList.add("open"); $("#edit-overlay").classList.add("open");
    document.body.style.overflow = "hidden";
  }

  /* ---------- List editor ---------- */
  function listPanel(cfg) {
    // cfg: { key, title, lead, noun, fields, row(it) => {title, sub, thumb, icon}, make() }
    const arr = get(state, cfg.key) || [];
    const panel = h(`<div class="panel"><div class="panel-head"><div><h2>${esc(cfg.title)}</h2><p>${esc(cfg.lead || "")}</p></div>
      <button class="btn btn-primary btn-sm" data-add>${ic("add-01")} Add ${esc(cfg.noun)}</button></div><div class="rows"></div></div>`);
    const rows = $(".rows", panel);
    const draw = () => {
      if (!arr.length) { rows.innerHTML = `<div class="empty" style="padding:40px">${ic("file-01")}<p>Nothing here yet.</p></div>`; return; }
      rows.innerHTML = "";
      arr.forEach((it, i) => {
        const r = cfg.row(it);
        const el = h(`<div class="row">
          <div class="th">${r.thumb ? `<img src="${esc(r.thumb)}" alt="" onerror="this.remove()">` : ic(r.icon || "file-01")}</div>
          <div style="min-width:0"><h4>${esc(r.title || "(untitled)")}</h4><small>${r.sub || ""}</small></div>
          <div class="row-actions">
            <button data-up title="Move up" ${i === 0 ? "disabled" : ""}>${ic("arrow-up-right-01")}</button>
            <button data-edit title="Edit">${ic("edit-02")}</button>
            <button data-del class="del" title="Delete">${ic("delete-02")}</button>
          </div></div>`);
        $("[data-edit]", el).addEventListener("click", () => editModal(`Edit ${cfg.noun}`, cfg.fields, it, (w) => { if (cfg.beforeSave) cfg.beforeSave(w); arr[i] = w; save(); draw(); }));
        $("h4", el).style.cursor = "pointer";
        $("h4", el).addEventListener("click", () => $("[data-edit]", el).click());
        $("[data-del]", el).addEventListener("click", () => { if (confirm(`Delete "${r.title}"?`)) { arr.splice(i, 1); save(); draw(); } });
        $("[data-up]", el).addEventListener("click", () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; save(true); draw(); });
        rows.appendChild(el);
      });
    };
    $("[data-add]", panel).addEventListener("click", () => editModal(`New ${cfg.noun}`, cfg.fields, cfg.make(), (w) => { if (cfg.beforeSave) cfg.beforeSave(w); arr.unshift(w); save(); draw(); }));
    draw();
    return panel;
  }
  function objPanel(title, lead, fields, obj) {
    const p = h(`<div class="panel"><h2>${esc(title)}</h2><p class="lead">${esc(lead || "")}</p></div>`);
    p.appendChild(formEl(fields, obj, autosave));
    return p;
  }

  /* =========================================================
     Sections
     ========================================================= */
  const catOptions = () => (state.categories || []).map((c) => [c.id, c.name]);
  const money = (n) => `${esc(state.checkout.currency || "MVR")} ${Number(n || 0).toLocaleString()}`;

  const SECTIONS = {
    dashboard: { label: "Dashboard", icon: "dashboard-square-01", group: "Overview", render: renderDashboard },
    brand: { label: "Brand & design", icon: "paint-board", group: "Overview", render: renderBrand },

    hero: {
      label: "Home slider", icon: "image-01", group: "Website", render: () => listPanel({
        key: "hero", title: "Hero slider", lead: "Large slides at the top of the home page. Use wide photos (1600px+).", noun: "slide",
        fields: [
          { k: "image", label: "Background image", type: "image", max: 1920 },
          { k: "eyebrow", label: "Small label", hint: "e.g. Season 2027" },
          { k: "title", label: "Headline" },
          { k: "text", label: "Text", type: "textarea" },
          { k: "ctaLabel", label: "Button label" },
          { k: "ctaLink", label: "Button link", hint: "e.g. shop.html or index.html#fixtures" }
        ],
        row: (s) => ({ title: s.title, sub: esc(s.eyebrow || ""), thumb: s.image, icon: "image-01" }),
        make: () => ({ image: "", eyebrow: "", title: "New slide", text: "", ctaLabel: "Learn more", ctaLink: "index.html" })
      })
    },
    highlights: {
      label: "Icon highlights", icon: "star", group: "Website", render: () => listPanel({
        key: "highlights", title: "Icon highlights", lead: "The row of large thin icons under the slider. Four works best.", noun: "highlight",
        fields: [{ k: "title", label: "Title" }, { k: "text", label: "Text", type: "textarea" }, { k: "icon", label: "Icon", type: "icon" }],
        row: (x) => ({ title: x.title, sub: esc(x.text), icon: x.icon }),
        make: () => ({ icon: "star", title: "New highlight", text: "" })
      })
    },
    about: {
      label: "About", icon: "information-circle", group: "Website", render: () => objPanel("About section", "Shown on the home page.", [
        { k: "title", label: "Title", full: true }, { k: "text", label: "Text", type: "textarea", hint: "Blank line = new paragraph" }, { k: "image", label: "Image", type: "image" }
      ], state.about)
    },
    matches: {
      label: "Fixtures & results", icon: "calendar-03", group: "Website", render: () => listPanel({
        key: "matches", title: "Fixtures & results", lead: "Upcoming matches show a live countdown. Set status to Result and add a score after the game.", noun: "match",
        fields: [
          { k: "opponent", label: "Opponent" }, { k: "competition", label: "Competition" },
          { k: "date", label: "Date", type: "date" }, { k: "time", label: "Time", type: "time" },
          { k: "venue", label: "Venue", full: true },
          { k: "status", label: "Status", type: "select", options: [["upcoming", "Upcoming"], ["result", "Result"]] },
          { k: "score", label: "Score", hint: "Start with W, L or D — e.g. W 3 – 1" }
        ],
        row: (m) => ({ title: `vs ${m.opponent}`, sub: `${K.fmtDate(m.date)} · ${esc(m.competition)} · <span class="badge ${m.status === "result" ? "dark" : ""}">${m.status === "result" ? esc(m.score || "Result") : "Upcoming"}</span>`, icon: "calendar-03" }),
        make: () => ({ id: uid("m"), date: new Date().toISOString().slice(0, 10), time: "16:30", opponent: "", venue: state.contact.address || "", competition: "", status: "upcoming", score: "" })
      })
    },
    players: {
      label: "Squad", icon: "user-group", group: "Website", render: () => listPanel({
        key: "players", title: "Squad", lead: "Players and staff. Portrait photos (3:4) look best.", noun: "member",
        fields: [{ k: "name", label: "Name" }, { k: "role", label: "Position / role" }, { k: "number", label: "Shirt number" }, { k: "photo", label: "Photo", type: "image", max: 900 }],
        row: (p) => ({ title: p.name, sub: esc(p.role) + (p.number ? ` · #${esc(p.number)}` : ""), thumb: p.photo, icon: "user" }),
        make: () => ({ id: uid("p"), name: "", role: "", number: "", photo: "" })
      })
    },
    news: {
      label: "News", icon: "news", group: "Website", render: () => listPanel({
        key: "news", title: "News & match reports", lead: "Newest first on the website automatically (by date).", noun: "article",
        fields: [
          { k: "title", label: "Headline", full: true }, { k: "date", label: "Date", type: "date" }, { k: "category", label: "Category", hint: "e.g. Match report" },
          { k: "image", label: "Cover image", type: "image" },
          { k: "excerpt", label: "Short summary", type: "textarea" },
          { k: "body", label: "Article", type: "longtext", hint: "Blank line = paragraph · ## Heading · - list item" }
        ],
        row: (n) => ({ title: n.title, sub: `${K.fmtDate(n.date)} · ${esc(n.category || "")}`, thumb: n.image, icon: "news" }),
        make: () => ({ id: uid("n"), title: "", date: new Date().toISOString().slice(0, 10), category: "Club news", image: "", excerpt: "", body: "" })
      })
    },

    products: {
      label: "Products", icon: "store-01", group: "Store", render: () => listPanel({
        key: "products", title: "Products", lead: "Physical items are delivered; digital items (videos, passes, files) are sent after payment.", noun: "product",
        fields: [
          { k: "name", label: "Product name", full: true },
          { k: "type", label: "Type", type: "select", options: [["physical", "Physical — delivered"], ["digital", "Digital — sent by link/QR"]] },
          { k: "category", label: "Category", type: "select", options: catOptions },
          { k: "price", label: "Price", type: "number" }, { k: "salePrice", label: "Sale price", type: "number", hint: "0 = no sale" },
          { k: "options", label: "Options / sizes", hint: "Comma separated, e.g. S, M, L" }, { k: "stock", label: "Stock (physical)", type: "number" },
          { k: "featured", label: "Feature on home page", type: "checkbox" },
          { k: "image", label: "Product image", type: "image", max: 1200 },
          { k: "description", label: "Description", type: "textarea" }
        ],
        row: (p) => ({ title: p.name, sub: `${money(K.unitPrice(p))} · <span class="badge ${p.type === "digital" ? "accent" : ""}">${p.type}</span>${p.featured ? ` <span class="badge dark">featured</span>` : ""}`, thumb: p.image, icon: p.type === "digital" ? "cloud-download" : "package" }),
        make: () => ({ id: uid("pr"), name: "", category: (state.categories[0] || {}).id || "", type: "physical", price: 0, salePrice: 0, image: "", description: "", options: "", stock: 0, featured: false })
      })
    },
    categories: {
      label: "Categories", icon: "package", group: "Store", render: () => listPanel({
        key: "categories", title: "Store categories", lead: "Also listed in the website footer.", noun: "category",
        fields: [{ k: "name", label: "Name" }, { k: "id", label: "Web address id", hint: "Auto-filled if empty" }, { k: "icon", label: "Icon", type: "icon" }],
        row: (c) => ({ title: c.name, sub: `shop.html?cat=${esc(c.id)}`, icon: c.icon }),
        make: () => ({ id: "", name: "", icon: "package" }),
        beforeSave: (c) => { if (!c.id) c.id = K.slug(c.name) || uid("c"); }
      })
    },
    checkout: {
      label: "Payments & delivery", icon: "wallet-01", group: "Store", render: () => objPanel("Payments & delivery", "Orders are sent to your WhatsApp number (Contact settings) with these payment details.", [
        { k: "currency", label: "Currency", hint: "MVR" }, { k: "deliveryFee", label: "Delivery fee — other islands", type: "number" },
        { k: "bankName", label: "Bank" }, { k: "accountName", label: "Account name" }, { k: "accountNumber", label: "Account number" },
        { k: "cashOnDelivery", label: "Allow cash on delivery", type: "checkbox" },
        { k: "deliveryNote", label: "Delivery note", type: "textarea" }, { k: "digitalNote", label: "Digital delivery note", type: "textarea" }
      ], state.checkout)
    },

    contact: { label: "Contact & map", icon: "location-01", group: "Settings", render: renderContact },
    social: {
      label: "Social media", icon: "share-08", group: "Settings", render: () => listPanel({
        key: "social", title: "Social media links", lead: "Shown as icons in the footer. Empty links are hidden.", noun: "link",
        fields: [{ k: "network", label: "Network", type: "select", options: Object.keys(K.SOCIAL_LABELS).filter((k) => k !== "twitter").map((k) => [k, K.SOCIAL_LABELS[k]]) }, { k: "url", label: "Link", type: "url" }],
        row: (s) => ({ title: K.SOCIAL_LABELS[s.network] || s.network, sub: esc(s.url || "— not set (hidden)"), icon: K.SOCIAL_ICONS[s.network] || "link-01" }),
        make: () => ({ network: "instagram", url: "" })
      })
    },
    terms: {
      label: "Terms & conditions", icon: "file-01", group: "Settings", render: () => objPanel("Terms & conditions", "Use ## for section headings — they become the page's table of contents.", [
        { k: "updated", label: "Last updated", type: "date" }, { k: "body", label: "Terms text", type: "longtext" }
      ], state.terms)
    },
    publish: { label: "Publish", icon: "cloud-download", group: "Settings", render: renderPublish },
    security: { label: "Password", icon: "square-lock-02", group: "Settings", render: renderSecurity }
  };

  /* ---------- Dashboard ---------- */
  function renderDashboard() {
    const frag = document.createDocumentFragment();
    const up = (state.matches || []).filter((m) => m.status !== "result").length;
    const k = h(`<div class="kpis">
      <a class="kpi" href="#products">${ic("store-01")}<b>${state.products.length}</b><span>Products · ${state.products.filter((p) => p.type === "digital").length} digital</span></a>
      <a class="kpi" href="#news">${ic("news")}<b>${state.news.length}</b><span>News articles</span></a>
      <a class="kpi" href="#matches">${ic("calendar-03")}<b>${up}</b><span>Upcoming matches</span></a>
      <a class="kpi" href="#players">${ic("user-group")}<b>${state.players.length}</b><span>Squad members</span></a>
    </div>`);
    frag.appendChild(k);
    frag.appendChild(h(`<div class="panel"><h2>How it works</h2><p class="lead">Everything on the website can be changed here — no code needed.</p>
      <ol class="steps">
        <li><span><b>Edit</b> any section from the menu. Changes save automatically as a <b>draft</b> in this browser.</span></li>
        <li><span><b>Preview</b> the draft on the real website with the <a href="#" data-preview>Preview site</a> button.</span></li>
        <li><span><b>Publish</b> to make it live for everyone — straight to GitHub, or download the content file. <a href="#publish">Go to Publish →</a></span></li>
      </ol></div>`));
    if (!state.admin || !state.admin.passwordHash) {
      frag.appendChild(h(`<div class="panel" style="border-color:var(--accent)"><h2>${ic("shield-01")} Set your own password</h2><p class="lead" style="margin:0">You're using the default portal password. <a href="#security" style="color:var(--primary);font-weight:600">Change it now →</a></p></div>`));
    }
    return frag;
  }

  /* ---------- Brand ---------- */
  function renderBrand() {
    const b = state.brand;
    const layout = h(`<div class="brand-layout"><div id="brand-forms"></div><div class="brand-preview"><div class="bp-card" id="bp"></div><p style="color:var(--muted);font-size:.82rem;margin-top:10px">Changes apply instantly to this portal and to the website preview.</p></div></div>`);
    const forms = $("#brand-forms", layout);
    const drawPreview = () => {
      $("#bp", layout).innerHTML = `
        <div class="bp-hero"><span class="eyebrow" style="margin:0">Preview</span><h3>${esc(b.tagline || b.name)}</h3><span class="btn btn-accent btn-sm">Button ${ic("arrow-right-01")}</span></div>
        <div class="bp-body"><div class="logo">${K.logoHTML(state, "Maldives")}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="badge">Badge</span><span class="badge accent">Digital</span><span class="badge dark">Dark</span></div>
        <span class="btn btn-primary btn-sm" style="align-self:flex-start">${ic("store-01")} Primary button</span></div>`;
    };
    const change = () => { autosave(); K.applyBrand(state); drawPreview(); };

    const id = h(`<div class="panel"><h2>Identity</h2><p class="lead">Name and logo used across the website, footer and this portal.</p></div>`);
    id.appendChild(formEl([
      { k: "name", label: "Team / site name" }, { k: "shortName", label: "Short name", hint: "Shown when no logo is uploaded" },
      { k: "tagline", label: "Tagline", full: true },
      { k: "logo", label: "Logo", type: "image", max: 512, hint: "Square PNG or SVG works best — also used as the browser icon" }
    ], b, change));
    forms.appendChild(id);

    const col = h(`<div class="panel"><h2>Colours</h2><p class="lead">Pick a preset or set your own colours.</p><div class="presets" style="margin-bottom:20px"></div><div id="col-fields"></div></div>`);
    PRESETS.forEach((p) => {
      const btn = h(`<button type="button" class="preset"><span class="sw"><span style="background:${p.primary}"></span><span style="background:${p.accent}"></span><span style="background:${p.dark}"></span></span>${esc(p.name)}</button>`);
      btn.addEventListener("click", () => { Object.assign(b.colors, { primary: p.primary, accent: p.accent, dark: p.dark, light: p.light }); drawColors(); change(); });
      $(".presets", col).appendChild(btn);
    });
    const drawColors = () => {
      const cf = $("#col-fields", col); cf.innerHTML = "";
      cf.appendChild(formEl([
        { k: "primary", label: "Primary", type: "color" }, { k: "accent", label: "Accent", type: "color" },
        { k: "dark", label: "Dark (text, footer)", type: "color" }, { k: "light", label: "Light background", type: "color" }
      ], b.colors, change));
    };
    drawColors();
    forms.appendChild(col);

    const ty = h(`<div class="panel"><h2>Typography & shape</h2><p class="lead">Google Fonts, loaded automatically.</p></div>`);
    ty.appendChild(formEl([
      { k: "headingFont", label: "Heading font", type: "select", options: FONTS },
      { k: "bodyFont", label: "Body font", type: "select", options: FONTS },
      { k: "radius", label: "Corner roundness", type: "range", min: 0, max: 32 }
    ], b, change));
    forms.appendChild(ty);
    drawPreview();
    return layout;
  }

  /* ---------- Contact ---------- */
  function renderContact() {
    const c = state.contact;
    const p = objPanel("Contact & location", "Used in the footer, the map section and for WhatsApp orders.", [
      { k: "address", label: "Address line" }, { k: "island", label: "Island, atoll, country" },
      { k: "phone", label: "Phone", hint: "Shown on site" }, { k: "whatsapp", label: "WhatsApp number", hint: "Digits with country code: 9607xxxxxx — receives orders" },
      { k: "email", label: "Email", type: "email" }, { k: "hours", label: "Opening / training hours" },
      { k: "mapQuery", label: "Google Maps location", hint: "Place name, address or \"lat,lng\" (e.g. 4.9572,73.4588)" }, { k: "mapZoom", label: "Map zoom (1–20)", type: "number" }
    ], c);
    const mp = h(`<div class="map-preview"><iframe title="Map preview" loading="lazy"></iframe></div>`);
    const draw = () => { $("iframe", mp).src = `https://maps.google.com/maps?q=${encodeURIComponent(c.mapQuery || "")}&z=${Number(c.mapZoom) || 15}&output=embed`; };
    let t; p.addEventListener("input", () => { clearTimeout(t); t = setTimeout(draw, 800); });
    draw();
    p.appendChild(mp);
    p.appendChild(h(`<p style="color:var(--muted);font-size:.85rem;margin:12px 0 0">Tip: in Google Maps, right-click your exact spot and click the coordinates to copy them, then paste here.</p>`));
    return p;
  }

  /* ---------- Security ---------- */
  function renderSecurity() {
    const p = h(`<div class="panel"><h2>Portal password</h2><p class="lead">This password is saved with the site content when you publish, so it works on any device.</p>
      <form class="form" style="max-width:420px">
        <label class="field">New password<input class="input" type="password" name="a" minlength="6" required autocomplete="new-password"></label>
        <label class="field">Repeat new password<input class="input" type="password" name="b" minlength="6" required autocomplete="new-password"></label>
        <button class="btn btn-primary" style="justify-self:start">${ic("shield-01")} Update password</button>
      </form>
      <div class="note" style="margin-top:20px">${ic("information-circle")}<span>The portal lock keeps casual visitors out. Publishing to the live site always also requires your private GitHub token, which is stored only on this device.</span></div></div>`);
    $("form", p).addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.a.value !== f.b.value) { K.toast("Passwords don't match", "information-circle"); return; }
      state.admin = state.admin || {};
      state.admin.passwordHash = hash(f.a.value);
      save(true); f.reset();
      K.toast("Password updated — publish to apply everywhere");
    });
    return p;
  }

  /* ---------- Publish ---------- */
  function contentJS(data) {
    return `/*\n * Kaashidhoo Bashi Team — published site content.\n * Generated by the Content Portal on ${new Date().toISOString()}.\n */\nwindow.KBT_CONTENT = ${JSON.stringify(data, null, 2)};\n`;
  }
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function b64utf8(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function ghCfg() { try { return JSON.parse(localStorage.getItem(GH_KEY)) || {}; } catch (e) { return {}; } }

  async function ghPublish(log) {
    const cfg = ghCfg();
    if (!cfg.owner || !cfg.repo || !cfg.token) throw new Error("Fill in owner, repository and token first.");
    const branch = cfg.branch || "main";
    const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/`;
    const headers = { Authorization: `Bearer ${cfg.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
    async function getSha(path) {
      const r = await fetch(`${base}${enc(path)}?ref=${encodeURIComponent(branch)}`, { headers, cache: "no-store" });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.json().catch(() => ({}))).message || r.statusText}`);
      return (await r.json()).sha;
    }
    async function put(path, b64, message) {
      const sha = await getSha(path);
      const r = await fetch(base + enc(path), { method: "PUT", headers, body: JSON.stringify({ message, content: b64, branch, ...(sha ? { sha } : {}) }) });
      if (!r.ok) throw new Error(`GitHub ${r.status} on ${path}: ${(await r.json().catch(() => ({}))).message || r.statusText}`);
    }

    // 1) Move uploaded images out of the content into assets/uploads/
    const data = clone(state);
    const uploads = new Map();
    (function walk(o) {
      Object.keys(o).forEach((k) => {
        const v = o[k];
        if (v && typeof v === "object") walk(v);
        else if (typeof v === "string" && /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/.test(v)) {
          const ext = v.slice(11, v.indexOf(";")).replace("jpeg", "jpg").replace("svg+xml", "svg");
          const path = `assets/uploads/${hash(v)}.${ext}`;
          uploads.set(path, v.slice(v.indexOf(",") + 1));
          o[k] = path;
        }
      });
    })(data);
    for (const [path, b64] of uploads) {
      log(`Uploading image ${path} …`);
      if (await getSha(path)) { log("  already on GitHub, skipped"); continue; }
      await put(path, b64, `Upload image ${path.split("/").pop()} via portal`);
    }
    // 2) Write data/content.js
    log("Writing data/content.js …");
    await put("data/content.js", b64utf8(contentJS(data)), `Update site content via portal (${new Date().toLocaleString()})`);
    // 3) Local state now matches what's published
    state = data; K.data = state;
    window.KBT_CONTENT = clone(data);
    save(true);
    localStorage.removeItem(K.PREVIEW_KEY);
    log("✓ Published. GitHub Pages usually updates within 1–2 minutes.");
  }

  function renderPublish() {
    const frag = document.createDocumentFragment();
    const cfg = ghCfg();
    const gh = h(`<div class="panel">
      <div class="panel-head"><div><h2>${ic("cloud-download")} Publish to GitHub</h2><p>Saves your draft into the website repository. GitHub Pages then updates the live site.</p></div><span class="status ${isDirty() ? "dirty" : ""}">${isDirty() ? "Unpublished changes" : "Nothing new to publish"}</span></div>
      <form class="form" id="gh-form">
        <div class="form-row">
          <label class="field">GitHub owner<input class="input" name="owner" placeholder="your-username" required></label>
          <label class="field">Repository<input class="input" name="repo" placeholder="kaashidhoobashi" required></label>
        </div>
        <div class="form-row">
          <label class="field">Branch<input class="input" name="branch" placeholder="main"></label>
          <label class="field">Access token <span class="hint">(fine-grained, “Contents: read & write” on this repo only)</span><input class="input" name="token" type="password" autocomplete="off" required></label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-accent" type="submit">${ic("cloud-download")} Publish now</button>
          <a class="btn btn-ghost" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">${ic("link-01")} Create a token</a>
        </div>
        <div class="note">${ic("shield-01")}<span>Your token is stored only in this browser on this device, and is only sent to api.github.com.</span></div>
      </form>
      <div class="log" id="gh-log"></div></div>`);
    const f = $("#gh-form", gh);
    ["owner", "repo", "branch", "token"].forEach((k) => { f[k].value = cfg[k] || ""; });
    if (!f.owner.value) f.owner.value = "chapsx";
    if (!f.repo.value) f.repo.value = "kaashidhoobashi";
    if (!f.branch.value) f.branch.value = "main";
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      localStorage.setItem(GH_KEY, JSON.stringify({ owner: f.owner.value.trim(), repo: f.repo.value.trim(), branch: f.branch.value.trim() || "main", token: f.token.value.trim() }));
      const logEl = $("#gh-log", gh); logEl.textContent = ""; logEl.classList.add("show");
      const log = (m) => { logEl.textContent += m + "\n"; logEl.scrollTop = 1e9; };
      const btn = $("button[type=submit]", f); btn.disabled = true;
      try { await ghPublish(log); K.toast("Published to GitHub"); updateStatus(); }
      catch (err) { log("✗ " + err.message); K.toast("Publish failed — see log", "information-circle"); }
      finally { btn.disabled = false; }
    });
    frag.appendChild(gh);

    const manual = h(`<div class="panel"><h2>Manual publish & backups</h2><p class="lead">No GitHub? Download the content file and upload it to your host as <code>data/content.js</code>.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" data-dl>${ic("download-04")} Download content.js</button>
        <button class="btn btn-ghost" data-bk>${ic("download-04")} Backup (JSON)</button>
        <label class="btn btn-ghost">${ic("upload-04")} Restore backup<input type="file" accept=".json,application/json" hidden></label>
        <button class="btn btn-ghost" data-reset style="color:var(--accent)">${ic("delete-02")} Discard draft</button>
      </div></div>`);
    $("[data-dl]", manual).addEventListener("click", () => download("content.js", contentJS(state), "text/javascript"));
    $("[data-bk]", manual).addEventListener("click", () => download(`kbt-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), "application/json"));
    $("input[type=file]", manual).addEventListener("change", (e) => {
      const file = e.target.files[0]; if (!file) return;
      file.text().then((t) => {
        try { const d = JSON.parse(t); if (!d.brand || !d.products) throw 0; state = d; K.data = state; save(); go("dashboard"); }
        catch (err) { K.toast("That file is not a valid backup", "information-circle"); }
      });
    });
    $("[data-reset]", manual).addEventListener("click", () => {
      if (!confirm("Discard all unpublished changes and go back to the live content?")) return;
      localStorage.removeItem(K.DRAFT_KEY); localStorage.removeItem(K.PREVIEW_KEY);
      state = K.published(); K.data = state; K.applyBrand(state); go("dashboard"); updateStatus(); K.toast("Draft discarded");
    });
    frag.appendChild(manual);
    return frag;
  }

  /* =========================================================
     Shell
     ========================================================= */
  function go(key) {
    if (!SECTIONS[key]) key = "dashboard";
    current = key;
    if (location.hash !== "#" + key) history.replaceState(null, "", "#" + key);
    $$(".side a[data-k]").forEach((a) => a.classList.toggle("active", a.dataset.k === key));
    $("#page-title").textContent = SECTIONS[key].label;
    const c = $("#content"); c.innerHTML = "";
    c.appendChild(SECTIONS[key].render());
    $$("[data-preview]", c).forEach((a) => a.addEventListener("click", preview));
    $(".side").classList.remove("open");
    window.scrollTo(0, 0);
  }
  function preview(e) {
    if (e) e.preventDefault();
    save(true);
    localStorage.setItem(K.PREVIEW_KEY, "1");
    window.open("index.html", "_blank");
  }

  function renderApp() {
    const groups = {};
    Object.entries(SECTIONS).forEach(([k, s]) => { (groups[s.group] = groups[s.group] || []).push([k, s]); });
    $("#portal").innerHTML = `
      <div class="app">
        <aside class="side">
          <a class="logo" href="#dashboard" style="padding:4px 10px 10px">${K.logoHTML(state, "Content portal")}</a>
          ${Object.entries(groups).map(([g, items]) => `<div class="side-group">${esc(g)}</div>${items.map(([k, s]) => `<a href="#${k}" data-k="${k}">${ic(s.icon)}${esc(s.label)}</a>`).join("")}`).join("")}
          <div class="side-foot">
            <a href="index.html" target="_blank">${ic("view")} View live site</a>
            <a href="#" id="logout">${ic("logout-01")} Log out</a>
          </div>
        </aside>
        <div class="main">
          <div class="topbar">
            <div style="display:flex;align-items:center;gap:12px"><button class="icon-btn mob-menu" id="mob" aria-label="Menu">${ic("menu-01")}</button><h1 id="page-title"></h1></div>
            <div class="actions">
              <span class="status" id="status"></span>
              <button class="btn btn-ghost btn-sm" data-preview>${ic("view")} Preview site</button>
              <a class="btn btn-primary btn-sm" href="#publish">${ic("cloud-download")} Publish</a>
            </div>
          </div>
          <div class="content" id="content"></div>
        </div>
      </div>`;
    $(".topbar [data-preview]").addEventListener("click", preview);
    $("#mob").addEventListener("click", () => $(".side").classList.toggle("open"));
    $("#logout").addEventListener("click", (e) => { e.preventDefault(); sessionStorage.removeItem(AUTH_KEY); location.reload(); });
    window.addEventListener("hashchange", () => go(location.hash.slice(1)));
    updateStatus();
    go(location.hash.slice(1) || "dashboard");
  }

  function renderLogin() {
    $("#portal").innerHTML = `
      <div class="login"><form class="login-box form" id="login">
        <div class="logo">${K.logoHTML(state, "Content portal")}</div>
        <div><h1>Welcome back</h1><p>Sign in to manage the website.</p></div>
        <label class="field">Password<input class="input" type="password" name="pw" required autofocus autocomplete="current-password"></label>
        <button class="btn btn-primary btn-block">${ic("square-lock-02")} Sign in</button>
        <a href="index.html" class="link-arrow" style="justify-content:center;font-size:.9rem">${ic("arrow-left-01")} Back to website</a>
      </form></div>`;
    $("#login").addEventListener("submit", (e) => {
      e.preventDefault();
      const pw = e.target.pw.value;
      // Check against the published password (so a stale draft can't lock you out) or the draft's.
      const hashes = [((K.published().admin) || {}).passwordHash, ((state.admin) || {}).passwordHash].filter(Boolean);
      const ok = hashes.length ? hashes.includes(hash(pw)) : pw === DEFAULT_PASSWORD;
      if (!ok) { K.toast("Incorrect password", "information-circle"); e.target.pw.select(); return; }
      sessionStorage.setItem(AUTH_KEY, "1");
      renderApp();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    K.applyBrand(state);
    if (sessionStorage.getItem(AUTH_KEY) === "1") renderApp(); else renderLogin();
  });
})();
