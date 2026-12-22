// Cross-platform Now Playing & Media Controls (Windows · Linux MPRIS · macOS)
// Zero npm dependencies, 100% user-mode & Vanguard-safe.
const { execFile } = require('child_process');

let cachedMedia = {
  title: 'Aucune lecture',
  artist: 'Lance Spotify ou un média',
  source: '',
  playing: false,
  updatedAt: 0
};

function runCmd(bin, args, timeout = 3500) {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout, windowsHide: true }, (err, stdout) => {
      if (err) return resolve('');
      resolve(String(stdout || '').trim());
    });
  });
}

async function queryWindowsMedia() {
  // Fast user-mode check of Spotify / YouTube / Music window titles (zero WinRT COM overhead, zero focus steal)
  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$res = [ordered]@{ title = ''; artist = ''; source = ''; playing = $false }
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
if (-not $res.source) {
    $br = Get-Process -Name 'firefox','chrome','msedge','brave' | Where-Object { $_.MainWindowTitle -match 'YouTube|Spotify|SoundCloud|Deezer|Twitch' } | Select-Object -First 1
    if ($br) {
        $raw = $br.MainWindowTitle -replace ' — Mozilla Firefox$| - Google Chrome$| - Microsoft Edge$| - Brave$', ''
        $res.title = $raw.Trim()
        $res.artist = $br.Name
        $res.source = 'Navigateur'
        $res.playing = $true
    }
}
$res | ConvertTo-Json -Compress
`;
  const out = await runCmd('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', psScript], 3000);
  if (!out) return null;
  try {
    return JSON.parse(out);
  } catch {
    return null;
  }
}

async function queryLinuxMedia() {
  const status = await runCmd('playerctl', ['status'], 1500);
  if (!status) return null;
  const meta = await runCmd('playerctl', ['metadata', '--format', '{{title}}|||{{artist}}|||{{playerName}}'], 1500);
  const [title = '', artist = '', source = ''] = meta.split('|||');
  return {
    title: title || (status === 'Paused' ? 'En pause' : 'Lecture en cours'),
    artist: artist || source || 'Média',
    source: source || 'MPRIS',
    playing: status.toLowerCase() === 'playing'
  };
}

async function queryMacMedia() {
  const script = `
    if application "Spotify" is running then
      tell application "Spotify"
        set st to player state as string
        if st is "playing" or st is "paused" then
          return (name of current track) & "|||" & (artist of current track) & "|||Spotify|||" & st
        end if
      end tell
    end if
    return ""
  `;
  const out = await runCmd('osascript', ['-e', script], 2000);
  if (!out) return null;
  const [title = '', artist = '', source = 'Spotify', st = 'paused'] = out.split('|||');
  return { title, artist, source, playing: st === 'playing' };
}

async function getMediaStatus(force = false) {
  if (!force && Date.now() - cachedMedia.updatedAt < 2500) {
    return cachedMedia;
  }
  let info = null;
  if (process.platform === 'win32') info = await queryWindowsMedia();
  else if (process.platform === 'linux') info = await queryLinuxMedia();
  else if (process.platform === 'darwin') info = await queryMacMedia();

  if (info && (info.title || info.source)) {
    cachedMedia = {
      title: info.title || 'Aucune lecture',
      artist: info.artist || '',
      source: info.source || '',
      playing: Boolean(info.playing),
      updatedAt: Date.now()
    };
  } else {
    cachedMedia = {
      title: 'Aucune lecture',
      artist: 'Lance Spotify, YouTube ou un lecteur',
      source: '',
      playing: false,
      updatedAt: Date.now()
    };
  }
  return cachedMedia;
}

async function controlMedia(action) {
  const act = String(action || '').toLowerCase();
  if (!['play-pause', 'next', 'prev'].includes(act)) return false;

  if (process.platform === 'win32') {
    const vkMap = { 'play-pause': '0xB3', next: '0xB0', prev: '0xB1' };
    const vk = vkMap[act];
    const ps = `
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class MediaKey { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }'
[MediaKey]::keybd_event(${vk}, 0, 0, [UIntPtr]::Zero)
[MediaKey]::keybd_event(${vk}, 0, 2, [UIntPtr]::Zero)
`;
    await runCmd('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', ps], 2500);
    cachedMedia.updatedAt = 0;
    return true;
  }

  if (process.platform === 'linux') {
    const map = { 'play-pause': 'play-pause', next: 'next', prev: 'previous' };
    await runCmd('playerctl', [map[act]], 1500);
    cachedMedia.updatedAt = 0;
    return true;
  }

  if (process.platform === 'darwin') {
    const map = { 'play-pause': 'playpause', next: 'next track', prev: 'previous track' };
    await runCmd('osascript', ['-e', `tell application "Spotify" to ${map[act]}`], 1500);
    cachedMedia.updatedAt = 0;
    return true;
  }
  return false;
}

module.exports = { getMediaStatus, controlMedia };
