# Contributing to Seen

Thanks for helping! Seen is small on purpose: plain JavaScript, no build step, no frameworks.

## Report a bug
Open an issue with:
- what you did, what you expected, what happened
- your browser (Chrome, Edge, Brave…) and version
- a screenshot if you can (hide email addresses)

Gmail changes its layout from time to time. If tracking stops working after a Gmail update, that's the most useful bug to report.

## Change the code
1. Fork the repo and make a branch
2. Extension: edit files in `extension/`, then click ↻ on the Seen card in `chrome://extensions` to reload
3. Server: `cd server && npx wrangler dev` runs it locally
4. Open a pull request that explains what changed and why

## Rules
- Never commit keys or real email addresses
- Keep it simple and readable
