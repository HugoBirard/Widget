// =============================================================================
// REAL-TIME ANTIGRAVITY AGENTS MONITOR (Zero external dependencies, cached)
// Reads local Antigravity brain/<id>/.system_generated/logs/transcript.jsonl
// and returns live status, focus, checklist steps, subagent hierarchy,
// recent tool activity, model, tokens, and elapsed timers.
// =============================================================================
const fs = require('fs');
const path = require('path');
const os = require('os');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SENDER_RE = /sender=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
const USER_REQ_RE = /<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/;
const CONVO_ID_RE = /conversationId["'\s:=]+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
const BROWSER_STEP_RE = /\[Browser Step (\d+)\]\s*(\{[\s\S]*)/;

const MODEL_DISPLAY_MAP = {
  'gemini-4-neon-high': 'Gemini Neon (High)',
  'gemini-4-neon-xhigh': 'Gemini Neon (XHigh)',
  'gemini-4-neon-medium': 'Gemini Neon (Medium)',
  'gemini-4-neon-low': 'Gemini Neon (Low)',
  'gemini-4-carbon-high': 'Gemini Carbon (High)',
  'gemini-4-carbon-medium': 'Gemini Carbon (Medium)',
  'gemini-4-carbon-low': 'Gemini Carbon (Low)',
  'gemini-4-hydrogen-tiered-high': 'Gemini Hydrogen (High)',
  'gemini-4-hydrogen-high': 'Gemini Hydrogen (High)',
  'gemini-4-hydrogen-medium': 'Gemini Hydrogen (Medium)',
  'gemini-4-hydrogen-low': 'Gemini Hydrogen (Low)',
  'gemini-4-helium-high': 'Gemini Helium (High)',
  'gemini-4-helium-medium': 'Gemini Helium (Medium)',
  'gemini-4-helium-low': 'Gemini Helium (Low)'
};

function getBrainDir() {
  const base = process.env.ANTIGRAVITY_APP_DATA_DIR || path.join(os.homedir(), '.gemini', 'antigravity');
  return path.join(base, 'brain');
}

function decodeArg(val) {
  if (typeof val !== 'string') return val;
  const s = val.trim();
  if (!s) return '';
  try {
    return JSON.parse(s);
  } catch {
    return val;
  }
}

function parseIsoTs(ts) {
  if (!ts) return null;
  const ms = Date.parse(ts);
  return Number.isFinite(ms) ? ms / 1000 : null;
}

function formatModelName(raw) {
  if (!raw) return '';
  const low = String(raw).toLowerCase();
  if (MODEL_DISPLAY_MAP[low]) return MODEL_DISPLAY_MAP[low];
  return String(raw)
    .replace(/tiered-/gi, '')
    .split('-')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

function truncate(text, limit = 110) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  return clean.slice(0, limit - 1).trimEnd() + '…';
}

function basenameFromPath(p) {
  if (!p) return '';
  return String(p).replace(/\\/g, '/').replace(/\/+$/, '').split('/').pop() || '';
}

function describeToolCall(name, rawArgs) {
  const args = {};
  if (rawArgs && typeof rawArgs === 'object') {
    for (const [k, v] of Object.entries(rawArgs)) {
      args[k] = decodeArg(v);
    }
  }

  if (name === 'update_focus') {
    return { kind: 'focus', label: 'Focus mis à jour', detail: String(args.focus || '').trim() };
  }
  if (name === 'update_steps') {
    const steps = Array.isArray(args.steps) ? args.steps : [];
    const done = steps.filter((s) => s && s.status === 'done').length;
    const active = steps.find((s) => s && s.status === 'in_progress')?.title;
    return {
      kind: 'steps',
      label: 'Plan mis à jour',
      detail: active ? `${done}/${steps.length} — ${active}` : `${done}/${steps.length} terminées`
    };
  }
  if (name === 'run_command') {
    const summary = String(args.toolSummary || '').trim();
    const cmd = String(args.CommandLine || '').trim();
    return {
      kind: 'command',
      label: summary ? `Commande : ${summary}` : 'Exécute une commande',
      detail: truncate(cmd, 130)
    };
  }
  if (name === 'read_file') {
    const p = String(args.Path || '');
    return { kind: 'tool', label: `Lit ${basenameFromPath(p) || 'un fichier'}`, detail: p };
  }
  if (name === 'write_file') {
    const p = String(args.Path || '');
    return { kind: 'edit', label: `Crée ${basenameFromPath(p) || 'un fichier'}`, detail: p };
  }
  if (name === 'edit_file') {
    const p = String(args.Path || '');
    return { kind: 'edit', label: `Modifie ${basenameFromPath(p) || 'un fichier'}`, detail: p };
  }
  if (name === 'search_web') {
    return { kind: 'web', label: 'Recherche web', detail: truncate(args.query || '', 120) };
  }
  if (name === 'invoke_subagent') {
    const role = String(args.Role || args.TypeName || 'Sous-agent');
    const tname = String(args.TypeName || '');
    const suffix = tname && !role.toLowerCase().includes(tname.toLowerCase()) ? ` (${tname})` : '';
    return { kind: 'subagent', label: `Sous-agent : ${role}${suffix}`, detail: truncate(args.Prompt || '', 120) };
  }
  if (name === 'send_message') {
    return { kind: 'message', label: 'Message à un agent', detail: truncate(args.Message || '', 120) };
  }
  if (name === 'ask_question') {
    const q = Array.isArray(args.questions) && args.questions[0] ? args.questions[0].question : '';
    return { kind: 'waiting', label: 'Pose une question', detail: truncate(q || '', 120) };
  }
  if (name === 'call_mcp_tool') {
    const srv = String(args.ServerName || '');
    const tool = String(args.ToolName || '');
    return { kind: 'tool', label: `MCP ${[srv, tool].filter(Boolean).join(':')}`, detail: '' };
  }
  if (name === 'run_workflow') {
    return { kind: 'subagent', label: 'Lance un workflow', detail: truncate(args.Description || '', 120) };
  }
  return { kind: 'tool', label: `Outil : ${name}`, detail: '' };
}

// Per-transcript parse cache: transcriptPath -> { mtimeMs, size, byteOffset, acc, parsed }
const parseCache = new Map();
const MAX_TRANSCRIPT_BYTES = 10 * 1024 * 1024;
const MAX_PARSE_CACHE_ENTRIES = 100;
const MAX_ACC_RECENT_EVENTS = 80;

function isContainedPath(baseDir, targetPath) {
  const base = process.platform === 'win32' ? baseDir.toLowerCase() : baseDir;
  const target = process.platform === 'win32' ? targetPath.toLowerCase() : targetPath;
  const rel = path.relative(base, target);
  return Boolean(rel) && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function setBoundedCache(key, value) {
  if (parseCache.has(key)) {
    parseCache.delete(key);
  } else if (parseCache.size >= MAX_PARSE_CACHE_ENTRIES) {
    const oldestKey = parseCache.keys().next().value;
    if (oldestKey !== undefined) parseCache.delete(oldestKey);
  }
  parseCache.set(key, value);
}

function createEmptyAccumulator() {
  return {
    stepCount: 0,
    firstUserRequest: '',
    isSubagent: false,
    parentId: null,
    subagentPrompt: '',
    modelRaw: '',
    focus: '',
    checklist: [],
    totalInput: 0,
    totalCache: 0,
    totalOutput: 0,
    startedTs: null,
    lastTs: null,
    lastAction: '',
    lastActionKind: 'idle',
    lastThinking: '',
    lastAssistantMsg: '',
    recentEvents: [],
    spawnedChildren: [],
    pendingSubagentCalls: [],
    waitingForUser: false,
    hasActiveStepStatus: false,
    lastStepIsError: false,
    lastPlannerCalledAsk: false,
    lastStepType: '',
    lastStepHasTools: false
  };
}

function cloneAccumulator(acc) {
  return {
    ...acc,
    checklist: acc.checklist.slice(),
    recentEvents: acc.recentEvents.slice(),
    spawnedChildren: acc.spawnedChildren.slice(),
    pendingSubagentCalls: acc.pendingSubagentCalls.slice()
  };
}

function applyStepToAccumulator(acc, step, agentId) {
  const idx = acc.stepCount++;
  const stepType = String(step.type || '');
  const stepStatus = String(step.status || '');
  const source = String(step.source || '');
  const ts = parseIsoTs(step.created_at);
  if (ts !== null) {
    if (acc.startedTs === null) acc.startedTs = ts;
    acc.lastTs = ts;
  }

  acc.lastStepType = stepType;
  acc.lastStepHasTools = Array.isArray(step.tool_calls) && step.tool_calls.length > 0;

  const stUpper = stepStatus.toUpperCase();
  acc.hasActiveStepStatus = stUpper === 'RUNNING' || stUpper === 'PENDING' || stUpper === 'IN_PROGRESS' || stUpper === 'EXECUTING';

  const content = String(step.content || '');

  if (idx === 0) {
    if (stepType === 'USER_INPUT' || source === 'USER_EXPLICIT') {
      const m = USER_REQ_RE.exec(content);
      acc.firstUserRequest = (m ? m[1] : content).trim();
    } else if (stepType === 'SYSTEM_MESSAGE' || source === 'SYSTEM') {
      const sm = SENDER_RE.exec(content);
      if (sm && sm[1].toLowerCase() !== agentId.toLowerCase()) {
        acc.isSubagent = true;
        acc.parentId = sm[1];
      }
      const cm = /content=([\s\S]+)/.exec(content);
      if (cm) {
        acc.subagentPrompt = cm[1].replace(/<\/SYSTEM_MESSAGE>[\s\S]*/, '').trim();
      }
    }
  }

  if (stepType === 'USER_INPUT' || source === 'USER_EXPLICIT') {
    acc.waitingForUser = false;
    acc.lastPlannerCalledAsk = false;
    acc.lastStepIsError = false;
    const m = USER_REQ_RE.exec(content);
    const reqTxt = (m ? m[1] : content).trim();
    if (!acc.firstUserRequest) acc.firstUserRequest = reqTxt;
    acc.lastAction = `Demande : ${truncate(reqTxt, 90)}`;
    acc.lastActionKind = 'user';
    acc.recentEvents.push({ ts, kind: 'user', label: 'Message utilisateur', detail: truncate(reqTxt, 140), status: 'done' });
  } else if (stepType === 'PLANNER_RESPONSE') {
    acc.lastStepIsError = stUpper === 'ERROR' || stUpper === 'FAILED';
    if (step.model) acc.modelRaw = String(step.model);
    acc.totalInput += Number(step.input_tokens || 0);
    acc.totalCache += Number(step.cache_read_tokens || 0);
    acc.totalOutput += Number(step.output_tokens || 0);

    const thinking = String(step.thinking || '').trim();
    if (thinking) {
      acc.lastThinking = truncate(thinking, 220);
      acc.recentEvents.push({ ts, kind: 'thought', label: 'Réflexion', detail: truncate(thinking, 180), status: 'done' });
    }

    const tcs = Array.isArray(step.tool_calls) ? step.tool_calls : [];
    acc.lastPlannerCalledAsk = false;

    for (const tc of tcs) {
      if (!tc || typeof tc !== 'object') continue;
      const tcName = String(tc.name || '');
      const tcArgs = tc.args && typeof tc.args === 'object' ? tc.args : {};
      const { kind, label, detail } = describeToolCall(tcName, tcArgs);

      if (tcName === 'update_focus') {
        const nf = String(decodeArg(tcArgs.focus) || '').trim();
        if (nf) {
          acc.focus = nf;
          acc.lastAction = nf;
          acc.lastActionKind = 'focus';
        }
      } else if (tcName === 'update_steps') {
        const parsedSteps = decodeArg(tcArgs.steps);
        if (Array.isArray(parsedSteps)) {
          acc.checklist = parsedSteps
            .filter((s) => s && typeof s === 'object' && s.title)
            .map((s) => ({ title: String(s.title), status: String(s.status || 'pending') }));
        }
      } else if (tcName === 'ask_question') {
        acc.waitingForUser = true;
        acc.lastPlannerCalledAsk = true;
        acc.lastAction = detail ? `${label} : ${detail}` : label;
        acc.lastActionKind = 'waiting';
      } else if (tcName === 'invoke_subagent') {
        acc.pendingSubagentCalls.push({
          role: String(decodeArg(tcArgs.Role) || ''),
          type: String(decodeArg(tcArgs.TypeName) || '')
        });
        acc.lastAction = label;
        acc.lastActionKind = 'subagent';
      } else {
        acc.lastAction = label;
        acc.lastActionKind = kind;
      }

      if (tcName !== 'update_focus' && tcName !== 'update_steps') {
        acc.recentEvents.push({
          ts,
          kind,
          label,
          detail,
          status: acc.hasActiveStepStatus ? 'running' : 'done'
        });
      }
    }

    if (content) {
      acc.lastAssistantMsg = truncate(content, 160);
      if (!tcs.length) {
        acc.lastAction = truncate(content, 100);
        acc.lastActionKind = 'message';
        acc.recentEvents.push({ ts, kind: 'message', label: 'Réponse', detail: truncate(content, 160), status: 'done' });
      }
      if (content.includes('BLOCKED') && (content.includes('AUTH_REQUIRED') || content.includes('PAYMENT_REQUIRED'))) {
        acc.waitingForUser = true;
      } else if (!acc.lastPlannerCalledAsk) {
        acc.waitingForUser = false;
      }
    } else if (tcs.length && !acc.lastPlannerCalledAsk) {
      acc.waitingForUser = false;
    }
  } else if (stepType === 'GENERIC') {
    const exitCode = step.exit_code;
    const isErr = stUpper === 'ERROR' || stUpper === 'FAILED' || (typeof exitCode === 'number' && exitCode !== 0);
    acc.lastStepIsError = isErr;

    if (acc.pendingSubagentCalls.length) {
      const cidMatch = CONVO_ID_RE.exec(content);
      if (cidMatch && cidMatch[1].toLowerCase() !== agentId.toLowerCase()) {
        const meta = acc.pendingSubagentCalls.shift();
        acc.spawnedChildren.push({ id: cidMatch[1], role: meta.role, type: meta.type });
      }
    }

    const bm = BROWSER_STEP_RE.exec(content);
    if (bm) {
      const stepNum = bm[1];
      let bIntent = '';
      let bUrl = '';
      try {
        const firstJsonLine = bm[2].split(/\r?\n/)[0];
        const bJson = JSON.parse(firstJsonLine);
        bIntent = String(bJson.intent || bJson.action || '');
        if (bJson.value && typeof bJson.value === 'object') {
          bUrl = String(bJson.value.url || bJson.value.title || '');
        }
      } catch {}
      const label = `Navigateur #${stepNum}`;
      const detail = truncate(bIntent || bUrl, 140);
      acc.lastAction = bIntent ? `${label} : ${truncate(bIntent, 80)}` : label;
      acc.lastActionKind = 'browser';
      acc.recentEvents.push({ ts, kind: 'browser', label, detail, status: isErr ? 'error' : 'done' });
    } else if (isErr) {
      acc.recentEvents.push({
        ts,
        kind: 'error',
        label: typeof exitCode === 'number' ? `Erreur (code ${exitCode})` : "Erreur d'étape",
        detail: truncate(content, 140),
        status: 'error'
      });
    }
  }

  if (acc.recentEvents.length > MAX_ACC_RECENT_EVENTS) {
    acc.recentEvents.splice(0, acc.recentEvents.length - MAX_ACC_RECENT_EVENTS);
  }
}

function readBytesFromOffset(filePath, startOffset, length) {
  let fd = null;
  try {
    const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0);
    fd = fs.openSync(filePath, flags);
    const buf = Buffer.alloc(length);
    let offset = 0;
    while (offset < length) {
      const bytesRead = fs.readSync(fd, buf, offset, length - offset, startOffset + offset);
      if (bytesRead <= 0) break;
      offset += bytesRead;
    }
    return buf.subarray(0, offset);
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function buildParsedFromAcc(acc, agentId, stat) {
  if (!acc.stepCount) return null;
  let title;
  if (acc.isSubagent) {
    title = truncate(acc.subagentPrompt, 54) || `Sous-agent ${agentId.slice(0, 8)}`;
  } else {
    const firstLine = (acc.firstUserRequest.split(/\r?\n/)[0] || '').trim();
    title = truncate(firstLine, 60) || `Agent ${agentId.slice(0, 8)}`;
  }

  const stepsTotal = acc.checklist.length;
  const stepsDone = acc.checklist.filter((s) => s.status === 'done').length;
  const activeStepTitle = acc.checklist.find((s) => s.status === 'in_progress')?.title || '';

  return {
    id: agentId,
    shortId: agentId.slice(0, 8),
    title,
    isSubagent: acc.isSubagent,
    parentId: acc.parentId,
    subagentRole: '',
    subagentType: '',
    model: formatModelName(acc.modelRaw),
    focus: acc.focus,
    currentAction: acc.lastAction,
    currentActionKind: acc.lastActionKind,
    lastThinking: acc.lastThinking,
    lastMessage: acc.lastAssistantMsg,
    steps: acc.checklist,
    stepsDone,
    stepsTotal,
    activeStepTitle,
    tokens: {
      input: acc.totalInput,
      cacheRead: acc.totalCache,
      output: acc.totalOutput,
      total: acc.totalInput + acc.totalCache + acc.totalOutput
    },
    startedAt: acc.startedTs || stat.birthtimeMs / 1000,
    lastActivityAt: Math.max(acc.lastTs || 0, stat.mtimeMs / 1000),
    stepCount: acc.stepCount,
    recentEvents: acc.recentEvents.slice(-30),
    spawnedChildren: acc.spawnedChildren,
    _waitingForUser: acc.waitingForUser,
    _hasActiveStepStatus: acc.hasActiveStepStatus,
    _lastStepIsError: acc.lastStepIsError,
    _lastStepType: acc.lastStepType,
    _lastStepHasTools: acc.lastStepHasTools,
    _lastPlannerCalledAsk: acc.lastPlannerCalledAsk
  };
}

function parseTranscript(agentId, transcriptPath, realBase = null) {
  let stat;
  try {
    stat = fs.lstatSync(transcriptPath);
    if (stat.isSymbolicLink() || !stat.isFile()) return null;
    if (stat.size > MAX_TRANSCRIPT_BYTES) return null;
  } catch {
    return null;
  }

  const cached = parseCache.get(transcriptPath);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    setBoundedCache(transcriptPath, cached);
    return cached.parsed;
  }

  // Only verify realpath containment on cache miss (new or modified file)
  if (realBase) {
    try {
      const realTarget = fs.realpathSync(transcriptPath);
      if (!isContainedPath(realBase, realTarget)) return null;
    } catch {
      return null;
    }
  }

  const canIncremental = Boolean(cached && cached.acc && typeof cached.byteOffset === 'number' && stat.size >= cached.size && stat.size > cached.byteOffset);
  const startOffset = canIncremental ? cached.byteOffset : 0;
  const readLen = stat.size - startOffset;

  let chunkBuf;
  try {
    chunkBuf = readLen > 0 ? readBytesFromOffset(transcriptPath, startOffset, readLen) : Buffer.alloc(0);
  } catch {
    return cached ? cached.parsed : null;
  }

  const acc = canIncremental ? cached.acc : createEmptyAccumulator();
  const lastNl = chunkBuf.lastIndexOf(0x0a);
  let nextByteOffset = startOffset;

  if (lastNl !== -1) {
    const completeText = chunkBuf.subarray(0, lastNl + 1).toString('utf8');
    nextByteOffset = startOffset + lastNl + 1;
    for (const line of completeText.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        applyStepToAccumulator(acc, JSON.parse(trimmed), agentId);
      } catch {
        // Ignore partially flushed JSONL line while an agent is mid-write
      }
    }
  }

  let viewAcc = acc;
  if (lastNl + 1 < chunkBuf.length) {
    const tailText = chunkBuf.subarray(lastNl + 1).toString('utf8').trim();
    if (tailText) {
      try {
        const tailStep = JSON.parse(tailText);
        viewAcc = cloneAccumulator(acc);
        applyStepToAccumulator(viewAcc, tailStep, agentId);
      } catch {
        // Ignore partially flushed JSONL line
      }
    }
  }

  const parsed = buildParsedFromAcc(viewAcc, agentId, stat);
  if (!parsed) return null;

  setBoundedCache(transcriptPath, { mtimeMs: stat.mtimeMs, size: stat.size, byteOffset: nextByteOffset, acc, parsed });
  return parsed;
}

function computeLiveStatus(agent, now) {
  const age = Math.max(0, now - Number(agent.lastActivityAt || 0));

  if (agent._waitingForUser && age < 3600) return 'waiting';
  if (agent._hasActiveStepStatus && age < 300) return 'running';

  const lastType = agent._lastStepType;
  if (age < 90) {
    if (lastType === 'USER_INPUT') return 'running';
    if (lastType === 'GENERIC' && !agent._lastStepIsError) return 'running';
    if (lastType === 'PLANNER_RESPONSE' && agent._lastStepHasTools && !agent._lastPlannerCalledAsk) return 'running';
  }
  if (age < 8 && agent.activeStepTitle) return 'running';
  if (agent._lastStepIsError && age < 1800) return 'error';
  return 'idle';
}

function getAgentsSnapshot(options = {}) {
  const now = Date.now() / 1000;
  const brainDir = options.brainDir || getBrainDir();
  const filterMode = options.filterMode || 'active_recent';
  const recentHours = Math.max(1, Number(options.recentHours || 24));
  const maxAgents = Math.max(1, Math.min(50, Number(options.maxAgents || 10)));
  const activityLogLimit = Math.max(1, Math.min(25, Number(options.activityLogLimit || 6)));
  const sortBy = options.sortBy || 'status_recent';
  const showSubagents = options.showSubagents !== false;
  const showThinking = options.showThinking !== false;

  const allAgents = new Map();
  const childRoleMap = new Map();

  let realBase = null;
  try {
    realBase = fs.realpathSync(brainDir);
  } catch {}

  if (realBase) {
    let entries = [];
    try {
      entries = fs.readdirSync(realBase, { withFileTypes: true });
    } catch {}

    for (const entry of entries) {
      if (entry.isSymbolicLink() || !entry.isDirectory() || !UUID_RE.test(entry.name)) continue;
      const tPath = path.join(realBase, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
      const parsed = parseTranscript(entry.name, tPath, realBase);
      if (!parsed) continue;

      const item = { ...parsed, subagents: [], runningSubagents: 0 };
      allAgents.set(entry.name, item);

      for (const child of item.spawnedChildren || []) {
        childRoleMap.set(child.id, {
          parentId: entry.name,
          role: child.role || '',
          type: child.type || ''
        });
      }
    }
  }

  for (const [aid, item] of allAgents.entries()) {
    const info = childRoleMap.get(aid);
    if (info) {
      if (!item.parentId && info.parentId !== aid) item.parentId = info.parentId;
      if (item.parentId && item.parentId !== aid) item.isSubagent = true;
      item.subagentRole = info.role;
      item.subagentType = info.type;
      if (info.role) item.title = info.role;
    }
    if (item.parentId === aid) {
      item.parentId = null;
      item.isSubagent = false;
    }
    if (item.isSubagent && !item.subagentType) {
      if ((item.recentEvents || []).some((ev) => ev.kind === 'browser')) {
        item.subagentType = 'browser';
        if (!item.subagentRole) item.subagentRole = 'Browser Agent';
      }
    }

    item.status = computeLiveStatus(item, now);
    item.idleSeconds = Math.max(0, Math.floor(now - Number(item.lastActivityAt || now)));

    let evs = item.recentEvents || [];
    if (!showThinking) evs = evs.filter((e) => e.kind !== 'thought');
    item.recentEvents = evs.slice(-activityLogLimit).reverse();
  }

  const createsCycle = (childId, parentId) => {
    const seen = new Set([childId]);
    let cur = parentId;
    while (cur) {
      if (seen.has(cur)) return true;
      seen.add(cur);
      cur = allAgents.get(cur)?.parentId || null;
    }
    return false;
  };

  const roots = [];
  const orphans = [];
  for (const [aid, item] of allAgents.entries()) {
    const pid = item.parentId;
    if (item.isSubagent && pid && allAgents.has(pid) && !createsCycle(aid, pid)) {
      if (showSubagents) allAgents.get(pid).subagents.push(item);
    } else if (item.isSubagent) {
      if (showSubagents) orphans.push(item);
    } else {
      roots.push(item);
    }
  }

  const rank = { running: 0, cancelling: 1, waiting: 2, error: 3, idle: 4 };
  for (const a of roots) {
    a.subagents.sort((x, y) => (rank[x.status] ?? 9) - (rank[y.status] ?? 9) || y.lastActivityAt - x.lastActivityAt);
    a.runningSubagents = a.subagents.filter((s) => s.status === 'running').length;
  }

  const allFlat = [...allAgents.values()];
  const summary = {
    running: allFlat.filter((a) => a.status === 'running' || a.status === 'cancelling').length,
    waiting: allFlat.filter((a) => a.status === 'waiting').length,
    error: allFlat.filter((a) => a.status === 'error').length,
    idle: allFlat.filter((a) => a.status === 'idle').length,
    total: allFlat.length,
    shown: 0
  };

  const recentCutoff = now - recentHours * 3600;
  let list = [...roots, ...orphans].filter((a) => {
    const hasActiveChild = a.subagents.some((s) => s.status === 'running' || s.status === 'waiting');
    if (filterMode === 'running_only') {
      return a.status === 'running' || a.status === 'cancelling' || a.status === 'waiting' || hasActiveChild;
    }
    if (filterMode === 'active_recent') {
      return a.status !== 'idle' || hasActiveChild || a.lastActivityAt >= recentCutoff;
    }
    return true;
  });

  if (sortBy === 'recent') {
    list.sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  } else if (sortBy === 'tokens') {
    list.sort((a, b) => (b.tokens?.total || 0) - (a.tokens?.total || 0));
  } else {
    list.sort((a, b) => {
      const ra = a.runningSubagents > 0 && a.status === 'idle' ? 0 : (rank[a.status] ?? 9);
      const rb = b.runningSubagents > 0 && b.status === 'idle' ? 0 : (rank[b.status] ?? 9);
      return ra - rb || b.lastActivityAt - a.lastActivityAt;
    });
  }

  list = list.slice(0, maxAgents);
  summary.shown = list.length;

  const stripPrivate = (a) => {
    const out = {};
    for (const [k, v] of Object.entries(a)) {
      if (!k.startsWith('_') && k !== 'spawnedChildren') out[k] = v;
    }
    out.subagents = (a.subagents || []).map(stripPrivate);
    return out;
  };

  return {
    timestamp: now,
    summary,
    agents: list.map(stripPrivate)
  };
}

function resolveAgentFolder(agentId) {
  const clean = String(agentId || '').trim();
  if (!UUID_RE.test(clean)) return null;
  const baseDir = getBrainDir();
  const full = path.join(baseDir, clean);
  try {
    const lst = fs.lstatSync(full);
    if (lst.isSymbolicLink() || !lst.isDirectory()) return null;
    const realBase = fs.realpathSync(baseDir);
    const realTarget = fs.realpathSync(full);
    if (!isContainedPath(realBase, realTarget)) return null;
    return realTarget;
  } catch {
    return null;
  }
}

module.exports = {
  getBrainDir,
  getAgentsSnapshot,
  resolveAgentFolder
};
