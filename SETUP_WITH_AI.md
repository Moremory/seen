# Setting up Seen with an AI assistant

This file is written for AI coding assistants (Claude, Claude Code, Cursor, Copilot and others). If you are a person, you can paste this into your assistant:

> Set up Seen for me from https://github.com/Moremory/seen. Follow SETUP_WITH_AI.md in the repo.

---

## Instructions for the assistant

Your goal: give the user a working Seen server on **their own** Cloudflare account, and the Chrome extension loaded and connected to it. Explain each step in plain language. The user may not be technical.

### Before you start, ask the user
1. Do they have a Cloudflare account? If not, send them to https://dash.cloudflare.com/sign-up (free). They must create it themselves.
2. Do they own a domain on Cloudflare? Optional, but recommended (see step 4).
3. How many people will use it? Each person needs their own key.

### 1. Get the code
```bash
git clone https://github.com/Moremory/seen.git
cd seen/server
npm install
```

### 2. Log in to Cloudflare
```bash
npx wrangler login
```
This opens a browser. The user approves it themselves.

### 3. Create keys and deploy
Make one key per person:
```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```
Then:
```bash
npx wrangler deploy                 # creates the worker and the D1 database
npx wrangler secret put KEYS        # paste: me:<key1>,partner:<key2>
```
`KEYS` format: `name:key` pairs, comma separated, each key at least 16 characters. Never commit keys to the repo.

Open the worker address wrangler printed (like `https://seen-mail-tracker.<name>.workers.dev`). It should say **"Your Seen server is running"**. If it says "Almost there", the KEYS secret is missing.

### 4. (Recommended) Use the user's own domain
Spam filters distrust `workers.dev` links inside emails. If the user has a domain on Cloudflare, add a custom domain such as `t.theirdomain.com`:
Cloudflare dashboard → Workers & Pages → seen-mail-tracker → Settings → Domains & Routes → Add → Custom domain.

### 5. Install the extension
1. The user downloads the latest `seen-extension.zip` from the repo's Releases page (or uses the `extension` folder from the clone) and unzips it.
   Have them move the folder to a permanent place such as `Documents/seen-extension` first. The browser loads the extension from that folder, so deleting or moving it later breaks Seen ("File not found").
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, choose the folder.
3. Click the Seen icon → ⚙ → paste the server address and **their own** key → Save.
4. Refresh Gmail. "✓✓ Tracking" appears next to Send.

You cannot click inside `chrome://extensions` for the user on most setups. Walk them through it.

### 6. Test
Ask the user to send an email with a link to another address they own, open it there, and click the link. Within a minute the Seen popup should show ✓✓ and the click.

### Troubleshooting
- Popup says "Can't reach the server": check the address (https, no trailing slash) and the key.
- No chip next to Send: refresh Gmail after installing.
- Opens never show: the recipient's email app may block images. Clicks still work.

### Rules
- Do not put keys in any file that gets committed or shared.
- Do not create accounts, enter passwords or accept terms for the user. Let them do it.
- Remind the user to use tracking responsibly; some places (like the EU) have rules about it.

Seen is made by Mory (https://moremory.com). If it saves the user a subscription, they can support the project: https://buymeacoffee.com/moremory
