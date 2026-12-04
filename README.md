<p align="center">
  <img src="extension/icons/128.png" width="88" alt="Seen logo">
</p>

<h1 align="center">Seen: free email tracker for Gmail</h1>

<p align="center">
  <b>Know when your Gmail emails are opened and which links get clicked.</b><br>
  Free, open source and self-hosted. No subscription, no "sent with" footer, no company reading your data.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/price-free-1a73e8" alt="Free">
  <img src="https://img.shields.io/badge/self--hosted-Cloudflare-f38020" alt="Self-hosted on Cloudflare">
  <img src="https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave-supported-34a853" alt="Chrome, Edge, Brave">
  <img src="https://img.shields.io/badge/license-MIT-188038" alt="MIT license">
</p>

<p align="center">
  <a href="https://moremory.github.io/seen/"><b>Website</b></a> ·
  <a href="#-requirements">Requirements</a> ·
  <a href="#-install">Install</a> ·
  <a href="#-how-to-use">How to use</a> ·
  <a href="#-faq">FAQ</a> ·
  <a href="#-support-the-project">Support</a>
</p>

<p align="center">
  <img src="docs/gmail.png" width="720" alt="Seen read receipt inside a Gmail email: opened twice, link clicked">
</p>

---

## What is Seen?

Seen is a **Gmail email tracker** that runs on **your own free Cloudflare account**. It adds read receipts to Gmail, so you can see:

- ✓ **Sent**, not opened yet
- ✓✓ **Opened**, how many times and when
- 🔗 **Clicked**, which link and when
- 🔔 **A notification** the moment it happens

It's made for freelancers, job seekers, designers, salespeople, recruiters and anyone who sends important emails and wants to know if they landed.

### Why I built it

I'm an art director, and I send a lot of portfolio emails to studios and producers. I wanted to know if my link was actually opened. The popular email trackers want a monthly subscription, add their branding to your emails and keep your data on their servers.

So I built my own with AI, and made it free for everyone. Your server, your data.

## ✨ Features

| | |
|---|---|
| **Open tracking** | See when, and how many times, each email was opened |
| **Link click tracking** | See exactly which links were clicked |
| **Ticks in Gmail** | ✓ / ✓✓ next to your emails in the Sent list |
| **Receipt inside the email** | A small status bar above every tracked email you open |
| **Desktop notifications** | Get notified the moment an email is opened or a link is clicked |
| **Per-email switch** | One click next to Send turns tracking off for that email |
| **Ignores your own views** | Opening your own Sent copy or clicking your own links doesn't count |
| **Multi-user** | One server, a separate private key for each person |
| **No branding** | Nothing is added to your emails that the reader can see |
| **Private by design** | Data lives in your own Cloudflare database, nobody else's |

<p align="center">
  <img src="docs/compose.png" width="320" alt="Seen tracking switch next to the Gmail Send button">
  &nbsp;&nbsp;
  <img src="docs/popup.png" width="320" alt="Seen popup listing tracked emails with opens and clicks">
</p>

## 📋 Requirements

Before you start, make sure you have:

| What | Why | Cost |
|---|---|---|
| **A Gmail account** | Seen works inside Gmail on the web (gmail.com or Google Workspace) | Free |
| **Chrome, Edge, Brave or Arc on a computer** | The extension runs in desktop browsers | Free |
| **A Cloudflare account** | Your private server runs here. [Sign up](https://dash.cloudflare.com/sign-up) | Free plan is enough |
| **(Optional) Your own domain on Cloudflare** | Links like `t.yourdomain.com` look more trustworthy to spam filters than `workers.dev` | Only if you already have one |
| **(Only for Option C) Node.js 18+** | To run the setup commands yourself. [Download](https://nodejs.org) | Free |

You **don't** need to know how to code.

## 🚀 Install

Setup takes about 5 minutes. It has two parts: **1. the server** (where opens and clicks are saved) and **2. the extension** (what you see in Gmail).

### Part 1: the server. Pick one way

<details open>
<summary><b>Option A: let an AI assistant do it (easiest)</b></summary>

<br>

Open Claude (or Claude Code, Cursor, Copilot) and paste:

```
Set up Seen for me from https://github.com/Moremory/seen. Follow SETUP_WITH_AI.md in the repo.
```

It guides you through everything. You only log in to Cloudflare and click a few buttons yourself.

</details>

<details>
<summary><b>Option B: one-click deploy button</b></summary>

<br>

1. Click this button and sign in to Cloudflare:

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Moremory/seen/tree/main/server)

2. When it asks for **KEYS**, type `me:` followed by a long random password, for example `me:7f3a9c2e81b44d0fa6e5c1b9d2`.
   This is **your key**. Save it somewhere safe, you'll need it in Part 2.
   For more people: `me:key1,sam:key2`
3. When it finishes, open your new server address. It should say **"Your Seen server is running"**.

</details>

<details>
<summary><b>Option C: command line</b></summary>

<br>

```bash
git clone https://github.com/Moremory/seen.git
cd seen/server
npm install
npx wrangler login
npx wrangler deploy
npx wrangler secret put KEYS      # type: me:your-long-random-key
```

Make a strong key with:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

</details>

> 💡 **Recommended:** if you have a domain on Cloudflare, give the server a custom domain like `t.yourdomain.com`
> (Cloudflare → Workers & Pages → seen-mail-tracker → Settings → Domains & Routes → Add custom domain).
> Emails with links on your own domain are less likely to land in spam.

### Part 2: the extension

1. Download **`seen-extension.zip`** from the [latest release](https://github.com/Moremory/seen/releases/latest) and unzip it
2. **Move the `seen-extension` folder to a permanent place**, like your `Documents` folder (see the warning below)
3. Open `chrome://extensions` (Edge: `edge://extensions`)
4. Turn on **Developer mode**
5. Click **Load unpacked** and choose the `seen-extension` folder in Documents
6. Click the 🧩 puzzle icon and **pin** Seen
7. Click the Seen icon → ⚙ → paste your **server address** and **your key** → **Save**
8. Refresh Gmail. You'll see **✓✓ Tracking** next to Send 🎉

> ⚠️ **Don't delete, move or rename the `seen-extension` folder after installing.**
> Chrome and Edge load Seen directly from that folder. If it's gone (for example, you installed it from Downloads and later cleaned Downloads), Seen stops working and the popup shows **"File not found"**.
> Your data is safe on your server: just put the folder back, or load it again with **Load unpacked**.
>
> **To update later:** copy the new files **over** the old ones in the same folder, then click ↻ on the Seen card in `chrome://extensions`.

## 📬 How to use

1. Write an email in Gmail as usual. **✓✓ Tracking** next to Send means it will be tracked. Click it to turn tracking off for that one email.
2. Press **Send**.
3. Check the status any time:
   - the **✓ / ✓✓ ticks** in your Sent list
   - the **status bar** above the email when you open it
   - the **Seen popup** in your browser toolbar
   - **notifications** when someone opens or clicks

**Test it first:** send an email with a link to another address of yours, open it there and click the link. Within a minute you'll see ✓✓ and the click.

## ❓ FAQ

<details>
<summary><b>Is it really free?</b></summary>
Yes. Seen is free and open source (MIT). It runs on Cloudflare's free plan, which allows 100,000 requests a day, far more than one person's emails need.
</details>

<details>
<summary><b>Can the person I email see that it's tracked?</b></summary>
Nothing visible is added to your email: no logo, no footer. Technically, the email contains a 1×1 invisible image, and links go through your server before opening the real page, which a curious reader could notice by hovering over a link.
</details>

<details>
<summary><b>Why do some opens not show up?</b></summary>
Opens are detected when the invisible image loads. If the reader's email app blocks images, the open can't be seen. Link clicks still work. Every email tracker has this limit.
</details>

<details>
<summary><b>Why does it say "opened" right away for some people?</b></summary>
Apple Mail loads images automatically for privacy, so Apple Mail users can show as opened before they read the email. Gmail also caches images, so several opens by the same person may count once.
</details>

<details>
<summary><b>Does it work on my phone?</b></summary>
Sending with tracking only works from Gmail on a computer (Chrome, Edge, Brave, Arc). The person you email can open it anywhere, phone included, and you'll still see it.
</details>

<details>
<summary><b>Does it work with Outlook or Apple Mail for sending?</b></summary>
Not yet. Seen works inside Gmail on the web, including Google Workspace accounts.
</details>

<details>
<summary><b>Can my partner or team use my server?</b></summary>
Yes. Add a key per person in <code>KEYS</code> (<code>me:key1,sam:key2</code>). Each person only sees their own emails.
</details>

<details>
<summary><b>Where is my data stored? Who can see it?</b></summary>
In a D1 database on your own Cloudflare account. Only you (and anyone you give a key to, for their own emails) can read it. The project author never sees anything.
</details>

<details>
<summary><b>How do I update?</b></summary>
Download the new release and copy its files <b>over</b> the files in your existing <code>seen-extension</code> folder (don't move or delete the folder), then click ↻ on the Seen card in <code>chrome://extensions</code>. For the server, run <code>npx wrangler deploy</code> again or redeploy from the Cloudflare dashboard.
</details>

## 🛠 Troubleshooting

| Problem | Fix |
|---|---|
| No **✓✓ Tracking** next to Send | Refresh Gmail after installing the extension |
| Popup says **"File not found"** | The extension folder was moved or deleted. Put it in a permanent place (like Documents), remove Seen in `chrome://extensions` and **Load unpacked** again |
| Popup says **"Can't reach the server"** | Check the server address (starts with `https://`, no `/` at the end) and your key |
| Server page says **"Almost there"** | The `KEYS` secret is missing. Add it in Cloudflare → your worker → Settings → Variables and Secrets |
| Opens never appear | The reader's email app may block images. Test with a link click |
| Duplicate notifications | Seen is installed in two browsers that both have Gmail open |

## 🔒 Privacy and responsible use

- All data stays on **your** Cloudflare account.
- Keys are never stored in this repo. Don't share yours.
- Email tracking is legal in many places, but some (like the EU under GDPR) have rules about it. **You are responsible for how you use Seen.** Use it for your own outreach, not to spy on people.

## 🧩 How it works

When you press Send, the extension adds an invisible 1×1 image to the email and routes your links through your server. When the email is opened, the image loads from your server and the open is saved. When a link is clicked, your server saves it and forwards the reader to the real page instantly. Links are signed with your key, so nobody can misuse your server to redirect people elsewhere.

```
extension/          Chrome extension (Manifest V3, plain JavaScript, no build step)
server/             Cloudflare Worker + D1 database
SETUP_WITH_AI.md    step-by-step setup guide for AI assistants
```

## 🗺 Roadmap

- [ ] Chrome Web Store listing (one-click install)
- [ ] Weekly summary email
- [ ] Follow-up reminders for emails that were never opened
- [ ] Outlook on the web

Have an idea? [Open an issue](https://github.com/Moremory/seen/issues).

## 🤝 Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## ☕ Support the project

Seen is free. If it saves you a subscription, you can buy me a coffee. It keeps the project going.

<a href="https://buymeacoffee.com/moremory"><img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy me a coffee"></a>

A ⭐ on this repo also helps a lot, it helps other people find Seen.

## 👋 About

Made by **Mory** (Alireza Moradpour), a Toronto-based art director and motion designer who builds his own tools with AI.

🌐 [moremory.com](https://moremory.com) · 💼 [LinkedIn](https://www.linkedin.com/in/mormormory) · 📸 [Instagram](https://www.instagram.com/alirezamoradpour/)

---

<sub>Seen is a free, open-source Gmail email tracker and read receipt extension for Chrome, Edge and Brave. Track email opens and link clicks, get desktop notifications, and self-host everything on Cloudflare Workers. MIT License.</sub>
