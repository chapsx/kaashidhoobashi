/* =========================================================
   Page renderers: home, shop, news, terms
   ========================================================= */
(function () {
  "use strict";
  const K = window.KBT;
  const { esc, ic, img, $, $$, money, fmtDate, parseDate, prose, safeUrl } = K;

  /* ---------- Shared product card ---------- */
  function productCard(p, d) {
    const sale = p.salePrice && Number(p.salePrice) > 0 && Number(p.salePrice) < Number(p.price);
    return `
      <article class="card product reveal" data-id="${esc(p.id)}">
        <a href="#" class="media" data-quick="${esc(p.id)}" aria-label="View ${esc(p.name)}">
          ${p.image ? img(p.image, p.name) : ""}
          <span class="media-ph" style="${p.image ? "z-index:-1" : ""}">${ic(p.type === "digital" ? "cloud-download" : "package")}</span>
          <span class="badge">${ic(p.type === "digital" ? "cloud-download" : "delivery-truck-01")} ${p.type === "digital" ? "Digital" : "Physical"}</span>
          ${sale ? `<span class="badge sale">Sale</span>` : ""}
        </a>
        <div class="body">
          <h3><a href="#" data-quick="${esc(p.id)}">${esc(p.name)}</a></h3>
          <p>${esc(categoryName(d, p.category))}</p>
          <div class="product-foot">
            <div class="price">${money(K.unitPrice(p), d)}${sale ? `<s>${money(p.price, d)}</s>` : ""}</div>
            <button class="add-btn" data-add="${esc(p.id)}" aria-label="Add ${esc(p.name)} to bag">${ic("add-01")}</button>
          </div>
        </div>
      </article>`;
  }
  function categoryName(d, id) { const c = (d.categories || []).find((c) => c.id === id); return c ? c.name : ""; }
  function optionsOf(p) { return String(p.options || "").split(",").map((s) => s.trim()).filter(Boolean); }

  function bindProductActions(root, d) {
    $$("[data-add]", root).forEach((b) => b.addEventListener("click", (e) => {
      e.preventDefault();
      const p = d.products.find((x) => x.id === b.dataset.add);
      if (p && p.type === "physical" && optionsOf(p).length) quickView(p, d); else K.addToCart(b.dataset.add, "", 1);
    }));
    $$("[data-quick]", root).forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      const p = d.products.find((x) => x.id === a.dataset.quick);
      if (p) quickView(p, d);
    }));
  }

  function quickView(p, d) {
    let m = $("#quick-modal");
    if (!m) {
      m = document.createElement("div");
      m.className = "modal"; m.id = "quick-modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true");
      m.innerHTML = `<div class="modal-box"></div>`;
      document.body.appendChild(m);
      m.addEventListener("click", (e) => { if (e.target === m) close(); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    }
    function close() { m.classList.remove("open"); document.body.style.overflow = ""; }
    const opts = optionsOf(p);
    const sale = p.salePrice && Number(p.salePrice) > 0 && Number(p.salePrice) < Number(p.price);
    let sel = opts[0] || "", qty = 1;
    const box = m.querySelector(".modal-box");
    box.innerHTML = `
      <button class="icon-btn modal-close" aria-label="Close">${ic("cancel-01")}</button>
      <div class="quick">
        <div class="media">${p.image ? img(p.image, p.name) : `<span class="media-ph">${ic("package")}</span>`}</div>
        <div class="info">
          <span class="badge ${p.type === "digital" ? "accent" : ""}" style="align-self:flex-start">${ic(p.type === "digital" ? "cloud-download" : "delivery-truck-01")} ${p.type === "digital" ? "Digital product" : "Physical product"}</span>
          <h2>${esc(p.name)}</h2>
          <div class="price" style="font-size:1.5rem">${money(K.unitPrice(p), d)}${sale ? `<s>${money(p.price, d)}</s>` : ""}</div>
          <p class="desc">${esc(p.description)}</p>
          ${opts.length ? `<div><label class="field" style="margin-bottom:8px">Choose option</label><div class="option-pills">${opts.map((o, i) => `<button type="button" class="${i ? "" : "active"}" data-opt="${esc(o)}">${esc(o)}</button>`).join("")}</div></div>` : ""}
          ${p.type === "physical" ? `<div class="qty" style="align-self:flex-start"><button data-d="-1" aria-label="Decrease">${ic("minus-sign")}</button><span id="qv-qty">1</span><button data-d="1" aria-label="Increase">${ic("add-01")}</button></div>` : ""}
          <button class="btn btn-primary btn-block" id="qv-add">${ic("shopping-bag-01")} Add to bag</button>
          <div class="note">${ic(p.type === "digital" ? "cloud-download" : "delivery-truck-01")}<span>${esc(p.type === "digital" ? d.checkout.digitalNote : d.checkout.deliveryNote)}</span></div>
        </div>
      </div>`;
    box.querySelector(".modal-close").addEventListener("click", close);
    $$("[data-opt]", box).forEach((b) => b.addEventListener("click", () => {
      $$("[data-opt]", box).forEach((x) => x.classList.remove("active")); b.classList.add("active"); sel = b.dataset.opt;
    }));
    $$(".qty [data-d]", box).forEach((b) => b.addEventListener("click", () => { qty = Math.max(1, qty + +b.dataset.d); $("#qv-qty").textContent = qty; }));
    $("#qv-add").addEventListener("click", () => { K.addToCart(p.id, sel, qty); close(); });
    m.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  /* ---------- Fixtures helpers ---------- */
  function upcoming(d) {
    const now = new Date();
    return (d.matches || []).filter((m) => m.status !== "result" && parseDate(m.date, m.time) >= new Date(now.getTime() - 3 * 3600e3))
      .sort((a, b) => parseDate(a.date, a.time) - parseDate(b.date, b.time));
  }
  function results(d) {
    return (d.matches || []).filter((m) => m.status === "result").sort((a, b) => parseDate(b.date, b.time) - parseDate(a.date, a.time));
  }
  function matchRow(m) {
    const dt = parseDate(m.date, m.time);
    const res = m.status === "result";
    const cls = /^w/i.test(m.score) ? "win" : /^l/i.test(m.score) ? "loss" : "";
    return `
      <div class="match-row">
        <div class="date-chip"><b>${isNaN(dt) ? "–" : dt.getDate()}</b><small>${isNaN(dt) ? "" : dt.toLocaleDateString("en-GB", { month: "short" })}</small></div>
        <div><h4>vs ${esc(m.opponent)}</h4><p>${esc(m.competition)} · ${esc(m.venue)}</p></div>
        ${res ? `<span class="score ${cls}">${esc(m.score)}</span>` : `<span class="badge">${esc(m.time)}</span>`}
      </div>`;
  }

  /* =========================================================
     HOME
     ========================================================= */
  K.pages.home = function (d) {
    const slides = d.hero || [];
    // Hero slider
    $("#hero").innerHTML = `
      <div class="wrap">
        <div class="slider" id="slider" aria-roledescription="carousel">
          ${slides.map((s, i) => `
            <div class="slide${i === 0 ? " active" : ""}" aria-roledescription="slide" aria-label="${i + 1} of ${slides.length}">
              ${s.image ? `<img src="${esc(s.image)}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} onerror="this.style.display='none'">` : ""}
              <div class="slide-content">
                ${s.eyebrow ? `<span class="eyebrow">${esc(s.eyebrow)}</span>` : "<span></span>"}
                <h1>${esc(s.title)}</h1>
                <p>${esc(s.text)}</p>
                <div class="slide-actions">
                  ${s.ctaLabel ? `<a class="btn btn-accent" href="${esc(safeUrl(s.ctaLink))}">${esc(s.ctaLabel)} ${ic("arrow-right-01")}</a>` : ""}
                  ${/shop\.html/.test(s.ctaLink || "") ? "" : `<a class="btn btn-light" href="shop.html">${ic("store-01")} Team store</a>`}
                </div>
              </div>
            </div>`).join("")}
          ${slides.length > 1 ? `
          <div class="slider-ui">
            <div class="dots">${slides.map((_, i) => `<button class="dot${i ? "" : " active"}" data-go="${i}" aria-label="Go to slide ${i + 1}"></button>`).join("")}</div>
            <div class="arrows"><span class="slide-counter" id="slide-counter">01 / ${String(slides.length).padStart(2, "0")}</span>
              <button id="prev" aria-label="Previous slide">${ic("arrow-left-01")}</button>
              <button id="next" aria-label="Next slide">${ic("arrow-right-01")}</button>
            </div>
          </div>` : ""}
        </div>
      </div>`;
    if (slides.length > 1) initSlider(slides.length);

    // Highlights
    $("#highlights").innerHTML = `
      <div class="wrap"><div class="highlights">
        ${(d.highlights || []).map((h) => `<div class="highlight reveal">${ic(h.icon || "star")}<h3>${esc(h.title)}</h3><p>${esc(h.text)}</p></div>`).join("")}
      </div></div>`;

    // About
    const a = d.about || {};
    const wins = results(d).filter((m) => /^w/i.test(m.score)).length;
    $("#about").innerHTML = `
      <div class="wrap about">
        <div class="about-img reveal">${img(a.image, a.title)}</div>
        <div class="reveal">
          <span class="kicker">About the team</span>
          <h2>${esc(a.title)}</h2>
          <div class="prose">${prose(a.text)}</div>
          <div class="stats">
            <div class="stat"><b>${(d.players || []).length}</b><span>Squad members</span></div>
            <div class="stat"><b>${(d.matches || []).length}</b><span>Matches this season</span></div>
            <div class="stat"><b>${wins}</b><span>Wins</span></div>
          </div>
        </div>
      </div>`;

    // Fixtures
    const next = upcoming(d)[0];
    const rest = [...upcoming(d).slice(1, 3), ...results(d).slice(0, 3)];
    $("#fixtures").innerHTML = `
      <div class="wrap">
        <div class="section-head reveal"><div><span class="kicker">Fixtures & results</span><h2>Match centre</h2></div><a class="link-arrow" href="news.html">Match reports ${ic("arrow-right-01")}</a></div>
        <div class="fixtures">
          <div class="next-match reveal">
            ${ic("tennis-ball", "bg-icon")}
            ${next ? `
              <span class="badge">${ic("calendar-03")} Next match · ${esc(next.competition)}</span>
              <div class="versus"><span class="team">${esc(d.brand.name)}</span><span class="vs">VS</span><span class="team">${esc(next.opponent)}</span></div>
              <div class="match-meta">
                <span>${ic("calendar-03")}${fmtDate(next.date, { weekday: "long", day: "numeric", month: "long" })}</span>
                <span>${ic("clock-01")}${esc(next.time)}</span>
                <span>${ic("location-01")}${esc(next.venue)}</span>
              </div>
              <div class="countdown" id="countdown" data-t="${parseDate(next.date, next.time).getTime()}"></div>`
            : `<span class="badge">${ic("calendar-03")} Next match</span><div class="versus"><span class="team">New fixtures coming soon</span></div><p style="color:rgba(255,255,255,.75)">Follow us on social media for the latest schedule.</p>`}
          </div>
          <div class="match-list">${rest.length ? rest.map(matchRow).join("") : `<div class="empty">${ic("calendar-03")}<p>No other matches yet.</p></div>`}</div>
        </div>
      </div>`;
    startCountdown();

    // News
    const news = [...(d.news || [])].sort((x, y) => (y.date > x.date ? 1 : -1)).slice(0, 3);
    $("#news").innerHTML = `
      <div class="wrap">
        <div class="section-head reveal"><div><span class="kicker">Latest</span><h2>News from the court</h2></div><a class="link-arrow" href="news.html">All news ${ic("arrow-right-01")}</a></div>
        <div class="grid grid-3">${news.map(newsCard).join("")}</div>
      </div>`;

    // Squad
    $("#squad").innerHTML = `
      <div class="wrap">
        <div class="section-head reveal"><div><span class="kicker">The squad</span><h2>Meet the team</h2></div><p>The players and coaches who carry Kaashidhoo's name onto every court.</p></div>
        <div class="players">${(d.players || []).map((p) => `
          <div class="player reveal">
            <div class="ph">${p.photo ? img(p.photo, p.name) : `<span class="ph-icon">${ic("user")}</span>`}${p.number ? `<span class="num">${esc(p.number)}</span>` : ""}</div>
            <h4>${esc(p.name)}</h4><p>${esc(p.role)}</p>
          </div>`).join("")}</div>
      </div>`;

    // Store teaser
    const feat = (d.products || []).filter((p) => p.featured).slice(0, 4);
    $("#store").innerHTML = feat.length ? `
      <div class="wrap">
        <div class="section-head reveal"><div><span class="kicker">Team store</span><h2>Wear the colours</h2></div><a class="link-arrow" href="shop.html">Shop all ${ic("arrow-right-01")}</a></div>
        <div class="grid grid-4">${feat.map((p) => productCard(p, d)).join("")}</div>
      </div>` : "";
    bindProductActions($("#store"), d);

    // Visit / map
    const c = d.contact || {};
    const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(c.mapQuery || c.island || "Kaashidhoo, Maldives")}&z=${Number(c.mapZoom) || 15}&output=embed`;
    $("#visit").innerHTML = `
      <div class="wrap">
        <div class="visit">
          <div class="visit-card reveal">
            <span class="kicker" style="color:var(--accent);margin:0">Find us</span>
            <h2>Come watch us play</h2>
            <div class="info-row">${ic("location-01")}<div><b>Our home ground</b><span>${esc(c.address)}<br>${esc(c.island)}</span></div></div>
            ${c.hours ? `<div class="info-row">${ic("clock-01")}<div><b>Training hours</b><span>${esc(c.hours)}</span></div></div>` : ""}
            ${c.phone ? `<div class="info-row">${ic("call")}<div><b>Call</b><a href="tel:${esc(c.phone.replace(/\s/g, ""))}">${esc(c.phone)}</a></div></div>` : ""}
            ${c.email ? `<div class="info-row">${ic("mail-01")}<div><b>Email</b><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div></div>` : ""}
            <a class="btn btn-accent" style="align-self:flex-start;margin-top:auto" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.mapQuery || "")}">${ic("location-01")} Get directions</a>
          </div>
          <div class="map-frame reveal"><iframe title="Map: ${esc(c.mapQuery)}" src="${esc(mapSrc)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
        </div>
      </div>`;
  };

  function newsCard(n) {
    return `
      <article class="card reveal">
        <a class="media" href="news.html?id=${encodeURIComponent(n.id)}">${img(n.image, n.title)}<span class="media-ph" style="z-index:-1">${ic("news")}</span>${n.category ? `<span class="badge">${esc(n.category)}</span>` : ""}</a>
        <div class="body">
          <div class="meta">${ic("calendar-03")} ${fmtDate(n.date)}</div>
          <h3><a href="news.html?id=${encodeURIComponent(n.id)}">${esc(n.title)}</a></h3>
          <p>${esc(n.excerpt)}</p>
        </div>
      </article>`;
  }

  function initSlider(n) {
    const slider = $("#slider");
    const slides = $$(".slide", slider), dots = $$(".dot", slider);
    const DURATION = 6000;
    slider.style.setProperty("--slide-ms", DURATION + "ms");
    let i = 0, timer;
    const go = (k) => {
      slides[i].classList.remove("active"); dots[i].classList.remove("active");
      i = (k + n) % n;
      slides[i].classList.add("active");
      // restart dot animation
      void dots[i].offsetWidth; dots[i].classList.add("active");
      const sc = $("#slide-counter"); if (sc) sc.textContent = `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
      restart();
    };
    const restart = () => { clearTimeout(timer); if (!slider.classList.contains("paused")) timer = setTimeout(() => go(i + 1), DURATION); };
    $("#next").addEventListener("click", () => go(i + 1));
    $("#prev").addEventListener("click", () => go(i - 1));
    dots.forEach((d) => d.addEventListener("click", () => go(+d.dataset.go)));
    slider.addEventListener("mouseenter", () => { slider.classList.add("paused"); clearTimeout(timer); });
    slider.addEventListener("mouseleave", () => { slider.classList.remove("paused"); dots[i].classList.remove("active"); void dots[i].offsetWidth; dots[i].classList.add("active"); restart(); });
    let x0 = null;
    slider.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener("touchend", (e) => {
      if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 45) go(i + (dx < 0 ? 1 : -1)); x0 = null;
    });
    document.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); });
    restart();
  }

  function startCountdown() {
    const el = $("#countdown"); if (!el) return;
    const t = +el.dataset.t;
    const tick = () => {
      let s = Math.max(0, Math.floor((t - Date.now()) / 1000));
      const parts = [["Days", Math.floor(s / 86400)], ["Hours", Math.floor(s % 86400 / 3600)], ["Mins", Math.floor(s % 3600 / 60)], ["Secs", s % 60]];
      el.innerHTML = s ? parts.map(([l, v]) => `<div><b>${String(v).padStart(2, "0")}</b><small>${l}</small></div>`).join("") : `<div><b>Live</b><small>Match day</small></div>`;
    };
    tick(); setInterval(tick, 1000);
  }

  /* =========================================================
     SHOP
     ========================================================= */
  K.pages.shop = function (d) {
    const params = new URLSearchParams(location.search);
    let cat = params.get("cat") || "all", type = params.get("type") || "all";
    const root = $("#shop");
    root.innerHTML = `
      <div class="toolbar">
        <div class="chips" id="cat-chips">
          <button class="chip" data-cat="all">${ic("store-01")} All</button>
          ${(d.categories || []).map((c) => `<button class="chip" data-cat="${esc(c.id)}">${ic(c.icon || "package")} ${esc(c.name)}</button>`).join("")}
        </div>
        <div class="segmented" id="type-seg">
          <button data-type="all">All</button><button data-type="physical">Physical</button><button data-type="digital">Digital</button>
        </div>
      </div>
      <div class="grid grid-4" id="product-grid"></div>`;
    const draw = () => {
      $$("#cat-chips .chip").forEach((c) => c.classList.toggle("active", c.dataset.cat === cat));
      $$("#type-seg button").forEach((b) => b.classList.toggle("active", b.dataset.type === type));
      const list = (d.products || []).filter((p) => (cat === "all" || p.category === cat) && (type === "all" || p.type === type));
      const grid = $("#product-grid");
      grid.innerHTML = list.length ? list.map((p) => productCard(p, d)).join("") : `<div class="empty" style="grid-column:1/-1">${ic("package")}<p>No products here yet.</p></div>`;
      bindProductActions(grid, d);
      K.reveal();
      const u = new URL(location.href);
      cat === "all" ? u.searchParams.delete("cat") : u.searchParams.set("cat", cat);
      type === "all" ? u.searchParams.delete("type") : u.searchParams.set("type", type);
      history.replaceState(null, "", u);
    };
    $$("#cat-chips .chip").forEach((c) => c.addEventListener("click", () => { cat = c.dataset.cat; draw(); }));
    $$("#type-seg button").forEach((b) => b.addEventListener("click", () => { type = b.dataset.type; draw(); }));
    draw();
  };

  /* =========================================================
     NEWS
     ========================================================= */
  K.pages.news = function (d) {
    const id = new URLSearchParams(location.search).get("id");
    const all = [...(d.news || [])].sort((x, y) => (y.date > x.date ? 1 : -1));
    const root = $("#news-root");
    const n = id && all.find((x) => x.id === id);
    if (n) {
      document.title = n.title;
      root.innerHTML = `
        <section class="page-hero" style="padding-bottom:0"><div class="wrap article">
          <div class="crumbs"><a href="index.html">Home</a>${ic("arrow-right-01")}<a href="news.html">News</a></div>
          <div class="meta" style="display:flex;gap:12px;align-items:center;color:var(--muted);font-size:.9rem;margin-bottom:14px">${n.category ? `<span class="badge">${esc(n.category)}</span>` : ""}${fmtDate(n.date, { day: "numeric", month: "long", year: "numeric" })}</div>
          <h1 style="font-size:clamp(2rem,4.4vw,3.2rem)">${esc(n.title)}</h1>
          <p>${esc(n.excerpt)}</p>
          ${n.image ? `<div class="cover">${img(n.image, n.title)}</div>` : ""}
          <div class="prose" style="padding-bottom:40px">${prose(n.body)}</div>
          <a class="link-arrow" href="news.html">${ic("arrow-left-01")} Back to all news</a>
        </div></section>
        <section><div class="wrap"><div class="section-head"><h2>More stories</h2></div>
          <div class="grid grid-3">${all.filter((x) => x.id !== n.id).slice(0, 3).map(newsCard).join("")}</div></div></section>`;
      return;
    }
    root.innerHTML = `
      <section class="page-hero"><div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a>${ic("arrow-right-01")}<span>News</span></div>
        <h1>News & match reports</h1><p>Results, club announcements and stories from ${esc(d.brand.name)}.</p>
      </div></section>
      <section style="padding-top:0"><div class="wrap"><div class="grid grid-3">${all.length ? all.map(newsCard).join("") : `<div class="empty" style="grid-column:1/-1">${ic("news")}<p>No news yet.</p></div>`}</div></div></section>`;
  };

  /* =========================================================
     TERMS
     ========================================================= */
  K.pages.terms = function (d) {
    const t = d.terms || {};
    const heads = (String(t.body || "").match(/^##\s+.+$/gm) || []).map((h) => h.replace(/^##\s+/, ""));
    $("#terms-root").innerHTML = `
      <section class="page-hero"><div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a>${ic("arrow-right-01")}<span>Terms & conditions</span></div>
        <h1>Terms & conditions</h1>
        <p>Last updated ${fmtDate(t.updated, { day: "numeric", month: "long", year: "numeric" })}</p>
      </div></section>
      <section style="padding-top:0"><div class="wrap terms-layout">
        <nav class="toc">${heads.map((h) => `<a href="#${K.slug(h)}">${esc(h)}</a>`).join("")}</nav>
        <div class="prose" style="max-width:760px">${prose(t.body)}</div>
      </div></section>`;
  };
})();
