const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// In-memory admin tokens (simple, non-persistent)
const adminTokens = new Set();

function parseCookies(req) {
  const header = req.headers && req.headers.cookie;
  if (!header) return {};
  return header.split(';').map(s => s.trim()).reduce((acc, pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return acc;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    acc[key] = decodeURIComponent(val);
    return acc;
  }, {});
}

app.post('/admin-login', (req, res) => {
  const pwd = (req.body && (req.body.password || req.body.pwd)) || '';
  if (pwd === 'Pleptoz1') {
    const token = Math.random().toString(36).slice(2);
    adminTokens.add(token);
    // Set cookie for 1 day
    res.cookie('ez_admin_token', token, { maxAge: 24 * 60 * 60 * 1000, path: '/' });
    return res.json({ ok: true });
  }
  return res.status(401).json({ ok: false });
});

app.get('/admin-logout', (req, res) => {
  const cookies = parseCookies(req);
  const token = cookies.ez_admin_token;
  if (token) adminTokens.delete(token);
  res.clearCookie && res.clearCookie('ez_admin_token', { path: '/' });
  res.redirect('/');
});

app.get('/admin.html', (req, res, next) => {
  const cookies = parseCookies(req);
  const token = cookies.ez_admin_token;
  if (token && adminTokens.has(token)) {
    return res.sendFile(path.join(__dirname, 'public', 'admin.html'));
  }

  return res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

// Serve static assets after auth routes so admin.html can be protected above
app.use(express.static(path.join(__dirname, 'public')));

let liveStreamUrl = '';

function normalizeStreamUrl(rawUrl) {
  const value = (rawUrl || '').trim();
  if (!value) return '';

  if (/^https?:\/\//i.test(value)) return value;

  return `https://${value}`;
}

function extractStreamValue(rawValue) {
  const value = (rawValue || '').toString().trim();
  if (!value) return '';

  const iframeMatch = value.match(/<iframe[^>]+src=["']([^"']+)["'][^>]*>/i);
  if (iframeMatch?.[1]) {
    return iframeMatch[1].trim();
  }

  const srcMatch = value.match(/src\s*=\s*["']([^"']+)["']/i);
  if (srcMatch?.[1]) {
    return srcMatch[1].trim();
  }

  return value;
}

function toEmbedUrl(url) {
  const normalized = normalizeStreamUrl(url);
  if (!normalized) return '';

  try {
    const parsed = new URL(normalized);
    if (parsed.hostname.includes('youtube.com') && parsed.pathname === '/watch') {
      const videoId = parsed.searchParams.get('v');
      if (videoId) {
        // Add autoplay and mute so browsers will play automatically
        return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1`;
      }
    }

    if (parsed.hostname.includes('youtu.be')) {
      const videoId = parsed.pathname.replace(/^\//, '');
      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1`;
      }
    }

    // For some known providers, append autoplay param when possible
    if (parsed.hostname.includes('ntvs.cx')) {
      const sep = parsed.search ? '&' : '?';
      return `${normalized}${sep}autoplay=1`;
    }

    return normalized;
  } catch {
    return normalized;
  }
}

io.on('connection', (socket) => {
  // Detect whether this socket is from an authenticated admin by reading cookies
  try {
    const cookieHeader = socket.handshake && socket.handshake.headers && socket.handshake.headers.cookie;
    const cookies = (cookieHeader || '').split(';').map(s => s.trim()).reduce((acc, pair) => {
      const idx = pair.indexOf('=');
      if (idx === -1) return acc;
      acc[pair.slice(0, idx)] = decodeURIComponent(pair.slice(idx + 1));
      return acc;
    }, {});
    socket.isAdmin = cookies.ez_admin_token && adminTokens.has(cookies.ez_admin_token);
  } catch (e) {
    socket.isAdmin = false;
  }

  socket.emit('stream-update', { url: liveStreamUrl, embedUrl: toEmbedUrl(liveStreamUrl) });

  socket.on('set-stream-url', (value) => {
    if (!socket.isAdmin) return; // ignore attempts from non-admins
    const normalizedValue = extractStreamValue(value);
    liveStreamUrl = normalizeStreamUrl(normalizedValue);
    const embedUrl = toEmbedUrl(liveStreamUrl);
    io.emit('stream-update', { url: liveStreamUrl, embedUrl });
  });
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, currentStreamUrl: liveStreamUrl });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`ezstreamz running on http://localhost:${PORT}`);
});
