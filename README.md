# ETERIA Landing

Public landing page for ETERIA Minecraft server. Deployed via Render static site from `nazarmilkus1-ai/eteria-site` (`main`).

## Pages

- `index.html` — main landing (features, UGC gallery, news teasers, rules, FAQ, CTA).
- `guide.html` — beginner guide (join flow, commands, rules, rewards, voice chat).
- `news.html` — server news feed with sticky table of contents on desktop and horizontal chips on smaller screens.
- `tiktok-callback.html` — noindex OAuth callback page for the owner's TikTok autopost connection (shows the code/state from the redirect URL; never posts data anywhere).

## Design system (January 2027 redesign)

- Pure black canvas (`#000`), fixed white grid layer (`body::before`), and an animated WebGL backdrop of slowly appearing, fading and drifting metaball bubbles in the logo palette (red/pink → violet → blue).
- Opaque black cards (`.glow-card`) sit above the background: the grid and bubbles never show through them. Each card has a gradient border plus a blurred multi-colour glow; key phrases are highlighted in red/violet/blue (`.hl-*`, `.grad-text`).
- Shared assets live in `assets/`:
  - `assets/site.css` — design tokens, components and responsive layouts.
  - `assets/background.js` — adapted FluidGlow shader (see attribution below). Capped DPR/frame rate, pauses in hidden tabs, static frame for `prefers-reduced-motion`, black fallback if WebGL is unavailable.
  - `assets/site.js` — mobile menu, scroll progress, reveal-on-scroll (content stays visible without JS), mobile CTA bar auto-hide, news TOC highlighting, `window.eteriaTrack` click hooks.
  - `assets/FLUIDGLOW-LICENSE.txt` — MIT licence of the original shader.
- Responsive formats are distinct, not just scaled: desktop (two-column hero, 3-column grids, sticky news TOC), tablet ≤1024 px (hamburger menu, single-column hero with bento fact/QR card, 2-column grids, horizontal news chips), phone ≤760 px (horizontal swipe strips for features/UGC/news, vertical gradient timeline for steps, fixed bottom CTA bar, stacked single-column CTA); extra 400 px breakpoint for narrow phones.
- `assets/og-preview.webp` — 1200×630 link preview refreshed to the black/grid/logo-gradient style. In GitHub the binary lives as `assets/og-preview.webp.b64`; Render's build command decodes `assets/*.b64` into the published files, so update the `.b64` copy when changing the image.

### FluidGlow attribution

`assets/background.js` is adapted from **FluidGlow** by Stéphane Drozdz (MIT):
https://github.com/stephanezdz/fluidglow

The MIT licence text is kept in `assets/FLUIDGLOW-LICENSE.txt`, and the header comment in `assets/background.js` lists the ETERIA changes (fixed logo palette instead of the hue wheel, six bubbles with fade-in/out life cycles, outer halo, performance limits, reduced-motion handling). Keep this attribution if the shader is edited further.

## Public copy rules

Public texts never contain the server IP/ports: only the Telegram bot `@eteria_server_bot`, the public channel `@eteria_server`, the landing URL, and TikTok `@eteria.server` are referenced. Never publish group invite links, queue/state data, tokens or env details.

Onboarding copy must match the bot gate: after an application is approved, the player has to join the mandatory Telegram chat `ETERIA` (the bot sends a personal invite link if needed). Only after joining the chat does the bot send the server address, Minecraft link button and full guide. Players outside the chat have no server access, and leaving the chat pauses access until they return. Keep `index.html`, `guide.html`, `news.html` (update notes on historical posts), FAQ JSON-LD and HowTo JSON-LD consistent with this flow.

## SEO / static files

- Keep canonical/OG/Twitter meta, `theme-color` `#000000`, `site.webmanifest` (black background/theme), JSON-LD (`FAQPage` on the landing + `HowTo` on the guide + `CollectionPage` on news), `sitemap.xml`, `robots.txt`, `_headers`, and the noindex `tiktok-callback.html` intact.
- `_headers` caches `/assets/*` for one hour so style/script updates reach visitors quickly; bump query strings or wait for cache expiry after redesigns.
- Binary assets in the GitHub repo are stored as `assets/*.b64`; the local source tree keeps decoded files. Render build: decode every `assets/*.b64` to its filename without `.b64`, then publish the repository root.

Analytics hooks (`window.eteriaTrack` / `dataLayer`) are ready for Yandex.Metrika or Google Analytics once the owner adds a counter ID.

Source of truth: `/home/opc/.config/opencode/eteria-landing` on the server.
