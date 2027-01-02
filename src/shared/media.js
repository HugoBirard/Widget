// Cross-platform Now Playing, HD Album Art, Timeline & Media Controls (Windows · Linux MPRIS · macOS)
// Zero npm dependencies, 100% user-mode & Vanguard-safe.
const path = require('path');
const fs = require('fs');
const { execFile, spawn } = require('child_process');

const POWERSHELL_EXE = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
);
const MEDIA_WORKER_SCRIPT = path.join(__dirname, 'win-media-worker.ps1');
const CACHE_TTL_MS = 4000;

function isSafeHttpsUrl(raw) {
  try {
    const parsed = new URL(String(raw || '').trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

let cachedMedia = {
  title: 'Aucune lecture',
  artist: 'Lance Spotify',
  album: '',
  source: 'Spotify',
  playing: false,
  position: 0,
  duration: 0,
  artworkUrl: '',
  updatedAt: 0
};

// In-memory HD artwork cache (key: "artist||title||album" -> { url, album, ts })
const artworkCache = new Map();

function runCmd(bin, args, timeout = 3500) {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout, windowsHide: true, encoding: 'utf8' }, (err, stdout) => {
      if (err) return resolve('');
      resolve(String(stdout || '').trim());
    });
  });
}

function friendlySourceName(rawId) {
  const s = String(rawId || '').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  if (low.includes('spotify')) return 'Spotify';
  if (low.includes('youtube')) return 'YouTube';
  if (low.includes('firefox')) return 'Firefox';
  if (low.includes('chrome')) return 'Chrome';
  if (low.includes('msedge') || low.includes('edge')) return 'Edge';
  if (low.includes('brave')) return 'Brave';
  if (low.includes('opera')) return 'Opera';
  if (low.includes('vlc')) return 'VLC';
  if (low.includes('applemusic') || low.includes('itunes')) return 'Apple Music';
  if (low.includes('deezer')) return 'Deezer';
  if (low.includes('tidal')) return 'Tidal';
  if (low.includes('soundcloud')) return 'SoundCloud';
  if (low.includes('foobar')) return 'Foobar2000';
  return s.split('!').pop().replace(/\.exe$/i, '').slice(0, 18);
}

async function fetchJsonTimeout(url, ms = 2600) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'HyprAdwaitaWidgets/1.0' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveArtwork(artist, title, album, nativeUrl = '') {
  if (nativeUrl && isSafeHttpsUrl(nativeUrl)) {
    return { url: String(nativeUrl).trim(), album: album || '' };
  }
  const cleanTitle = String(title || '').trim();
  const cleanArtist = String(artist || '').trim();
  if (!cleanTitle || /^Spotify en pause$|^Aucune lecture$|^En pause$/i.test(cleanTitle)) {
    return { url: '', album: album || '' };
  }

  const key = `${cleanArtist.toLowerCase()}||${cleanTitle.toLowerCase()}||${String(album || '').toLowerCase()}`;
  const hit = artworkCache.get(key);
  if (hit && Date.now() - hit.ts < (hit.url ? 6 * 3600 * 1000 : 3 * 60 * 1000)) {
    return { url: hit.url, album: album || hit.album || '' };
  }

  let foundUrl = '';
  let foundAlbum = album || '';

  // 1. Deezer public search (excellent matching even on symbols like "¥$" & fast 500x500 covers)
  const q1 = encodeURIComponent(cleanArtist ? `${cleanArtist} ${cleanTitle}` : cleanTitle);
  const dz = await fetchJsonTimeout(`https://api.deezer.com/search?q=${q1}&limit=3`, 2500);
  if (dz && Array.isArray(dz.data) && dz.data.length) {
    const wantAlb = String(album || '').toLowerCase();
    const best =
      (wantAlb && dz.data.find((d) => String(d.album?.title || '').toLowerCase().includes(wantAlb))) ||
      dz.data[0];
    foundUrl = best?.album?.cover_xl || best?.album?.cover_big || best?.album?.cover_medium || '';
    if (!foundAlbum && best?.album?.title) foundAlbum = best.album.title;
  }

  // 2. Fallback: iTunes 600x600 official cover
  if (!foundUrl) {
    const it = await fetchJsonTimeout(`https://itunes.apple.com/search?term=${q1}&entity=song&limit=1`, 2500);
    const first = it?.results?.[0];
    if (first?.artworkUrl100) {
      foundUrl = first.artworkUrl100.replace('100x100', '600x600');
      if (!foundAlbum && first.collectionName) foundAlbum = first.collectionName;
    }
  }

  if (!isSafeHttpsUrl(foundUrl)) foundUrl = '';

  if (artworkCache.size > 120) {
    const firstKey = artworkCache.keys().next().value;
    if (firstKey) artworkCache.delete(firstKey);
  }
  artworkCache.set(key, { url: foundUrl, album: foundAlbum, ts: Date.now() });
  return { url: foundUrl, album: foundAlbum };
}

// Persistent Windows PowerShell GSMTC worker (0 cold spawns/min after init)
let mediaWorker = null;
let mediaWorkerBuffer = '';
let mediaWorkerQueue = [];
let mediaWorkerBusy = false;
let pendingMediaPromise = null;

function flushWorkerQueueWithNull() {
  const pending = mediaWorkerQueue.splice(0);
  mediaWorkerBusy = false;
  for (const item of pending) {
    clearTimeout(item.timer);
    item.resolve('');
  }
}

function processWorkerQueue() {
  if (mediaWorkerBusy || !mediaWorkerQueue.length) return;
  if (!mediaWorker || !mediaWorker.stdin || mediaWorker.stdin.destroyed) {
    flushWorkerQueueWithNull();
    return;
  }
  const current = mediaWorkerQueue[0];
  mediaWorkerBusy = true;
  current.timer = setTimeout(() => {
    if (mediaWorkerQueue[0] === current) {
      mediaWorkerQueue.shift();
      mediaWorkerBusy = false;
      current.resolve('');
      // Reset stuck worker so next request starts cleanly
      shutdownMediaWorker();
    }
  }, current.timeoutMs);
  try {
    mediaWorker.stdin.write(`${current.command}\n`);
  } catch {
    clearTimeout(current.timer);
    mediaWorkerQueue.shift();
    mediaWorkerBusy = false;
    current.resolve('');
    shutdownMediaWorker();
  }
}

function ensureMediaWorker() {
  if (process.platform !== 'win32') return null;
  if (mediaWorker && !mediaWorker.killed && mediaWorker.exitCode === null) return mediaWorker;
  if (!fs.existsSync(MEDIA_WORKER_SCRIPT)) return null;

  mediaWorkerBuffer = '';
  const child = spawn(
    POWERSHELL_EXE,
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', MEDIA_WORKER_SCRIPT],
    { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }
  );

  // Unref child & pipes so short-lived scripts / node:test exit cleanly without hanging
  try { child.unref(); } catch {}
  try { if (child.stdin && typeof child.stdin.unref === 'function') child.stdin.unref(); } catch {}
  try { if (child.stdout && typeof child.stdout.unref === 'function') child.stdout.unref(); } catch {}

  mediaWorker = child;

  if (child.stdout) {
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      if (mediaWorker !== child) return;
      mediaWorkerBuffer += chunk;
      let nl;
      while ((nl = mediaWorkerBuffer.indexOf('\n')) !== -1) {
        const line = mediaWorkerBuffer.slice(0, nl).trim();
        mediaWorkerBuffer = mediaWorkerBuffer.slice(nl + 1);
        if (!line || line === 'READY') continue;
        if (mediaWorkerBusy && mediaWorkerQueue.length) {
          const current = mediaWorkerQueue.shift();
          clearTimeout(current.timer);
          mediaWorkerBusy = false;
          current.resolve(line);
          processWorkerQueue();
        }
      }
    });
  }

  child.on('error', () => {
    if (mediaWorker === child) {
      mediaWorker = null;
      flushWorkerQueueWithNull();
    }
  });

  child.on('exit', () => {
    if (mediaWorker === child) {
      mediaWorker = null;
      flushWorkerQueueWithNull();
    }
  });

  return child;
}

function sendMediaWorkerCommand(command, timeoutMs = 4500) {
  return new Promise((resolve) => {
    const worker = ensureMediaWorker();
    if (!worker || !worker.stdin || worker.stdin.destroyed) {
      return resolve('');
    }
    mediaWorkerQueue.push({ command, timeoutMs, resolve, timer: null });
    processWorkerQueue();
  });
}

function shutdownMediaWorker() {
  const child = mediaWorker;
  mediaWorker = null;
  mediaWorkerBuffer = '';
  flushWorkerQueueWithNull();
  if (!child) return;
  try {
    if (child.stdin && !child.stdin.destroyed) {
      child.stdin.write('EXIT\n');
      child.stdin.end();
    }
  } catch {}
  try {
    if (!child.killed && child.exitCode === null) {
      child.kill();
    }
  } catch {}
}

process.once('beforeExit', shutdownMediaWorker);
process.once('exit', shutdownMediaWorker);

async function queryWindowsMedia() {
  // Persistent PowerShell GSMTC worker (0 cold spawns/min after initial warm-up)
  const out = await sendMediaWorkerCommand('QUERY', 5000);
  if (!out) return null;
  try {
    const parsed = JSON.parse(out);
    parsed.source = friendlySourceName(parsed.source);
    return parsed;
  } catch {
    return null;
  }
}

async function queryLinuxMedia() {
  const status = await runCmd('playerctl', ['--player=spotify', 'status'], 1500);
  if (!status) return null;
  const meta = await runCmd(
    'playerctl',
    ['--player=spotify', 'metadata', '--format', '{{title}}|||{{artist}}|||{{album}}|||{{playerName}}|||{{mpris:artUrl}}|||{{mpris:length}}'],
    1500
  );
  const [title = '', artist = '', album = '', source = 'Spotify', artUrl = '', lenMicro = '0'] = meta.split('|||');
  const posRaw = await runCmd('playerctl', ['--player=spotify', 'position'], 1000);
  const duration = Math.max(0, Math.floor(Number(lenMicro || 0) / 1e6));
  const position = Math.max(0, Math.floor(Number(posRaw || 0)));
  return {
    title: title || (status === 'Paused' ? 'Spotify en pause' : 'Lecture en cours'),
    artist: artist || 'Spotify',
    album,
    source: friendlySourceName(source) || 'Spotify',
    playing: status.toLowerCase() === 'playing',
    position: duration > 0 ? Math.min(position, duration) : position,
    duration,
    artworkUrl: artUrl || ''
  };
}

async function queryMacMedia() {
  const script = `
    if application "Spotify" is running then
      tell application "Spotify"
        set st to player state as string
        if st is "playing" or st is "paused" then
          return (name of current track) & "|||" & (artist of current track) & "|||" & (album of current track) & "|||Spotify|||" & st & "|||" & (artwork url of current track) & "|||" & (player position as integer) & "|||" & ((duration of current track) / 1000 as integer)
        end if
      end tell
    end if
    return ""
  `;
  const out = await runCmd('osascript', ['-e', script], 2000);
  if (!out) return null;
  const [title = '', artist = '', album = '', source = 'Spotify', st = 'paused', artworkUrl = '', pos = '0', dur = '0'] = out.split('|||');
  return {
    title,
    artist,
    album,
    source,
    playing: st === 'playing',
    artworkUrl,
    position: Math.max(0, Number(pos) || 0),
    duration: Math.max(0, Number(dur) || 0)
  };
}

async function getMediaStatus(force = false) {
  if (!force && Date.now() - cachedMedia.updatedAt < CACHE_TTL_MS) {
    return cachedMedia;
  }
  if (pendingMediaPromise) {
    return pendingMediaPromise;
  }
  pendingMediaPromise = (async () => {
    let info = null;
    if (process.platform === 'win32') info = await queryWindowsMedia();
    else if (process.platform === 'linux') info = await queryLinuxMedia();
    else if (process.platform === 'darwin') info = await queryMacMedia();

    if (info && (info.title || info.source)) {
      const art = await resolveArtwork(info.artist, info.title, info.album, info.artworkUrl);
      cachedMedia = {
        title: info.title || 'Aucune lecture',
        artist: info.artist || '',
        album: art.album || info.album || '',
        source: info.source || '',
        playing: Boolean(info.playing),
        position: Number(info.position || 0),
        duration: Number(info.duration || 0),
        artworkUrl: isSafeHttpsUrl(art.url) ? art.url : '',
        updatedAt: Date.now()
      };
    } else {
      cachedMedia = {
        title: 'Aucune lecture',
        artist: 'Lance Spotify',
        album: '',
        source: 'Spotify',
        playing: false,
        position: 0,
        duration: 0,
        artworkUrl: '',
        updatedAt: Date.now()
      };
    }
    return cachedMedia;
  })().finally(() => {
    pendingMediaPromise = null;
  });
  return pendingMediaPromise;
}

async function controlMedia(action) {
  const act = String(action || '').toLowerCase();
  if (!['play-pause', 'next', 'prev', 'vol-up', 'vol-down', 'mute'].includes(act)) return false;

  if (process.platform === 'win32') {
    if (['play-pause', 'next', 'prev'].includes(act)) {
      await sendMediaWorkerCommand(`CTRL ${act}`, 3500);
      cachedMedia.updatedAt = 0;
      return true;
    }

    const vkMap = {
      'vol-up': '0xAF',
      'vol-down': '0xAE',
      mute: '0xAD'
    };
    const vk = vkMap[act];
    const ps = `
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class MediaKey { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }'
[MediaKey]::keybd_event(${vk}, 0, 0, [UIntPtr]::Zero)
[MediaKey]::keybd_event(${vk}, 0, 2, [UIntPtr]::Zero)
`;
    await runCmd(POWERSHELL_EXE, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', ps], 2500);
    cachedMedia.updatedAt = 0;
    return true;
  }

  if (process.platform === 'linux') {
    const map = { 'play-pause': 'play-pause', next: 'next', prev: 'previous' };
    if (map[act]) {
      await runCmd('playerctl', ['--player=spotify', map[act]], 1500);
    } else if (act === 'vol-up') {
      await runCmd('playerctl', ['--player=spotify', 'volume', '0.08+'], 1500);
    } else if (act === 'vol-down') {
      await runCmd('playerctl', ['--player=spotify', 'volume', '0.08-'], 1500);
    }
    cachedMedia.updatedAt = 0;
    return true;
  }

  if (process.platform === 'darwin') {
    const map = { 'play-pause': 'playpause', next: 'next track', prev: 'previous track' };
    if (map[act]) {
      await runCmd('osascript', ['-e', `tell application "Spotify" to ${map[act]}`], 1500);
    }
    cachedMedia.updatedAt = 0;
    return true;
  }
  return false;
}

module.exports = { getMediaStatus, controlMedia, shutdownMediaWorker };
