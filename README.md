# ETERIA Landing

Public landing page for ETERIA Minecraft server. Deployed via Render static site from `nazarmilkus1-ai/eteria-site` (`main`).

## Pages

- `index.html` — main landing (hero, about stats, features, start steps, UGC gallery, referral/cross-play, platforms, news teasers, rules, FAQ, final CTA).
- `guide.html` — beginner guide (application flow, mandatory Telegram chat, Minecraft linking, spawn tour, rules, rewards, voice chat).
- `news.html` — server news feed with a sticky table of contents on desktop and a vertical card list on smaller screens.
- `tiktok-callback.html` — noindex OAuth callback page for the owner's TikTok autopost connection (shows the code/state from the redirect URL; never posts data anywhere).

## Design system (January 2027 redesign)

- Background `#060608` with an animated topographic contour backdrop: `assets/topographic.js` draws larger, calmer marching-squares contours over drifting soft peaks on a fixed `#topo` canvas, in the logo palette (pink `#ff5c93`, violet `#b784ff`, blue `#8ec5ff`). The contour scale is based on `sqrt(width * height)` so mobile, tablet and desktop all show broad lines with generous spacing. Edge crossings are derived from the marching-squares corner bitmask (bottom edge included), and saddle cells use the same centre-above tie-breaker in drawing and line tracing, so contours never jump to the canvas edge or intersect themselves. The logical field is anchored to the top-left and sized from the viewport height plus the screen height, and it is rebuilt only when the width changes or the height jumps substantially, so mobile browser-bar URL changes do not shift the lines. On fine-pointer devices the single contour nearest to the pointer is traced end to end and redrawn thicker with the logo gradient, while neighbouring lines stay unchanged. Touch pointers are intentionally not tracked, so phones and tablets never show the thick highlight line. Canvas 2D, zero dependencies, 30 fps cap, DPR capped at 1.5, lines ease in on load, animation pauses in hidden tabs, and a single static frame is rendered for `prefers-reduced-motion`, save-data or low-memory devices.
- Opaque near-black cards (`.panel`) with a crisp 1px logo-gradient border (border-box gradient). No blur, glow, shadows, neon or filters on the background, cards, buttons or text. The header is a single clean opaque `#060608` bar with a hairline bottom border; `backdrop-filter` is not used anywhere.
- Typography: self-hosted `Unbounded` (variable 500–900, display) and `Golos Text` (variable 400–700, body), cyrillic + latin woff2 subsets with OFL licences. The faces are embedded as data URIs in `assets/fonts.css` (generated from the source files in `assets/fonts/`), so the published site needs no font binaries or extra build step. Fallback stack covers glyphs outside the subsets. Key words use `.grad-text` (logo gradient, clipped to text).
- Buttons: primary `.btn` is filled edge to edge with the logo gradient (full-width pink to violet to blue, no border or stray edge stripe) and bold dark text; `.btn-quiet` is a dark fill with gradient border and bold white text. Desktop fine-pointer users get a crisp 1px gradient crosshair `.cursor`; it is disabled on touch and reduced motion.
- Custom title screen (`.intro`, home page only, CSS animation ~1.4 s, skipped for reduced motion) and custom scrollbar. No extra progress bars or fixed scroll rails. The home-page menu marks the section currently under the header with `aria-current="location"`; hover dashes apply only to fine pointers so a touch tap never leaves a stale dash behind.
- FAQ items use native `<details>`; opening and closing animates height and opacity in `site.js` and toggles instantly for `prefers-reduced-motion`. The mandatory-chat step is marked by a quiet neutral chip instead of a loud gradient badge.
- Shared assets live in `assets/`:
  - `assets/fonts.css` — generated `@font-face` rules with Unbounded and Golos Text embedded as base64 woff2 data URIs.
  - `assets/site.css` — design tokens, components and responsive layouts.
  - `assets/topographic.js` — animated contour background described above.
  - `assets/site.js` — mobile/tablet nav drawer with scrim, focus trap and Escape, home-page navigation spy (`aria-current="location"`), animated FAQ disclosures, reveal-on-scroll (content stays visible without JS), news TOC highlighting, desktop gradient crosshair, `window.eteriaTrack` click hooks.
  - `assets/fonts/` — SIL OFL licence texts (`OFL-*.txt`) and the woff2 source subsets that `assets/fonts.css` was generated from; the woff2 files are not requested directly at runtime and the published repo needs only the licence texts.
- Responsive formats are distinct, not just scaled:
  - phone `< 768px`: full-screen navigation sheet below the header with the action button right under the links (no large empty gap), single-column vertical card stacks for features/UGC/news (no inner horizontal scrollers), vertical timeline for steps, stacked hero with QR quick-entry card, no fixed bottom bar.
  - tablet `768–1199px`: full-height right nav sheet flush under the header with a hairline left divider, two-column grids, hero card below the copy.
  - desktop `>= 1200px`: inline header nav, multi-column grids, split hero, two-column FAQ.
  - `prefers-reduced-motion` disables the title screen, reveal transitions, crosshair, FAQ height animation and background animation.
- `assets/icon.jpg` is the logo/palette source, `assets/qr-site.png` is the QR shown in the hero card, and `assets/og-preview.webp` is the 1200×630 link preview. In GitHub the binary image assets live as `assets/icon.jpg.b64`, `assets/og-preview.webp.b64` and `assets/qr-site.png.b64`; Render's build command decodes those three files and removes the top-level `assets/*.b64` copies, so update the matching `.b64` copy when changing an image. Fonts need no `.b64` files because they are embedded in `assets/fonts.css`.

## Public copy rules

Public texts never contain the server IP/ports: only the Telegram bot `@eteria_server_bot`, the public channel `@eteria_server`, the landing URL `eteria-site.onrender.com`, and TikTok `@eteria.server` are referenced. Never publish group invite links, queue/state data, tokens or env details.

Onboarding copy must match the bot gate: after an application is approved, the player has to join the mandatory Telegram chat `ETERIA` (the bot sends a personal invite link if needed). Only after joining the chat does the bot send the server address, Minecraft link button and full guide. Players outside the chat have no server access, and leaving the chat pauses access until they return. Keep `index.html`, `guide.html`, `news.html` (update notes on historical posts), FAQ JSON-LD and HowTo JSON-LD consistent with this flow.

UI copy uses plain Cyrillic labels for bot buttons (for example «Подать заявку», «Отмена», «Прислать клип/скрин», «На паузу»); no emoji are used anywhere, including JSON-LD and meta tags.

## SEO / static files

- Keep canonical/OG/Twitter meta, `theme-color` `#060608`, `site.webmanifest` (`#060608` background/theme), JSON-LD (`FAQPage` on the landing + `HowTo` on the guide + `CollectionPage` on news), `sitemap.xml`, `robots.txt`, `_headers`, and the noindex `tiktok-callback.html` intact.
- FAQ visible `<details>` text on `index.html` must match the `FAQPage` JSON-LD questions and answers 1:1 (HTML entities like `&lt;` decode to the plain characters used in JSON).
- Style/script links use a `?v=20270102` query so updates bypass browser and CDN caches; bump the query when those assets change. Render does not read Netlify-style `_headers` files (custom headers and caching rules are set in the Render Dashboard), so `_headers` is kept only for hosts that support it. The callback page also sets `noindex, nofollow` and `no-referrer` via meta tags.
- Binary image assets in the GitHub repo are stored as top-level `assets/*.b64` text files; the local source tree keeps decoded files. Render build command: `base64 -d assets/icon.jpg.b64 > assets/icon.jpg && base64 -d assets/og-preview.webp.b64 > assets/og-preview.webp && base64 -d assets/qr-site.png.b64 > assets/qr-site.png && rm assets/*.b64`, then publish the repository root. Regenerate `assets/fonts.css` from `assets/fonts/*.woff2` if the font files change.

Analytics hooks (`window.eteriaTrack` / `dataLayer`) are ready for Yandex.Metrika or Google Analytics once the owner adds a counter ID.

Source of truth: `/home/opc/.config/opencode/eteria-landing` on the server.
