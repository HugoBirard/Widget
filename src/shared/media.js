// Cross-platform Now Playing, HD Album Art, Timeline & Media Controls (Windows · Linux MPRIS · macOS)
// Zero npm dependencies, 100% user-mode & Vanguard-safe.
const path = require('path');
const { execFile } = require('child_process');

const POWERSHELL_EXE = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
);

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

async function queryWindowsMedia() {
  // Primary: Native Windows GSMTC filtered EXCLUSIVELY to Spotify (ignores Firefox/YouTube/Chrome/Edge/etc.)
  // Fallback: Fast Spotify.exe window title check if no Spotify GSMTC session is active.
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$res = [ordered]@{ title = ''; artist = ''; album = ''; source = ''; playing = $false; position = 0; duration = 0; artworkUrl = '' }
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
  function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(1500) | Out-Null
    return $netTask.Result
  }
  [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
  $sess = if ($mgr) { $mgr.GetSessions() | Where-Object { $_.SourceAppUserModelId -match 'Spotify' } | Select-Object -First 1 } else { $null }
  if ($sess) {
    $props = Await ($sess.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $pb = $sess.GetPlaybackInfo()
    $tl = $sess.GetTimelineProperties()
    if ($props -and ($props.Title -or $props.Artist)) {
      $res.title = [string]$props.Title
      $res.artist = [string]$props.Artist
      $res.album = [string]$props.AlbumTitle
      $res.source = 'Spotify'
      $res.playing = ($pb -and $pb.PlaybackStatus.ToString() -eq 'Playing')
      if ($tl) {
        $posSec = [math]::Max(0, [int][math]::Floor($tl.Position.TotalSeconds))
        $durSec = [math]::Max(0, [int][math]::Floor($tl.EndTime.TotalSeconds))
        if ($durSec -gt 0 -and $durSec -lt 86400) {
          $res.position = [math]::Min($posSec, $durSec)
          $res.duration = $durSec
        }
      }
    }
  }
} catch {}

if (-not $res.title) {
  $sp = Get-Process -Name 'Spotify' | Where-Object { $_.MainWindowTitle -ne '' } | Select-Object -First 1
  if ($sp) {
    $t = $sp.MainWindowTitle.Trim()
    if ($t -match ' - ' -and $t -notmatch '^Spotify') {
      $parts = $t -split ' - ', 2
      $res.artist = $parts[0].Trim()
      $res.title = $parts[1].Trim()
      $res.source = 'Spotify'
      $res.playing = $true
    } else {
      $res.title = 'Spotify en pause'
      $res.artist = 'Clique sur ▶ pour reprendre'
      $res.source = 'Spotify'
      $res.playing = $false
    }
  }
}
$res | ConvertTo-Json -Compress
`;
  const out = await runCmd(POWERSHELL_EXE, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', psScript], 3500);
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
  if (!force && Date.now() - cachedMedia.updatedAt < 2200) {
    return cachedMedia;
  }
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
}

async function controlMedia(action) {
  const act = String(action || '').toLowerCase();
  if (!['play-pause', 'next', 'prev', 'vol-up', 'vol-down', 'mute'].includes(act)) return false;

  if (process.platform === 'win32') {
    if (['play-pause', 'next', 'prev'].includes(act)) {
      const methodMap = {
        'play-pause': 'TryTogglePlayPauseAsync',
        next: 'TrySkipNextAsync',
        prev: 'TrySkipPreviousAsync'
      };
      const ps = `
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(1500) | Out-Null
  return $netTask.Result
}
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$sess = if ($mgr) { $mgr.GetSessions() | Where-Object { $_.SourceAppUserModelId -match 'Spotify' } | Select-Object -First 1 } else { $null }
if ($sess) {
  Await ($sess.${methodMap[act]}()) ([bool]) | Out-Null
}
`;
      await runCmd(POWERSHELL_EXE, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', ps], 3000);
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

module.exports = { getMediaStatus, controlMedia };
