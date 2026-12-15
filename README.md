# Complete

A collection of small, useful websites. Static site, no build step.

## Files
- `index.html`, `style.css`, `app.js` – the page
- `websites.json` – the list of websites (this is what the admin edits)
- `images/` – created automatically when you upload a website image

## Setup (one time)
1. Replace the files in your `landing` repo with these and commit.
2. Turn on GitHub Pages: repo **Settings → Pages → Deploy from a branch → main / root**.
3. Make a token: GitHub **Settings → Developer settings → Fine-grained tokens → Generate new token**.
   - Repository access: **Only select repositories** → your landing repo
   - Permissions: **Contents → Read and write**
4. On your site click **Admin**, enter the password, then **+ Add website**.
   The first save asks for the repo (auto-filled on github.io) and the token.

## How posting works
Saving a website commits `websites.json` (and the image, if you upload one) to your repo.
You see the change immediately; visitors see it once GitHub Pages redeploys (usually under a minute).
Edit and Delete commit too.

## Moving your old sites over
Click **Import old sites** once while logged in as admin. It copies the websites from the old
Firebase database into `websites.json` and skips duplicates. After that you can remove the button
(`importButton` in `index.html` and the import block at the bottom of `app.js`).

## Security note
The admin password (`0738`, set at the top of `app.js`) is checked in the browser, so anyone who
views the page source can read it. It only hides the admin buttons. The real lock is the GitHub
token: without a token that has write access to your repo, nobody can post anything. Never put the
token in the code.
