/* =========================================================
   Page renderers: home, news, terms
   ========================================================= */
(function () {
  "use strict";
  const K = window.KBT;
  const { esc, ic, img, $, $$, fmtDate, parseDate, prose, safeUrl } = K;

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
    // Hero banner (no photos) + latest Facebook card
    const b = d.banner || (d.hero && d.hero[0]) || {};
    const fb = d.facebookFeed || {};
    const showFb = !!(fb.enabled && fb.url && fb.showInHero !== false);
    $("#hero").innerHTML = `
      <div class="wrap">
        <div class="banner${showFb ? " has-fb" : ""}">
          <div class="banner-deco" aria-hidden="true">${ic("tennis-ball")}</div>
          <div class="banner-content">
            ${b.eyebrow ? `<span class="eyebrow">${esc(b.eyebrow)}</span>` : ""}
            <h1>${esc(b.title)}</h1>
            ${b.text ? `<p>${esc(b.text)}</p>` : ""}
            <div class="slide-actions">
              ${b.ctaLabel ? `<a class="btn btn-accent" href="${esc(safeUrl(b.ctaLink))}">${esc(b.ctaLabel)} ${ic("arrow-right-01")}</a>` : ""}
              ${b.cta2Label ? `<a class="btn btn-light" href="${esc(safeUrl(b.cta2Link))}">${esc(b.cta2Label)}</a>` : ""}
            </div>
          </div>
          ${showFb ? `
          <aside class="hero-fb">
            <div class="hero-fb-head">
              <span class="live-dot"></span><span>Latest on Facebook</span>
              <a href="${esc(safeUrl(fb.url))}" target="_blank" rel="noopener" aria-label="Open Facebook page">${ic("arrow-up-right-01")}</a>
            </div>
            <div class="hero-fb-body"><div class="hero-fb-loading">${ic("facebook-01")}</div></div>
          </aside>` : ""}
        </div>
      </div>`;
    if (showFb) mountHeroFacebook(fb);

    // Highlights
    $("#highlights").innerHTML = `
      <div class="wrap"><div class="highlights">
        ${(d.highlights || []).map((h) => `<div class="highlight reveal">${ic(h.icon || "star")}<h3>${esc(h.title)}</h3><p>${esc(h.text)}</p></div>`).join("")}
      </div></div>`;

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

    // Facebook feed
    const fbEl = $("#facebook");
    const fbHTML = facebookFeed(d);
    if (fbEl) { if (fbHTML) fbEl.innerHTML = fbHTML; else fbEl.remove(); }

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

  // Load Facebook's Page Plugin into the hero card, sized to the card.
  function mountHeroFacebook(fb) {
    const card = $(".hero-fb"), body = $(".hero-fb-body");
    if (!card || !body) return;
    const w = Math.min(500, Math.max(180, Math.floor(body.clientWidth)));
    const h = Math.max(200, Math.floor(body.clientHeight));
    const frame = document.createElement("iframe");
    frame.title = "Latest Facebook posts";
    frame.src = "https://www.facebook.com/plugins/page.php?" + new URLSearchParams({
      href: fb.url, tabs: "timeline", width: String(w), height: String(h),
      small_header: "true", adapt_container_width: "true", hide_cover: "true", show_facepile: "false"
    }).toString();
    frame.width = w; frame.height = h;
    frame.setAttribute("scrolling", "no"); frame.setAttribute("frameborder", "0");
    frame.setAttribute("allow", "clipboard-write; encrypted-media; picture-in-picture; web-share");
    frame.addEventListener("load", () => card.classList.add("loaded"));
    body.appendChild(frame);
  }
  // Live Facebook posts via Facebook's official Page Plugin (updates automatically).
  function facebookFeed(d) {
    const fb = d.facebookFeed || {};
    if (!fb.enabled || !fb.url) return "";
    const w = Math.max(280, Math.min(500, Math.floor((document.querySelector(".wrap") || document.body).clientWidth || 500)));
    const src = "https://www.facebook.com/plugins/page.php?" + new URLSearchParams({
      href: fb.url, tabs: "timeline", width: String(w), height: "720",
      small_header: "false", adapt_container_width: "true", hide_cover: "false", show_facepile: "true"
    }).toString();
    return `
      <div class="wrap fb-feed">
        <div class="fb-intro reveal">
          <span class="kicker">${ic("facebook-01")} Facebook</span>
          <h2>${esc(fb.title || "Latest from Facebook")}</h2>
          <p>${esc(fb.text || "")}</p>
          <a class="btn btn-primary" href="${esc(safeUrl(fb.url))}" target="_blank" rel="noopener">${ic("facebook-01")} Follow us on Facebook</a>
        </div>
        <div class="fb-frame reveal">
          <iframe title="${esc(d.brand.name)} on Facebook" src="${esc(src)}" width="${w}" height="720" style="border:none;overflow:hidden" scrolling="no" frameborder="0" allowfullscreen="true" allow="clipboard-write; encrypted-media; picture-in-picture; web-share" loading="lazy"></iframe>
        </div>
      </div>`;
  }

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
        <div class="crumbs" style="margin:0"><a href="index.html">Home</a>${ic("arrow-right-01")}<span>News</span></div>
      </div></section>
      <section style="padding-top:0"><div class="wrap"><div class="grid grid-3">${all.length ? all.map(newsCard).join("") : `<div class="empty" style="grid-column:1/-1">${ic("news")}<p>No news yet.</p></div>`}</div></div></section>
      ${facebookFeed(d) ? `<section class="bg-light">${facebookFeed(d)}</section>` : ""}`;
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
