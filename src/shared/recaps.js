// =============================================================================
// WEEKLY ANTIGRAVITY RECAP READER (Zero external dependencies, cached)
// Scans ~/Documents/Antigravity-Recaps/*.md, extracts metadata from the latest
// weekly report, and resolves read/unread state against config.recapState.
// =============================================================================
const fs = require('fs');
const path = require('path');
const os = require('os');

const DATE_FILE_RE = /^(\d{4})-(\d{2})-(\d{2})\.md$/i;
const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const parseCache = new Map();

function getRecapsDir() {
  if (process.env.ANTIGRAVITY_RECAPS_DIR) {
    return path.resolve(process.env.ANTIGRAVITY_RECAPS_DIR);
  }
  return path.join(os.homedir(), 'Documents', 'Antigravity-Recaps');
}

function isInsideDir(baseDir, targetPath) {
  const base = process.platform === 'win32' ? baseDir.toLowerCase() : baseDir;
  const target = process.platform === 'win32' ? targetPath.toLowerCase() : targetPath;
  const rel = path.relative(base, target);
  return Boolean(rel) && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function resolveContainedRecapPath(baseDir, targetPath) {
  try {
    if (!isInsideDir(path.resolve(baseDir), path.resolve(targetPath))) return null;
    const lst = fs.lstatSync(targetPath);
    if (lst.isSymbolicLink() || !lst.isFile()) return null;
    const realBase = fs.realpathSync(baseDir);
    const realTarget = fs.realpathSync(targetPath);
    if (!isInsideDir(realBase, realTarget)) return null;
    return realTarget;
  } catch {
    return null;
  }
}

function stripMarkdown(text) {
  return String(text || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/^(?:[-•>]+\s+|\d+[.)]\s+)/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatFrenchDate(isoDate, fallbackMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
  if (m) {
    const year = Number(m[1]);
    const monthIdx = Number(m[2]) - 1;
    const day = Number(m[3]);
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTHS_FR[monthIdx]} ${year}`;
    }
  }
  const d = new Date(fallbackMs || Date.now());
  return `${d.getDate()} ${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
}

function parseReportFile(fullPath, fileName, realBase = null) {
  let stat;
  try {
    stat = fs.lstatSync(fullPath);
    if (stat.isSymbolicLink() || !stat.isFile()) return null;
  } catch {
    return null;
  }

  const cached = parseCache.get(fullPath);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return cached.parsed;
  }

  let resolvedPath = fullPath;
  if (realBase) {
    try {
      const realTarget = fs.realpathSync(fullPath);
      if (!isInsideDir(realBase, realTarget)) return null;
      resolvedPath = realTarget;
    } catch {
      return null;
    }
  }

  let raw = '';
  try {
    raw = fs.readFileSync(resolvedPath, 'utf8');
  } catch {
    return cached ? cached.parsed : null;
  }

  const lines = raw.split(/\r?\n/);
  let title = '';
  let period = '';
  let excerpt = '';
  let sectionsCount = 0;
  let inOverview = false;

  for (const line of lines) {
    const t = line.trim();
    if (!title && t.startsWith('# ')) {
      title = stripMarkdown(t.slice(2));
      continue;
    }
    if (!period && /p[ée]riode\s+couverte/i.test(t)) {
      const idx = t.indexOf(':');
      if (idx !== -1) period = stripMarkdown(t.slice(idx + 1));
      continue;
    }
    if (t.startsWith('## ')) {
      sectionsCount += 1;
      inOverview = sectionsCount === 1;
      continue;
    }
    if (inOverview && !excerpt && t && !t.startsWith('#') && !t.startsWith('>') && !t.startsWith('---') && !t.startsWith('|')) {
      const cleaned = stripMarkdown(t);
      if (cleaned.length >= 24) {
        excerpt = cleaned.length > 155 ? cleaned.slice(0, 154).trimEnd() + '…' : cleaned;
      }
    }
  }

  const mDate = DATE_FILE_RE.exec(fileName);
  const isoDate = mDate ? `${mDate[1]}-${mDate[2]}-${mDate[3]}` : '';
  const revisionKey = `${fileName}:${Math.floor(stat.mtimeMs)}`;

  const parsed = {
    fileName,
    fullPath: resolvedPath,
    isoDate,
    dateLabel: formatFrenchDate(isoDate, stat.mtimeMs),
    title: title || `Rapport du ${formatFrenchDate(isoDate, stat.mtimeMs)}`,
    period,
    excerpt,
    sectionsCount,
    sizeKb: Math.max(1, Math.round(stat.size / 1024)),
    mtimeMs: stat.mtimeMs,
    revisionKey
  };

  parseCache.set(fullPath, { mtimeMs: stat.mtimeMs, size: stat.size, parsed });
  return parsed;
}

function getRecapSnapshot(recapState = {}, options = {}) {
  const dir = options.recapsDir ? path.resolve(options.recapsDir) : getRecapsDir();
  const openedMap = (recapState && typeof recapState.opened === 'object' && recapState.opened) || {};

  let reports = [];
  let realBase = null;
  try {
    realBase = fs.realpathSync(dir);
  } catch {}

  if (realBase) {
    let entries = [];
    try {
      entries = fs.readdirSync(realBase, { withFileTypes: true });
    } catch {}

    for (const entry of entries) {
      if (entry.isSymbolicLink() || !entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue;
      const candidatePath = path.join(realBase, entry.name);
      const parsed = parseReportFile(candidatePath, entry.name, realBase);
      if (!parsed) continue;
      const openRecord = openedMap[parsed.fileName];
      const opened = Boolean(openRecord && openRecord.revisionKey === parsed.revisionKey);
      reports.push({
        ...parsed,
        opened,
        openedAt: opened ? Number(openRecord.openedAt || 0) : null
      });
    }
  }

  reports.sort((a, b) => {
    if (a.isoDate && b.isoDate && a.isoDate !== b.isoDate) {
      return b.isoDate.localeCompare(a.isoDate);
    }
    return b.mtimeMs - a.mtimeMs;
  });

  const latest = reports[0] || null;

  return {
    timestamp: Date.now(),
    dir,
    totalCount: reports.length,
    latest,
    reports: reports.slice(0, 6).map((r) => ({
      fileName: r.fileName,
      isoDate: r.isoDate,
      dateLabel: r.dateLabel,
      title: r.title,
      opened: r.opened,
      openedAt: r.openedAt,
      revisionKey: r.revisionKey,
      sizeKb: r.sizeKb
    }))
  };
}

function resolveRecapFile(fileName = null, options = {}) {
  const dir = options.recapsDir ? path.resolve(options.recapsDir) : getRecapsDir();
  if (!fs.existsSync(dir)) return null;

  if (fileName) {
    const clean = path.basename(String(fileName).trim());
    if (!clean.toLowerCase().endsWith('.md')) return null;
    const target = resolveContainedRecapPath(dir, path.resolve(dir, clean));
    if (!target) return null;
    return parseReportFile(target, clean);
  }

  const snap = getRecapSnapshot({}, { recapsDir: dir });
  return snap.latest || null;
}

function markRecapOpened(recapState, report) {
  const prev = (recapState && typeof recapState.opened === 'object' && recapState.opened) || {};
  return {
    opened: {
      ...prev,
      [report.fileName]: {
        revisionKey: report.revisionKey,
        openedAt: Date.now()
      }
    }
  };
}

function setRecapReadState(recapState, report, isRead) {
  const prev = { ...((recapState && typeof recapState.opened === 'object' && recapState.opened) || {}) };
  if (isRead) {
    prev[report.fileName] = {
      revisionKey: report.revisionKey,
      openedAt: Date.now()
    };
  } else {
    delete prev[report.fileName];
  }
  return { opened: prev };
}

function getRecapDocument(fileName = null, recapState = {}, options = {}) {
  const snapshot = getRecapSnapshot(recapState, options);
  const resolved = resolveRecapFile(fileName, options);
  if (!resolved) {
    return { ok: false, report: null, markdown: '', snapshot };
  }
  let markdown = '';
  try {
    markdown = fs.readFileSync(resolved.fullPath, 'utf8');
  } catch {
    return { ok: false, report: null, markdown: '', snapshot };
  }
  const openRecord = (recapState && recapState.opened && recapState.opened[resolved.fileName]) || null;
  const opened = Boolean(openRecord && openRecord.revisionKey === resolved.revisionKey);
  return {
    ok: true,
    report: {
      ...resolved,
      opened,
      openedAt: opened ? Number(openRecord.openedAt || 0) : null
    },
    markdown,
    snapshot
  };
}

module.exports = {
  getRecapsDir,
  getRecapSnapshot,
  getRecapDocument,
  resolveRecapFile,
  markRecapOpened,
  setRecapReadState
};
