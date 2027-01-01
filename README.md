# ETERIA Landing

Public landing page for ETERIA Minecraft server. Deployed via Render static site.

Pages:
- `index.html` — main landing (features, UGC gallery, news teasers, rules, FAQ, CTA).
- `guide.html` — beginner guide (join flow, commands, rules, rewards, voice chat).
- `news.html` — server news feed.
- `tiktok-callback.html` — noindex OAuth callback page for the owner's TikTok autopost connection (shows the code/state from the redirect URL; never posts data anywhere).

Public texts never contain the server IP/ports: only the Telegram bot `@eteria_server_bot`, the public channel `@eteria_server`, the landing URL, and TikTok `@eteria.server` are referenced. Never publish group invite links, queue/state data, tokens or env details.

Onboarding copy must match the bot gate: after an application is approved, the player has to join the mandatory Telegram chat `ETERIA` (the bot sends a personal invite link if needed). Only after joining the chat does the bot send the server address, Minecraft link button and full guide. Players outside the chat have no server access, and leaving the chat pauses access until they return. Keep `index.html`, `guide.html`, `news.html` (update notes on historical posts), FAQ JSON-LD and HowTo JSON-LD consistent with this flow.

Analytics hooks (`window.eteriaTrack` / `dataLayer`) are ready for Yandex.Metrika or Google Analytics once the owner adds a counter ID.

Source of truth: `/home/opc/.config/opencode/eteria-landing` on the server.
