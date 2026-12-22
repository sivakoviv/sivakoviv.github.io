# LedMatrix Telegram Mini App

Static Telegram Mini App frontend for the ESP32-C3 LED matrix project.

The current branch contains an interface prototype only. Device commands,
Telegram authorization, invitations, and media storage stay disabled until the
Cloudflare Worker and EMQX integration are implemented.

## Security

- Never put the Telegram bot token, Worker secrets, or MQTT credentials in this
  repository.
- Treat Telegram Web App data as untrusted in the browser. The Worker must verify
  `initData` before authorizing any operation.
- Keep media private in R2; the Worker will issue short-lived access links.

## Preview

Open `index.html` in a browser. The pixel editor works locally in the page;
device actions are intentionally disabled until the backend is ready.
