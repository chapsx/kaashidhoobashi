/* =========================================================
   Kaashidhoo Bashi Team — shared site engine
   Loads content, applies brand, renders header/footer,
   ========================================================= */
(function () {
  "use strict";

  const DRAFT_KEY = "kbt_draft_v1";
  const PREVIEW_KEY = "kbt_preview";

  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- Content ---------- */
  function published() { return clone(window.KBT_CONTENT || {}); }
  function draft() {
    try { const s = localStorage.getItem(DRAFT_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  function previewing() { return localStorage.getItem(PREVIEW_KEY) === "1" && !!draft(); }
  function load() { return previewing() ? draft() : published(); }

  /* ---------- Helpers ---------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ic = (name, cls) => `<i class="hgi-stroke hgi-${esc(name)}${cls ? " " + cls : ""}" aria-hidden="true"></i>`;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function parseDate(d, t) { return new Date(`${d}T${t || "00:00"}:00`); }
  function fmtDate(d, opts) {
    const dt = parseDate(d);
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString("en-GB", opts || { day: "numeric", month: "short", year: "numeric" });
  }
  // Minimal, safe text formatting: blank-line paragraphs, "## " headings, "- " lists.
  function prose(text) {
    const blocks = String(text || "").replace(/\r/g, "").split(/\n{2,}/);
    return blocks.map((b) => {
      const lines = b.split("\n");
      let html = "", list = [];
      const flush = () => { if (list.length) { html += "<ul>" + list.map((l) => `<li>${esc(l)}</li>`).join("") + "</ul>"; list = []; } };
      let para = [];
      const flushP = () => { if (para.length) { html += `<p>${para.map(esc).join("<br>")}</p>`; para = []; } };
      lines.forEach((l) => {
        if (/^##\s+/.test(l)) { flushP(); flush(); const t = l.replace(/^##\s+/, ""); html += `<h2 id="${slug(t)}">${esc(t)}</h2>`; }
        else if (/^[-*]\s+/.test(l)) { flushP(); list.push(l.replace(/^[-*]\s+/, "")); }
        else if (l.trim()) { flush(); para.push(l); }
      });
      flushP(); flush();
      return html;
    }).join("");
  }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function img(src, alt, cls) {
    if (!src) return "";
    return `<img src="${esc(src)}" alt="${esc(alt || "")}" loading="lazy"${cls ? ` class="${cls}"` : ""} onerror="this.style.display='none'">`;
  }
  function safeUrl(u) {
    u = String(u || "").trim();
    if (!u) return "#";
    if (/^(https?:|mailto:|tel:|#|[a-z0-9._-]+\.html|\.?\/)/i.test(u)) return u;
    if (/^javascript:/i.test(u)) return "#";
    return u;
  }

  const SOCIAL_ICONS = {
    facebook: "facebook-01", instagram: "instagram", tiktok: "tiktok", youtube: "youtube",
    x: "new-twitter", twitter: "new-twitter", whatsapp: "whatsapp", telegram: "telegram", website: "globe-02"
  };
  const SOCIAL_LABELS = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", x: "X", twitter: "X", whatsapp: "WhatsApp", telegram: "Telegram", website: "Website" };

  /* ---------- Brand ---------- */
  const FONT_URL = (fams) => "https://fonts.googleapis.com/css2?" + fams.map((f) => "family=" + encodeURIComponent(f).replace(/%20/g, "+") + ":wght@300;400;500;600;700;800").join("&") + "&display=swap";

  function applyBrand(data) {
    const b = data.brand || {};
    const c = b.colors || {};
    const r = document.documentElement.style;
    if (c.primary) r.setProperty("--primary", c.primary);
    if (c.accent) r.setProperty("--accent", c.accent);
    if (c.dark) r.setProperty("--dark", c.dark);
    if (c.light) r.setProperty("--light", c.light);
    if (b.radius != null) r.setProperty("--radius", Number(b.radius) + "px");
    const fams = [...new Set([b.headingFont || "Outfit", b.bodyFont || "Inter"])];
    r.setProperty("--font-head", `"${b.headingFont || "Outfit"}", system-ui, sans-serif`);
    r.setProperty("--font-body", `"${b.bodyFont || "Inter"}", system-ui, sans-serif`);
    let link = document.getElementById("brand-fonts");
    if (!link) { link = document.createElement("link"); link.id = "brand-fonts"; link.rel = "stylesheet"; document.head.appendChild(link); }
    link.href = FONT_URL(fams);
    // favicon from logo
    if (b.logo) {
      let fav = document.querySelector("link[rel=icon]");
      if (!fav) { fav = document.createElement("link"); fav.rel = "icon"; document.head.appendChild(fav); }
      fav.href = b.logo;
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && c.primary) meta.content = c.primary;
  }

  function logoHTML(data, sub) {
    const b = data.brand || {};
    const mark = b.logo ? `<img src="${esc(b.logo)}" alt="">` : `<span class="logo-mark">${esc(b.shortName || "KBT")}</span>`;
    return `${mark}<span>${esc(b.name || "")}${sub ? `<small>${esc(sub)}</small>` : ""}</span>`;
  }

  /* ---------- Header / Footer ---------- */
  function renderHeader(data, page) {
    const el = $("#site-header");
    if (!el) return;
    const links = [
      ["home", "index.html", "Home"],
      ["fixtures", "index.html#fixtures", "Fixtures"],
      ["news", "news.html", "News"],
      ["visit", "index.html#visit", "Contact"]
    ];
    el.className = "site-header";
    el.innerHTML = `
      <div class="wrap nav">
        <a class="logo" href="index.html" aria-label="Home">${logoHTML(data, "Maldives")}</a>
        <ul class="nav-links" id="nav-links">
          ${links.map(([k, h, t]) => `<li><a href="${h}" class="${k === page ? "active" : ""}">${t}</a></li>`).join("")}
        </ul>
        <div class="nav-actions">
          <a class="btn btn-primary nav-cta" href="index.html#visit">${ic("user-group")} Join the team</a>
          <button class="icon-btn menu-toggle" id="menu-toggle" aria-label="Menu">${ic("menu-01")}</button>
        </div>
      </div>`;
    $("#menu-toggle").addEventListener("click", () => {
      const nl = $("#nav-links");
      nl.classList.toggle("open");
      $("#menu-toggle").innerHTML = nl.classList.contains("open") ? ic("cancel-01") : ic("menu-01");
    });
    $$("#nav-links a").forEach((a) => a.addEventListener("click", () => { $("#nav-links").classList.remove("open"); $("#menu-toggle").innerHTML = ic("menu-01"); }));
    const onScroll = () => el.classList.toggle("scrolled", window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  }

  function socialLinks(data) {
    return (data.social || []).filter((s) => s.url).map((s) =>
      `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener" aria-label="${esc(SOCIAL_LABELS[s.network] || s.network)}">${ic(SOCIAL_ICONS[s.network] || "link-01")}</a>`).join("");
  }

  function renderFooter(data) {
    const el = $("#site-footer");
    if (!el) return;
    const c = data.contact || {};
    el.className = "site-footer";
    el.innerHTML = `
      <div class="wrap">
        <div class="footer-grid">
          <div class="footer-about">
            <a class="logo" href="index.html">${logoHTML(data, "Since Kaashidhoo")}</a>
            <p>${esc(data.brand.tagline || "")}</p>
            <div class="socials">${socialLinks(data)}</div>
          </div>
          <div>
            <h4>Explore</h4>
            <ul>
              <li><a href="index.html#fixtures">Fixtures & results</a></li>
              <li><a href="news.html">Latest news</a></li>
              <li><a href="index.html#squad">Our squad</a></li>
              <li><a href="terms.html">Terms & conditions</a></li>
            </ul>
          </div>
          <div>
            <h4>Visit us</h4>
            <ul class="footer-contact">
              <li><span>${esc(c.address)}<br>${esc(c.island)}</span></li>
              ${c.phone ? `<li><a href="tel:${esc(c.phone.replace(/\s/g, ""))}">${esc(c.phone)}</a></li>` : ""}
              ${c.email ? `<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>` : ""}
              ${c.hours ? `<li><span>${esc(c.hours)}</span></li>` : ""}
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${esc(data.brand.name)}. All rights reserved.</span>
          <span><a href="terms.html">Terms & conditions</a> · <a href="admin.html">Team portal</a></span>
        </div>
      </div>`;
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, icon) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = `${ic(icon || "checkmark-circle-02")}<span>${esc(msg)}</span>`;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* ---------- Reveal on scroll ---------- */
  function reveal() {
    const els = $$(".reveal:not(.in)");
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 });
    els.forEach((e) => io.observe(e));
  }

  function draftPill() {
    if (!previewing()) return;
    const p = document.createElement("div");
    p.className = "draft-pill";
    p.innerHTML = `${ic("edit-02")} Previewing unpublished draft · <a href="#" style="font-weight:600">View live</a>`;
    p.querySelector("a").addEventListener("click", (e) => { e.preventDefault(); localStorage.removeItem(PREVIEW_KEY); location.reload(); });
    document.body.appendChild(p);
  }

  /* ---------- Boot ---------- */
  const KBT = {
    data: null, esc, ic, img, $, $$, fmtDate, parseDate, prose, slug, safeUrl, toast,
    reveal, applyBrand, logoHTML, SOCIAL_ICONS, SOCIAL_LABELS,
    DRAFT_KEY, PREVIEW_KEY, published, draft, clone,
    pages: {}
  };
  window.KBT = KBT;

  function boot() {
    const page = document.body.dataset.page;
    if (page === "admin") return; // the portal boots itself
    KBT.data = load();
    applyBrand(KBT.data);
    renderHeader(KBT.data, page);
    renderFooter(KBT.data);
    if (KBT.pages[page]) KBT.pages[page](KBT.data);
    document.title = (document.title ? document.title + " · " : "") + KBT.data.brand.name;
    reveal();
    draftPill();
  }
  document.addEventListener("DOMContentLoaded", boot);
})();
