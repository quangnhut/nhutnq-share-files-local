# Code style & testing

## Style
- Plain JavaScript, CommonJS, `'use strict'`. Use JSDoc types on exported functions.
- Small modules with a single job. Pure functions where possible (e.g. `isPrivateIp`, `resolveSafePath`, `nextPort`) so they're easy to test.
- No new dependency without a reason in the PR/commit message. Prefer Node built-ins.
- User-facing strings in English, short and plain. The app name is always spelled `nhutnqShareFiles`.
- Windows-safe code: `path.join`/`path.resolve` (never string-concatenate paths), handle `\` separators and drive letters, and remember paths are case-insensitive.

## Testing
- `npm test` runs `node --test test/`. It must pass before any commit.
- Server tests start the real server on port `0` (random) against a temp dir (`fs.mkdtemp`) and send requests with `http.request`. No mocking of `http` or `fs`.
- Spoof the client IP in tests by injecting the guard's `getRemoteAddress` function, not by monkey-patching sockets.
- Electron UI is checked by hand with the steps in each plan's **Manual verification** section, or with the `run-dev` skill.

## Commits
- One feature or fix per commit. The message names the plan, e.g. `feat(upload): stream uploads with 5000 MB limit (plan 11)`.
