---
name: security-check
description: Audit nhutnqShareFiles against its LAN-only privacy promise and file-server security rules. Use before a release, after changing anything in src/main/server/, or when the user asks "is it safe / private?".
---

# LAN-only & file-server security check

Run every check. Report each as PASS / FAIL / NOT RUN with evidence (command output or `file:line`).

## 1. No outbound network

```bash
grep -rnE "https?://" src/ | grep -vE "localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.|10\.|lan-only-check: ignore"
grep -rnE "sentry|analytics|posthog|mixpanel|firebase|autoUpdater|electron-updater" src/ package.json
```

Both should print nothing. Also review `package.json` dependencies for anything that phones home.

## 2. Automated tests

`npm test` passes, and `test/server/` covers traversal, private-IP guard, Host guard and the upload limit (see `.claude/rules/file-server-security.md`).

## 3. Live probes (server running on port P against a temp share)

| Probe                                                                | Expected                                                                   |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `curl --path-as-is http://127.0.0.1:P/s/<id>/../../Windows/win.ini`  | 403/404, no content                                                        |
| `curl http://127.0.0.1:P/s/<id>/%2e%2e%2f%2e%2e%2fsecret`            | 403/404                                                                    |
| `curl -H "Host: evil.example" http://127.0.0.1:P/`                   | 403                                                                        |
| `curl -X DELETE http://127.0.0.1:P/`                                 | 405                                                                        |
| upload with `X-File-Size: 5242880001`                                | 413 before the body is read                                                |
| upload with `Content-Length` > 20 × 5000 MB + 1 MiB (`104858648577`) | 413 before the body is read                                                |
| upload a file body over 5000 MB                                      | 413, connection closed, no `.part` file left                               |
| `curl -sI http://127.0.0.1:P/`                                       | has CSP, nosniff and no-referrer headers, no `Access-Control-Allow-Origin` |

## 4. Electron hardening

`grep -rn "nodeIntegration\|contextIsolation\|sandbox\|webSecurity" src/main`: nodeIntegration false, contextIsolation true, sandbox true. Navigation is blocked, and the preload doesn't expose `ipcRenderer`.

## 5. Summary

List failures first with a suggested fix. Don't fix anything unless the user asks.
