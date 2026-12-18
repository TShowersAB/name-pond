# Name Pond: put it on the web (free, no Claude account needed for visitors)

This folder is the whole app. It is plain static files, so any static host works. Visitors need no account and nothing is installed.

## Easiest: Netlify Drop (about 1 minute)
1. Go to https://app.netlify.com/drop (free account needed for you only, to keep the site).
2. Drag this whole folder onto the page.
3. You get a link like https://something.netlify.app. Send it to anyone.

## Or: GitHub Pages
1. New repo, upload everything in this folder to the main branch.
2. Settings, Pages, Deploy from branch, main, / (root).
3. Your link is https://YOURNAME.github.io/REPO/

## Or: Cloudflare Pages, Vercel, or any web server
Upload the folder as is. No build step.

## For visitors
- Works in any modern phone browser.
- iPhone: Safari, Share, Add to Home Screen. Android: browser menu, Install app. It then opens full screen and works offline.
- Everything they add stays on their own device. Nothing is sent anywhere.
- Partner voting: use "Show my votes code", send it, and the partner uses "Import a code".

## Notes
- Name data: US Social Security birth records (1995 to 2024) via the MIT-licensed usbabynames dataset (see LICENSE-usbabynames.txt). Meanings and nicknames are informational and not human-verified.
- If you change files later, re-upload them. The app is cached for offline use but checks the network first, so people get updates on their next visit.
