# LedMatrix Telegram Mini App

Telegram Mini App frontend for the ESP32-C3 LED matrix project.

Telegram authorization and administrator invitations use the Cloudflare Worker.
Device commands and media storage remain disabled until the EMQX and R2 stages.

## Security

- Never put the Telegram bot token, Worker secrets, or MQTT credentials in this
  repository.
- Treat Telegram Web App data as untrusted in the browser. The Worker must verify
  `initData` before authorizing any operation.
- The access token stays in page memory and is never written to browser storage.
- Keep media private in R2; the Worker will issue short-lived access links.

## Preview

Open `index.html` in a browser for a visual preview. Authentication requires
opening the published page inside Telegram. Device actions remain intentionally
disabled until the MQTT device-control stage.
