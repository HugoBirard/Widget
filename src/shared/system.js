// Cross-platform system metrics (Windows, Linux/Fedora/Ubuntu, macOS, BSD) with zero native dependencies
const os = require('os');
const fs = require('fs');

let prevCpuSnapshot = snapshotCpu();
let prettyOsNameCache = null;
const initialCpus = os.cpus();
const CACHED_CPU_CORES = initialCpus.length;
const CACHED_CPU_MODEL = (initialCpus[0]?.model || 'CPU').replace(/\s+/g, ' ').trim();

function snapshotCpu() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    for (const type of Object.keys(cpu.times)) {
      total += cpu.times[type];
    }
    idle += cpu.times.idle;
  }
  return { idle, total };
}

function getCpuPercent() {
  const current = snapshotCpu();
  const idleDiff = current.idle - prevCpuSnapshot.idle;
  const totalDiff = current.total - prevCpuSnapshot.total;
  prevCpuSnapshot = current;
  if (totalDiff <= 0) return 0;
  const usage = 100 - (100 * idleDiff) / totalDiff;
  return Math.max(0, Math.min(100, Math.round(usage)));
}

function getPrettyOsName() {
  if (prettyOsNameCache) return prettyOsNameCache;
  const platform = process.platform;
  if (platform === 'linux') {
    try {
      const content = fs.readFileSync('/etc/os-release', 'utf8');
      const match = content.match(/^PRETTY_NAME="?([^"\n]+)"?/m);
      if (match) {
        prettyOsNameCache = match[1];
        return prettyOsNameCache;
      }
    } catch {
      // ignore
    }
    prettyOsNameCache = `Linux (${os.release()})`;
  } else if (platform === 'win32') {
    const ver = os.release().split('.');
    const build = Number(ver[2] || 0);
    prettyOsNameCache = build >= 22000 ? 'Windows 11' : 'Windows 10';
  } else if (platform === 'darwin') {
    prettyOsNameCache = `macOS (${os.release()})`;
  } else {
    prettyOsNameCache = `${os.type()} ${os.release()}`;
  }
  return prettyOsNameCache;
}

function getSystemStats() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const memPercent = totalMem > 0 ? Math.round((usedMem / totalMem) * 100) : 0;

  return {
    cpuPercent: getCpuPercent(),
    cpuCores: CACHED_CPU_CORES,
    cpuModel: CACHED_CPU_MODEL,
    memUsedGb: Number((usedMem / 1024 ** 3).toFixed(1)),
    memTotalGb: Number((totalMem / 1024 ** 3).toFixed(1)),
    memPercent,
    uptimeSec: Math.floor(os.uptime()),
    platform: process.platform,
    osName: getPrettyOsName(),
    hostname: os.hostname(),
    arch: os.arch()
  };
}

module.exports = { getSystemStats };
