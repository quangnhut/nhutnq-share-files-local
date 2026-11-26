# LAN only, 100% private, no cloud

This is the product's core promise. Treat any breach as a release-blocking bug.

## The app must never make outbound requests
- No telemetry, analytics, crash reporting, auto-update, license checks or "what's new" fetches.
- No CDN scripts, web fonts, or remote images in the desktop UI **or** the browser page. Inline or bundle everything.
- No tunnelling/relay (ngrok, localtunnel, cloudflared, UPnP port mapping). The server must not be reachable from the internet.
- `guard-bash.cjs` blocks known cloud/telemetry packages; `lan-only-check.cjs` flags external URLs in `src/`.

## The server only answers the local network
- Listen on `0.0.0.0` (so phones can reach it), but **reject every request whose `req.socket.remoteAddress` isn't local** with `403`:
  - IPv4: `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`
  - IPv6: `::1`, `fe80::/10`, `fc00::/7`, and IPv4-mapped forms (`::ffff:192.168.x.x`) of the IPv4 ranges above
- **DNS-rebinding defence:** accept a `Host` header only if it's an IP literal, `localhost`, or the machine's hostname (`os.hostname()` and `<hostname>.local`). Anything else → `403`.
- Send `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a strict `Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'` on every HTML response.
- No CORS headers. Other origins must not be able to read responses.

## Data stays on the PC
- Settings are a plain JSON file in `app.getPath('userData')`. No accounts, no sync.
- Request logs (if any) stay in memory or `userData`; never include file contents.
- Uploads are written only inside a shared folder the user chose.

## Windows Firewall
When the firewall prompts on first start, the docs/UI tell the user to allow **Private networks** only, never Public.
