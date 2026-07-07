# ezstreamz

A minimal live-stream embedding site with a protected admin panel that pushes a single embed link live to all viewers via Socket.IO.

Features
- Public viewer page that shows the current embedded stream and updates instantly
- Admin login page (password-protected) to set the stream embed or iframe `src`
- Supports pasting full `<iframe>` snippets or just `src` URLs
- Autoplay enabled for YouTube embeds (`autoplay=1&mute=1`)

Quick start

1. Install dependencies

```bash
npm install
```

2. Start the server

```bash
npm start
```

3. Open the site
- Viewer: `http://localhost:3000/`
- Admin login: `http://localhost:3000/admin.html`

Admin credentials
- Password: `Pleptoz1`

Notes
- This project uses a very simple in-memory token for admin sessions. Tokens are cleared when the server restarts. For production use, add persistent sessions and secure authentication.
- Some browsers block autoplay unless the video is muted. YouTube embeds use `mute=1` to allow autoplay.

Prepare and push to GitHub

Initialize a git repo and push to GitHub with these commands (replace `<remote-url>`):

```bash
git init
git add .
git commit -m "Initial commit - ezstreamz"
git branch -M main
git remote add origin <remote-url>
git push -u origin main
```

Security
- Do not commit secrets. If you add an API key or password file, put it in `.env` and include `.env` in `.gitignore` (already present).

License
- Add a license of your choice (MIT is common). If you want, I can add a `LICENSE` file.
