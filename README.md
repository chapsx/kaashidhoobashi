# Kaashidhoo Bashi Team — website

Static website (HTML/CSS/JS, no build step) with a built-in content portal.

| Page | File |
|---|---|
| Home (slider, icon highlights, fixtures, news, squad, store, map) | `index.html` |
| Team store (physical + digital products, cart, WhatsApp checkout) | `shop.html` |
| News list / article (`news.html?id=…`) | `news.html` |
| Terms & conditions | `terms.html` |
| Content portal | `admin.html` |

All content and branding live in **`data/content.js`**, which the portal edits.

## Go live on GitHub Pages
1. Upload every file in this folder to `github.com/chapsx/kaashidhoobashi` (GitHub → *Add file → Upload files*).
2. Repo → *Settings → Pages* → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Custom domain: `www.kaashidhoobashi.live` (set by the `CNAME` file). DNS: `www` CNAME → `chapsx.github.io`; apex A records → 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153. Then tick *Enforce HTTPS*.

## Using the portal
- Open `/admin.html`. Default password: **`bashi2027`** — change it under *Password*.
- Edits save automatically as a draft in your browser. *Preview site* shows the draft on the real pages.
- *Publish* → enter a GitHub fine-grained token (repository access: this repo only; permission: *Contents — read & write*).
  The portal commits `data/content.js` and any uploaded images (`assets/uploads/`). The site updates in ~1–2 minutes.
- No GitHub? *Download content.js* and upload it to `data/` on any web host.

## Notes
- The portal password is a convenience lock, not real security. What actually protects the live site is the GitHub token, which is only stored in your browser.
- Orders are sent to the WhatsApp number in *Contact & map* with bank-transfer details. There is no online card payment yet.
- Icons: [Hugeicons](https://hugeicons.com) stroke-rounded web font. Map: Google Maps embed (no API key needed).
