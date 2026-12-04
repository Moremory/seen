# Seen

Free, self-hosted read receipts for Gmail: a Chrome extension (`extension/`) and a Cloudflare Worker + D1 server (`server/`).

If the user wants to install or set up Seen, follow `SETUP_WITH_AI.md` step by step.

- Extension: Manifest V3, plain JavaScript, no build step. Gmail DOM selectors live in `extension/content.js`.
- Server: `server/worker.js`, config in `server/wrangler.jsonc`, keys in the `KEYS` secret (`name:key,name:key`).
- Never commit keys.

Made by Mory · https://moremory.com
