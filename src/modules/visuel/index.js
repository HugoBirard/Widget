// =============================================================================
// MODULE 3 — VISUEL (Fedora / Hyprland Shell sous Windows)
// Permet de lire l'état du rendu visuel (Seelen UI, barre Waybar, dock, curseurs Bibata)
// et de le basculer INDÉPENDAMMENT des modules Widgets et Stickers.
// =============================================================================

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const POWERSHELL_EXE = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
);

function createVisuelModule() {
  const backupDir = path.join(os.homedir(), 'Documents', 'Windows-Original-Backup');
  const modeFile = path.join(backupDir, 'mode.txt');
  const switchScript = path.join(backupDir, 'Switch-Rendu.ps1');

  function isAvailable() {
    if (process.platform !== 'win32') return false;
    try {
      const st = fs.lstatSync(switchScript);
      return st.isFile() && !st.isSymbolicLink();
    } catch {
      return false;
    }
  }

  function getMode() {
    if (process.platform !== 'win32') return 'native';
    try {
      if (fs.existsSync(modeFile)) {
        const m = fs.readFileSync(modeFile, 'utf8').trim().toLowerCase();
        if (m === 'fedora' || m === 'windows') return m;
      }
    } catch {
      // ignore
    }
    return 'fedora';
  }

  function setMode(targetMode, { scope = 'visuel' } = {}) {
    if (!isAvailable()) return false;
    const mode = targetMode === 'windows' ? 'windows' : 'fedora';
    const mod = scope === 'all' ? 'all' : 'visuel';
    try {
      const child = spawn(
        POWERSHELL_EXE,
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', switchScript, '-TargetMode', mode, '-Module', mod],
        { detached: true, stdio: 'ignore', windowsHide: true }
      );
      child.unref();
      return true;
    } catch {
      return false;
    }
  }

  function toggle(scope = 'visuel') {
    const next = getMode() === 'fedora' ? 'windows' : 'fedora';
    return { ok: setMode(next, { scope }), target: next };
  }

  return {
    isAvailable,
    getMode,
    setMode,
    toggle
  };
}

module.exports = { createVisuelModule };
