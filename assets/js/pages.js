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
  /* ---------- Match schedule ---------- */
  function initials(name) {
    const words = String(name || "").replace(/\b(team|bashi|club|council|sports)\b/gi, "").trim().split(/\s+/).filter(Boolean);
    const w = words.length ? words : String(name || "?").split(/\s+/);
    if (w.length > 1) return (w[0][0] + w[1][0]).toUpperCase();
    const c = w[0].slice(1).match(/[^aeiou\W\d]/i);
    return (w[0][0] + (c ? c[0] : w[0][1] || "")).toUpperCase();
  }
  function fmt12(t) {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
  }
  function matchState(m) {
    if (m.status === "result") return { key: "ft", label: "Full time" };
    const start = parseDate(m.date, m.time), end = m.endTime ? parseDate(m.date, m.endTime) : new Date(start.getTime() + 3600e3), now = new Date();
    if (now >= start && now <= end) return { key: "live", label: "Live now" };
    if (now > end) return { key: "done", label: "Played" };
    if (start.toDateString() === now.toDateString()) return { key: "today", label: "Today" };
    const days = Math.ceil((new Date(start.toDateString()) - new Date(now.toDateString())) / 864e5);
    return { key: "soon", label: days === 1 ? "Tomorrow" : `In ${days} days` };
  }
  function icsFor(m, d) {
    // Maldives time (UTC+5)
    const toUtc = (t) => new Date(`${m.date}T${t}:00+05:00`).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const end = m.endTime || (() => { const [h, mi] = m.time.split(":").map(Number); return `${String(h + 1).padStart(2, "0")}:${String(mi).padStart(2, "0")}`; })();
    const ours = d.brand.name, title = m.weAreAway ? `${m.opponent} vs ${ours}` : `${ours} vs ${m.opponent}`;
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//KBT//Schedule//EN", "BEGIN:VEVENT",
      `UID:${m.id || m.date + m.time}@kaashidhoobashi.live`, `DTSTAMP:${toUtc("00:00")}`, `DTSTART:${toUtc(m.time)}`, `DTEND:${toUtc(end)}`,
      `SUMMARY:${title}`, `LOCATION:${m.venue || ""}`, `DESCRIPTION:${[m.competition, m.stage, m.label].filter(Boolean).join(" · ")}`, "END:VEVENT", "END:VCALENDAR"];
    return "data:text/calendar;charset=utf-8," + encodeURIComponent(lines.join("\r\n"));
  }
  function crest(name, ours, d) {
    if (ours && d.brand.logo) return `<span class="crest ours"><img src="${esc(d.brand.logo)}" alt=""></span>`;
    return `<span class="crest${ours ? " ours" : ""}">${esc(ours ? (d.brand.shortName || initials(name)) : initials(name))}</span>`;
  }
  function renderSchedule(d) {
    const el = $("#schedule"); if (!el) return;
    const all = [...(d.matches || [])].sort((a, b) => parseDate(a.date, a.time) - parseDate(b.date, b.time));
    if (!all.length) { el.remove(); return; }
    const nextId = (upcoming(d)[0] || {}).id;
    const comp = all[0].competition, stage = all[0].stage, venues = [...new Set(all.map((m) => m.venue).filter(Boolean))];
    el.innerHTML = `
      <div class="wrap">
        <div class="section-head reveal">
          <div><span class="kicker">${esc([comp, stage].filter(Boolean).join(" · ") || "Fixtures")}</span><h2>Match schedule</h2></div>
          ${venues.length === 1 ? `<span class="venue-chip">${ic("location-01")} ${esc(venues[0])}</span>` : ""}
        </div>
        <div class="schedule">
          ${all.map((m, i) => {
            const st = matchState(m), dt = parseDate(m.date, m.time), ours = d.brand.name;
            const left = m.weAreAway ? [m.opponent, false] : [ours, true], right = m.weAreAway ? [ours, true] : [m.opponent, false];
            return `
            <article class="fx-card reveal${m.id === nextId ? " is-next" : ""} st-${st.key}" style="transition-delay:${i * 80}ms">
              <div class="fx-top">
                <span class="fx-no">${esc(m.label || `Match ${i + 1}`)}</span>
                <span class="fx-state">${st.key === "live" ? '<span class="live-dot"></span>' : ""}${m.id === nextId && st.key !== "live" ? "Next match · " : ""}${esc(st.label)}</span>
              </div>
              <div class="fx-teams">
                <div class="fx-team${left[1] ? " us" : ""}">${crest(left[0], left[1], d)}<b>${esc(left[0])}</b></div>
                <div class="fx-vs">${m.status === "result" && m.score ? `<span class="fx-score">${esc(m.score)}</span>` : "VS"}</div>
                <div class="fx-team${right[1] ? " us" : ""}">${crest(right[0], right[1], d)}<b>${esc(right[0])}</b></div>
              </div>
              <div class="fx-foot">
                <div class="fx-date"><b>${isNaN(dt) ? "–" : dt.getDate()}</b><span>${isNaN(dt) ? "" : dt.toLocaleDateString("en-GB", { month: "short" })}</span></div>
                <div class="fx-meta">
                  <span>${ic("calendar-03")} ${isNaN(dt) ? esc(m.date) : dt.toLocaleDateString("en-GB", { weekday: "long" })}</span>
                  <span>${ic("clock-01")} ${esc(fmt12(m.time))}${m.endTime ? ` – ${esc(fmt12(m.endTime))}` : ""}</span>
                </div>
                ${m.status !== "result" ? `<a class="fx-cal" href="${icsFor(m, d)}" download="${esc((m.label || "match").replace(/\s+/g, "-").toLowerCase())}.ics" title="Add to calendar" aria-label="Add to calendar">${ic("calendar-03")}<span>Add</span></a>` : ""}
              </div>
            </article>`;
          }).join("")}
        </div>
      </div>`;
  }
  /* =========================================================
     HOME
     ========================================================= */
  K.pages.home = function (d) {
    // Hero
    const next = upcoming(d)[0];
    const all = d.matches || [];
    const comp = next ? [next.competition, next.stage].filter(Boolean).join(" · ") : (all[0] ? [all[0].competition, all[0].stage].filter(Boolean).join(" · ") : "");
    const fb = (d.social || []).find((s) => s.network === "facebook" && s.url) || {};
    const words = String(d.brand.name || "").split(" ");
    const head = words.length > 2 ? `${esc(words[0])}<span>${esc(words.slice(1).join(" "))}</span>` : esc(d.brand.name);
    const squadN = (d.players || []).filter((p) => !/coach/i.test(p.role)).length;
    $("#hero").innerHTML = `
      <div class="hero-bg" aria-hidden="true">
        <svg viewBox="0 0 1440 600" preserveAspectRatio="none"><path class="w1" d="M0 600 C 420 520 760 470 1060 260 C 1230 140 1340 60 1440 0 L1440 600Z"/><path class="w2" d="M380 600 C 760 560 1040 470 1220 330 C 1320 250 1390 170 1440 110 L1440 600Z"/><path class="w3" d="M820 600 C 1080 570 1280 500 1440 380 L1440 600Z"/></svg>
        <span class="ball b1"></span><span class="ball b2"></span>
      </div>
      <div class="wrap hero-grid">
        <div class="hero-copy">
          ${comp ? `<span class="hero-pill"><span class="pulse"></span>${esc(comp)}</span>` : ""}
          <h1>${head}</h1>
          <p class="hero-tag">${esc(d.brand.tagline || "")}</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="#schedule">${ic("calendar-03")} Match schedule</a>
            ${fb.url ? `<a class="btn btn-ghost btn-lg" href="${esc(safeUrl(fb.url))}" target="_blank" rel="noopener">${ic("facebook-01")} Follow on Facebook</a>` : ""}
          </div>
          <div class="hero-facts">
            <div><b>${all.length}</b><span>Cup matches</span></div>
            ${next && next.stage ? `<div><b>${esc(next.stage.replace(/^group\s*/i, ""))}</b><span>Group</span></div>` : ""}
            ${squadN ? `<div><b>${squadN}</b><span>Players</span></div>` : ""}
          </div>
        </div>
        <div class="hero-art">
          <div class="crest-orb"><span class="ring"></span><img src="${esc(d.brand.logo)}" alt="${esc(d.brand.name)} crest" fetchpriority="high"></div>
          ${next ? `
          <div class="next-card">
            <span class="nc-label">Next match · ${esc(fmtDate(next.date, { weekday: "short", day: "numeric", month: "short" }))} · ${esc(fmt12(next.time))}</span>
            <b class="nc-vs">vs ${esc(next.opponent)}</b>
            <span class="nc-venue">${ic("location-01")} ${esc(next.venue)}</span>
            <div class="countdown" id="countdown" data-t="${parseDate(next.date, next.time).getTime()}"></div>
          </div>` : ""}
        </div>
      </div>`;
    startCountdown();

    // Ticker
    const tk = $("#ticker");
    if (tk) {
      const items = [d.brand.name, d.brand.tagline, ...all.map((m) => `${fmtDate(m.date, { day: "numeric", month: "short" })} · vs ${m.opponent}`), d.contact && d.contact.island].filter(Boolean);
      const row = items.map((t) => `<span>${esc(t)}</span><i class="tk-dot"></i>`).join("");
      tk.innerHTML = `<div class="ticker-track">${row}${row}</div>`;
    }

    // Match schedule (every fixture)
    renderSchedule(d);
    // Latest news
    const newsEl = $("#news");
    if (newsEl) {
      const latest = [...(d.news || [])].sort((x, y) => (y.date > x.date ? 1 : -1)).slice(0, 3);
      if (latest.length) newsEl.innerHTML = `
        <div class="wrap">
          <div class="section-head reveal"><div><span class="kicker">Club news</span><h2>Latest news</h2></div><a class="link-arrow" href="news.html">All news ${ic("arrow-right-01")}</a></div>
          <div class="grid grid-3">${latest.map(newsCard).join("")}</div>
        </div>`;
      else newsEl.remove();
    }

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
            <div class="ph${p.photo ? "" : " no-photo"}">${p.photo ? img(p.photo, p.name) : `<span class="ph-court"></span><span class="ph-init">${esc(initials(p.name))}</span>`}${p.number ? `<span class="num">${esc(p.number)}</span>` : ""}</div>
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
