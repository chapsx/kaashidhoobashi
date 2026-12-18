/* =========================================================
   Kaashidhoo Bashi Team — shared site engine
   Loads content, applies brand, renders header/footer,
   manages the cart + checkout (WhatsApp order).
   ========================================================= */
(function () {
  "use strict";

  const DRAFT_KEY = "kbt_draft_v1";
  const PREVIEW_KEY = "kbt_preview";
  const CART_KEY = "kbt_cart_v1";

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

  function money(n, data) {
    const cur = (data && data.checkout && data.checkout.currency) || "MVR";
    const v = Number(n) || 0;
    return `${esc(cur)} ${v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  }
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
      ["shop", "shop.html", "Store"],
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
          <button class="icon-btn" id="cart-btn" aria-label="Open cart">${ic("shopping-bag-01")}<span class="cart-count" id="cart-count"></span></button>
          <a class="btn btn-primary nav-cta" href="shop.html">${ic("store-01")} Team store</a>
          <button class="icon-btn menu-toggle" id="menu-toggle" aria-label="Menu">${ic("menu-01")}</button>
        </div>
      </div>`;
    $("#menu-toggle").addEventListener("click", () => {
      const nl = $("#nav-links");
      nl.classList.toggle("open");
      $("#menu-toggle").innerHTML = nl.classList.contains("open") ? ic("cancel-01") : ic("menu-01");
    });
    $$("#nav-links a").forEach((a) => a.addEventListener("click", () => { $("#nav-links").classList.remove("open"); $("#menu-toggle").innerHTML = ic("menu-01"); }));
    $("#cart-btn").addEventListener("click", openCart);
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
            <h4>Store categories</h4>
            <ul>${(data.categories || []).map((cat) => `<li><a href="shop.html?cat=${encodeURIComponent(cat.id)}">${ic(cat.icon || "package")}${esc(cat.name)}</a></li>`).join("")}</ul>
          </div>
          <div>
            <h4>Explore</h4>
            <ul>
              <li><a href="index.html#fixtures">${ic("calendar-03")}Fixtures & results</a></li>
              <li><a href="news.html">${ic("news")}Latest news</a></li>
              <li><a href="index.html#squad">${ic("user-group")}Our squad</a></li>
              <li><a href="terms.html">${ic("file-01")}Terms & conditions</a></li>
            </ul>
          </div>
          <div>
            <h4>Visit us</h4>
            <ul class="footer-contact">
              <li>${ic("location-01")}<span>${esc(c.address)}<br>${esc(c.island)}</span></li>
              ${c.phone ? `<li>${ic("call")}<a href="tel:${esc(c.phone.replace(/\s/g, ""))}">${esc(c.phone)}</a></li>` : ""}
              ${c.email ? `<li>${ic("mail-01")}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>` : ""}
              ${c.hours ? `<li>${ic("clock-01")}<span>${esc(c.hours)}</span></li>` : ""}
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

  /* ---------- Cart ---------- */
  function getCart() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } }
  function setCart(c) { localStorage.setItem(CART_KEY, JSON.stringify(c)); updateCartCount(); }
  function productById(id) { return (KBT.data.products || []).find((p) => p.id === id); }
  function unitPrice(p) { return p.salePrice && Number(p.salePrice) > 0 && Number(p.salePrice) < Number(p.price) ? Number(p.salePrice) : Number(p.price); }
  function cartLines() {
    return getCart().map((l) => ({ ...l, product: productById(l.id) })).filter((l) => l.product);
  }
  function addToCart(id, option, qty) {
    const p = productById(id);
    if (!p) return;
    const cart = getCart();
    const key = (l) => l.id === id && (l.option || "") === (option || "");
    const ex = cart.find(key);
    if (p.type === "digital") {
      if (ex) { toast("Already in your bag", "information-circle"); openCart(); return; }
      cart.push({ id, option: "", qty: 1 });
    } else if (ex) ex.qty += qty || 1;
    else cart.push({ id, option: option || "", qty: qty || 1 });
    setCart(cart);
    toast(`${p.name} added to bag`, "shopping-bag-01");
  }
  function updateCartCount() {
    const n = getCart().reduce((s, l) => s + l.qty, 0);
    const el = $("#cart-count");
    if (el) el.textContent = n ? n : "";
  }
  function totals() {
    const lines = cartLines();
    const sub = lines.reduce((s, l) => s + unitPrice(l.product) * l.qty, 0);
    const hasPhysical = lines.some((l) => l.product.type === "physical");
    return { lines, sub, hasPhysical };
  }

  function ensureCartShell() {
    if ($("#cart-drawer")) return;
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="overlay" id="overlay"></div>
      <aside class="drawer" id="cart-drawer" aria-label="Shopping bag">
        <div class="drawer-head"><h3>Your bag</h3><button class="icon-btn" data-close aria-label="Close">${ic("cancel-01")}</button></div>
        <div class="drawer-body" id="cart-body"></div>
        <div class="drawer-foot" id="cart-foot"></div>
      </aside>
      <div class="modal" id="checkout-modal" role="dialog" aria-modal="true">
        <div class="modal-box narrow" id="checkout-box"></div>
      </div>`;
    document.body.append(...wrap.children);
    $("#overlay").addEventListener("click", closeAll);
    $("#cart-drawer [data-close]").addEventListener("click", closeAll);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
    $("#checkout-modal").addEventListener("click", (e) => { if (e.target.id === "checkout-modal") closeAll(); });
  }
  function closeAll() {
    $$(".drawer.open, .modal.open, .overlay.open").forEach((x) => x.classList.remove("open"));
    document.body.style.overflow = "";
  }
  function openCart() {
    ensureCartShell();
    renderCart();
    $("#overlay").classList.add("open");
    $("#cart-drawer").classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function renderCart() {
    const d = KBT.data;
    const { lines, sub } = totals();
    const body = $("#cart-body"), foot = $("#cart-foot");
    if (!lines.length) {
      body.innerHTML = `<div class="empty">${ic("shopping-bag-01")}<p>Your bag is empty.</p><a class="btn btn-ghost" href="shop.html">Browse the store</a></div>`;
      foot.innerHTML = "";
      return;
    }
    body.innerHTML = lines.map((l, i) => `
      <div class="cart-item">
        <div class="thumb">${l.product.image ? img(l.product.image, l.product.name) : ic(l.product.type === "digital" ? "cloud-download" : "package")}</div>
        <div>
          <h4>${esc(l.product.name)}</h4>
          <small>${l.product.type === "digital" ? "Digital item" : "Physical item"}${l.option ? " · " + esc(l.option) : ""}</small>
          <small><b>${money(unitPrice(l.product), d)}</b></small>
          ${l.product.type === "physical" ? `<div class="qty"><button data-q="${i}" data-d="-1" aria-label="Decrease">${ic("minus-sign")}</button><span>${l.qty}</span><button data-q="${i}" data-d="1" aria-label="Increase">${ic("add-01")}</button></div>` : ""}
        </div>
        <button class="remove" data-r="${i}" aria-label="Remove">${ic("delete-02")}</button>
      </div>`).join("");
    foot.innerHTML = `
      <div class="total-row grand"><span>Subtotal</span><span>${money(sub, d)}</span></div>
      <small style="color:var(--muted)">Delivery calculated at checkout.</small>
      <button class="btn btn-primary btn-block" id="go-checkout">${ic("wallet-01")} Checkout</button>`;
    $$("[data-q]", body).forEach((b) => b.addEventListener("click", () => {
      const c = getCart(); const it = c[+b.dataset.q]; if (!it) return;
      it.qty = Math.max(1, it.qty + +b.dataset.d); setCart(c); renderCart();
    }));
    $$("[data-r]", body).forEach((b) => b.addEventListener("click", () => {
      const c = getCart(); c.splice(+b.dataset.r, 1); setCart(c); renderCart();
    }));
    $("#go-checkout").addEventListener("click", openCheckout);
  }

  function openCheckout() {
    const d = KBT.data, co = d.checkout || {};
    const { lines, sub, hasPhysical } = totals();
    if (!lines.length) return;
    $("#cart-drawer").classList.remove("open");
    const box = $("#checkout-box");
    box.innerHTML = `
      <button class="icon-btn modal-close" data-close aria-label="Close">${ic("cancel-01")}</button>
      <div style="padding:36px 32px">
        <span class="kicker">Checkout</span>
        <h2 style="font-size:1.8rem">Complete your order</h2>
        <p style="color:var(--muted)">We'll confirm your order on WhatsApp.</p>
        <form class="form" id="checkout-form">
          <div class="form-row">
            <label class="field">Full name<input class="input" name="name" required autocomplete="name"></label>
            <label class="field">Phone / WhatsApp<input class="input" name="phone" required inputmode="tel" placeholder="+960" autocomplete="tel"></label>
          </div>
          ${hasPhysical ? `
          <div class="form-row">
            <label class="field">Island & atoll<input class="input" name="island" required placeholder="e.g. Kaashidhoo, K."></label>
            <label class="field">House / address<input class="input" name="address" required></label>
          </div>
          <div class="radio-cards">
            <label class="radio-card"><input type="radio" name="zone" value="local" checked><span><b>Within Kaashidhoo</b><small>Free delivery</small></span></label>
            <label class="radio-card"><input type="radio" name="zone" value="other"><span><b>Other islands</b><small>${money(co.deliveryFee || 0, d)} flat fee — ferry/cargo times vary</small></span></label>
          </div>` : ""}
          ${lines.some((l) => l.product.type === "digital") ? `<label class="field">Email for digital delivery <span class="hint">(optional — we can also send by WhatsApp)</span><input class="input" type="email" name="email"></label>` : ""}
          <span class="kicker" style="margin:8px 0 0">Payment</span>
          <div class="radio-cards">
            <label class="radio-card"><input type="radio" name="pay" value="Bank transfer" checked><span><b>Bank transfer</b><small>${esc(co.bankName)} · ${esc(co.accountName)} · <b>${esc(co.accountNumber)}</b></small></span></label>
            ${hasPhysical && co.cashOnDelivery ? `<label class="radio-card"><input type="radio" name="pay" value="Cash on delivery"><span><b>Cash on delivery</b><small>Physical items only</small></span></label>` : ""}
          </div>
          <label class="field">Notes <span class="hint">(optional)</span><textarea class="input" name="notes" style="min-height:70px"></textarea></label>
          <div class="note">${ic("information-circle")}<span>${esc(hasPhysical ? co.deliveryNote : co.digitalNote)}</span></div>
          <div class="total-row"><span>Subtotal</span><span>${money(sub, d)}</span></div>
          ${hasPhysical ? `<div class="total-row"><span>Delivery</span><span id="ship-fee">${money(0, d)}</span></div>` : ""}
          <div class="total-row grand"><span>Total</span><span id="grand-total">${money(sub, d)}</span></div>
          <label class="field" style="flex-direction:row;gap:10px;align-items:center;font-weight:400"><input type="checkbox" required style="accent-color:var(--primary)"> I agree to the <a href="terms.html" target="_blank" style="color:var(--primary);font-weight:600">terms & conditions</a></label>
          <button class="btn btn-accent btn-block" type="submit">${ic("whatsapp")} Send order on WhatsApp</button>
        </form>
      </div>`;
    const form = $("#checkout-form");
    const recalc = () => {
      const fee = hasPhysical && form.zone && form.zone.value === "other" ? Number(co.deliveryFee || 0) : 0;
      if ($("#ship-fee")) $("#ship-fee").textContent = money(fee, d).replace(/&amp;/g, "&");
      $("#grand-total").textContent = money(sub + fee, d).replace(/&amp;/g, "&");
      return fee;
    };
    form.addEventListener("change", recalc);
    box.querySelector("[data-close]").addEventListener("click", closeAll);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const fee = recalc();
      const cur = co.currency || "MVR";
      const orderNo = "KBT-" + Date.now().toString(36).toUpperCase().slice(-6);
      const msg = [
        `*New order ${orderNo}* — ${d.brand.name}`,
        "",
        ...lines.map((l) => `• ${l.product.name}${l.option ? " (" + l.option + ")" : ""} × ${l.qty} — ${cur} ${unitPrice(l.product) * l.qty} ${l.product.type === "digital" ? "[digital]" : ""}`),
        "",
        `Subtotal: ${cur} ${sub}`,
        hasPhysical ? `Delivery: ${cur} ${fee}` : "",
        `*Total: ${cur} ${sub + fee}*`,
        "",
        `Name: ${f.name}`,
        `Phone: ${f.phone}`,
        f.island ? `Island: ${f.island}` : "",
        f.address ? `Address: ${f.address}` : "",
        f.email ? `Email: ${f.email}` : "",
        `Payment: ${f.pay}`,
        f.notes ? `Notes: ${f.notes}` : ""
      ].filter((x) => x !== "").join("\n").replace(/\n{3,}/g, "\n\n");
      const wa = String((d.contact || {}).whatsapp || "").replace(/\D/g, "");
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
      setCart([]);
      box.innerHTML = `
        <div style="padding:56px 32px;text-align:center">
          <div style="font-size:72px;color:var(--primary);margin-bottom:12px">${ic("checkmark-circle-02")}</div>
          <h2>Thank you, ${esc(f.name.split(" ")[0])}!</h2>
          <p style="color:var(--muted)">Your order <b>${orderNo}</b> was prepared in WhatsApp. Please press <b>send</b> there, and share your transfer slip if paying by bank transfer.</p>
          <button class="btn btn-primary" data-close>Done</button>
        </div>`;
      box.querySelector("[data-close]").addEventListener("click", closeAll);
    });
    $("#checkout-modal").classList.add("open");
    $("#overlay").classList.add("open");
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
    data: null, esc, ic, img, $, $$, money, fmtDate, parseDate, prose, slug, safeUrl, toast,
    addToCart, openCart, unitPrice, reveal, applyBrand, logoHTML, SOCIAL_ICONS, SOCIAL_LABELS,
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
    updateCartCount();
    if (KBT.pages[page]) KBT.pages[page](KBT.data);
    document.title = (document.title ? document.title + " · " : "") + KBT.data.brand.name;
    reveal();
    draftPill();
  }
  document.addEventListener("DOMContentLoaded", boot);
})();
