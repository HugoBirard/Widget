// =============================================================================
// AUTO GAME MODE DETECTOR (100% Vanguard-safe, user-mode process check only)
// Pauses widgets & stickers automatically while a game is running, and restores
// them cleanly as soon as the game exits.
// =============================================================================

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const TASKLIST_EXE = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'tasklist.exe'
);
const PS_EXE = fs.existsSync('/bin/ps') ? '/bin/ps' : '/usr/bin/ps';

const DEFAULT_GAME_PROCESSES = [
  'valorant-win64-shipping.exe',
  'league of legends.exe',
  'cs2.exe',
  'fortniteclient-win64-shipping.exe',
  'overwatch.exe',
  'rocketleague.exe',
  'r5apex.exe',
  'gta5.exe',
  'eldenring.exe',
  'cyberpunk2077.exe',
  'rainbow6.exe',
  'javaw.exe',
  'minecraft.windows.exe'
];

function createAutoGameModeWatcher({ getConfig, onStateChange }) {
  let timer = null;
  let detectedGame = null;
  let checking = false;
  let paused = false;

  function listProcessNames() {
    return new Promise((resolve) => {
      if (process.platform === 'win32') {
        execFile(TASKLIST_EXE, ['/FO', 'CSV', '/NH'], { timeout: 3000, windowsHide: true }, (err, stdout) => {
          if (err) return resolve([]);
          const names = String(stdout || '')
            .split(/\r?\n/)
            .map((l) => {
              const m = l.match(/^"([^"]+)"/);
              return m ? m[1].toLowerCase() : '';
            })
            .filter(Boolean);
          resolve(names);
        });
      } else {
        execFile(PS_EXE, ['-A', '-o', 'comm='], { timeout: 2500 }, (err, stdout) => {
          if (err) return resolve([]);
          const names = String(stdout || '')
            .split(/\r?\n/)
            .map((l) => l.trim().toLowerCase())
            .filter(Boolean);
          resolve(names);
        });
      }
    });
  }

  async function poll() {
    if (checking || paused) return;
    const cfg = getConfig();
    if (!cfg.autoGameMode) {
      if (detectedGame !== null) {
        detectedGame = null;
        onStateChange(null);
      }
      return;
    }

    checking = true;
    try {
      const targets = new Set(
        (Array.isArray(cfg.gameProcesses) && cfg.gameProcesses.length ? cfg.gameProcesses : DEFAULT_GAME_PROCESSES)
          .map((p) => String(p || '').trim().toLowerCase())
          .filter(Boolean)
      );
      const running = await listProcessNames();
      const hit = running.find((proc) => targets.has(proc)) || null;
      if (hit !== detectedGame) {
        detectedGame = hit;
        onStateChange(detectedGame);
      }
    } finally {
      checking = false;
    }
  }

  function start() {
    if (timer) return;
    timer = setInterval(poll, 15000);
    setTimeout(poll, 3500);
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function setPaused(nextPaused) {
    const wasPaused = paused;
    paused = Boolean(nextPaused);
    if (wasPaused && !paused && timer) {
      setTimeout(poll, 1500);
    }
  }

  function getDetectedGame() {
    return detectedGame;
  }

  return { start, stop, poll, setPaused, getDetectedGame, DEFAULT_GAME_PROCESSES };
}

module.exports = { createAutoGameModeWatcher, DEFAULT_GAME_PROCESSES };
