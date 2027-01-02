// =============================================================================
// HYPR STUDIO — EDITORIAL WEEKLY RECAP READER
// Renders ~/Documents/Antigravity-Recaps/*.md into a rich, structured visual
// editorial report with KPI cards, comparison tables, scroll-spy TOC, archive
// switcher, live search, read/unread toggle, and clean PDF/print layout.
// =============================================================================
(function (root) {
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  function formatInline(raw) {
    let s = esc(String(raw ?? '').replace(/\u0000/g, ''));
    // Inline code first (protect content from emphasis rules)
    const codeTokens = [];
    s = s.replace(/`([^`]+)`/g, (_m, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code class="rr-code-inline">${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });
    // Links [label](url) — strictly validate via new URL() (https: only), reject control chars/placeholders,
    // and tokenize generated HTML before emphasis rules so `*` / `**` inside URLs or attributes cannot corrupt markup
    const linkTokens = [];
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, rawHref) => {
      if (/[\u0000-\u001f\u007f]/.test(rawHref)) {
        return label;
      }
      const decodedHref = rawHref.replace(/&amp;/g, '&');
      let parsed = null;
      try {
        parsed = new URL(decodedHref);
      } catch {
        parsed = null;
      }
      const idx = linkTokens.length;
      if (parsed && parsed.protocol === 'https:') {
        const safeHref = esc(parsed.href);
        linkTokens.push(`<a class="rr-link" href="${safeHref}" data-ext-url="${safeHref}">${label} ↗</a>`);
      } else {
        linkTokens.push(`<span class="rr-file-pill" title="${esc(decodedHref)}">${label}</span>`);
      }
      return `\u0000LINK${idx}\u0000`;
    });
    // Bold + Italic
    s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    // Restore links first (so inline code inside link labels is also restored), then inline code
    s = s.replace(/\u0000LINK(\d+)\u0000/g, (_m, i) => linkTokens[Number(i)] || '');
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_m, i) => codeTokens[Number(i)] || '');
    return s;
  }

  function parseMarkdownToEditorial(md) {
    const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    let heroTitle = '';
    const heroMeta = [];
    const toc = [];
    const sections = [];
    let currentSection = { id: 'intro', num: '', title: '', blocks: [] };
    let i = 0;

    const pushSection = () => {
      if (currentSection.title || currentSection.blocks.length) {
        sections.push(currentSection);
      }
    };

    const isTableSep = (ln) => /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(ln || '');
    const splitRow = (ln) =>
      ln
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      // Skip blank lines & horizontal rules
      if (!trimmed || /^---+$/.test(trimmed)) {
        i += 1;
        continue;
      }

      // Main H1 title
      if (!heroTitle && trimmed.startsWith('# ')) {
        heroTitle = trimmed.slice(2).trim();
        i += 1;
        continue;
      }

      // Top metadata blockquotes right under H1 (before first H2)
      if (!sections.length && !currentSection.title && trimmed.startsWith('>')) {
        const metaLine = trimmed.replace(/^>\s*/, '').trim();
        if (metaLine) heroMeta.push(metaLine);
        i += 1;
        continue;
      }

      // H2 -> new editorial section
      if (trimmed.startsWith('## ')) {
        pushSection();
        const rawTitle = trimmed.slice(3).trim();
        const numMatch = /^(\d+)\.\s*(.+)$/.exec(rawTitle);
        const num = numMatch ? String(numMatch[1]).padStart(2, '0') : '';
        const cleanTitle = numMatch ? numMatch[2].trim() : rawTitle;
        const secId = `sec-${toc.length + 1}`;
        toc.push({ id: secId, num, title: cleanTitle });
        currentSection = { id: secId, num, title: cleanTitle, blocks: [] };
        i += 1;
        continue;
      }

      // H3 subheading
      if (trimmed.startsWith('### ')) {
        const sub = trimmed.slice(4).trim();
        currentSection.blocks.push({ type: 'h3', text: sub });
        i += 1;
        continue;
      }

      // Fenced code block
      if (trimmed.startsWith('```')) {
        const lang = trimmed.slice(3).trim();
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        currentSection.blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
        continue;
      }

      // Blockquote callout
      if (trimmed.startsWith('>')) {
        const qLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          qLines.push(lines[i].trim().replace(/^>\s*/, ''));
          i += 1;
        }
        currentSection.blocks.push({ type: 'quote', lines: qLines });
        continue;
      }

      // Markdown table
      if (trimmed.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const headers = splitRow(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
          rows.push(splitRow(lines[i]));
          i += 1;
        }
        currentSection.blocks.push({ type: 'table', headers, rows });
        continue;
      }

      // Unordered list (supports 1 nested level)
      if (/^[-*•]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length) {
          const cur = lines[i];
          const curTrim = cur.trim();
          if (!curTrim) break;
          const indent = cur.length - cur.trimStart().length;
          if (/^[-*•]\s+/.test(curTrim)) {
            const text = curTrim.replace(/^[-*•]\s+/, '');
            if (indent >= 2 && items.length) {
              items[items.length - 1].children.push(text);
            } else {
              items.push({ text, children: [] });
            }
            i += 1;
          } else {
            break;
          }
        }
        currentSection.blocks.push({ type: 'ul', items });
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length) {
          const cur = lines[i];
          const curTrim = cur.trim();
          if (!curTrim) break;
          const m = /^(\d+)\.\s+(.+)$/.exec(curTrim);
          if (m) {
            items.push({ num: m[1], text: m[2] });
            i += 1;
          } else {
            break;
          }
        }
        currentSection.blocks.push({ type: 'ol', items });
        continue;
      }

      // Normal paragraph
      const pLines = [trimmed];
      i += 1;
      while (i < lines.length) {
        const nxt = lines[i].trim();
        if (!nxt || nxt.startsWith('#') || nxt.startsWith('>') || nxt.startsWith('```') || /^[-*•]\s+/.test(nxt) || /^\d+\.\s+/.test(nxt) || /^---+$/.test(nxt)) {
          break;
        }
        if (nxt.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) break;
        pLines.push(nxt);
        i += 1;
      }
      currentSection.blocks.push({ type: 'p', text: pLines.join(' ') });
    }
    pushSection();

    // Estimate reading time (~200 words/min)
    const words = String(md || '').trim().split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.round(words / 200));

    return { heroTitle, heroMeta, toc, sections, words, readMin };
  }

  function renderKpiGrid(items) {
    const cards = items.map((it) => {
      const m = /^\*\*([^*]+)\*\*\s*:\s*(.+)$/.exec(it.text.trim());
      if (!m) {
        return `<div class="rr-kpi-card"><div class="rr-kpi-val">${formatInline(it.text)}</div></div>`;
      }
      const label = m[1].trim();
      const rawVal = m[2].trim();
      const leadNum = /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(rawVal);
      if (leadNum) {
        const big = leadNum[1];
        const rest = leadNum[2].trim();
        return `
          <div class="rr-kpi-card">
            <div class="rr-kpi-label">${esc(label)}</div>
            <div class="rr-kpi-num">${esc(big)}</div>
            ${rest ? `<div class="rr-kpi-sub">${formatInline(rest)}</div>` : ''}
          </div>
        `;
      }
      return `
        <div class="rr-kpi-card">
          <div class="rr-kpi-label">${esc(label)}</div>
          <div class="rr-kpi-val">${formatInline(rawVal)}</div>
        </div>
      `;
    });
    return `<div class="rr-kpi-grid">${cards.join('')}</div>`;
  }

  function renderDiagramBlock(lang, rawCode) {
    const cleanLang = String(lang || '').trim().toLowerCase();
    const rawLines = String(rawCode || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let mode = '';
    if (cleanLang.startsWith('diagram')) {
      const parts = cleanLang.split(/\s+/);
      mode = (parts[1] || 'flow').toLowerCase();
    } else if (cleanLang === 'mermaid') {
      mode = 'mermaid';
    } else {
      return null;
    }

    let title = '';
    const bodyLines = [];
    for (const ln of rawLines) {
      const tm = /^title\s*:\s*(.+)$/i.exec(ln);
      if (tm && !title) {
        title = tm[1].trim();
        continue;
      }
      const modeOverride = /^type\s*:\s*(flow|layers|bars|split|adoption|matrix)$/i.exec(ln);
      if (modeOverride) {
        mode = modeOverride[1].toLowerCase();
        continue;
      }
      bodyLines.push(ln);
    }

    const validTone = (t) => (['accent', 'emerald', 'violet', 'amber', 'rose'].includes(t) ? t : 'accent');

    const headerHtml = title
      ? `<div class="rr-diag-head"><span class="rr-diag-badge">SCHÉMA</span><span class="rr-diag-title">${esc(title)}</span></div>`
      : '';

    const arrowSvg = `<svg class="rr-arrow-svg" viewBox="0 0 28 16" fill="none" aria-hidden="true"><path d="M2 8H24M24 8L18 3M24 8L18 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const downArrowSvg = `<svg class="rr-down-svg" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2V17M10 17L5 12M10 17L15 12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    if (mode === 'matrix') {
      const rows = [];
      for (const ln of bodyLines) {
        const m = /^row\s*:\s*(.+)$/i.exec(ln);
        const payload = m ? m[1] : ln;
        const cols = payload.split('|').map((c) => c.trim());
        if (cols.length < 5) continue;
        const feature = cols[0];
        const project = cols[1];
        const youVal = cols[2];
        const agentVal = cols[3];
        const extVal = cols[4];
        const rawSt = (cols[5] || 'used').toLowerCase();
        const status = rawSt === 'used' || rawSt === 'ok'
          ? 'used'
          : (rawSt === 'partial' || rawSt === 'wip' ? 'partial' : 'unused');
        rows.push({ feature, project, youVal, agentVal, extVal, status });
      }
      if (!rows.length) return null;
      const statusLbl = { used: '● Utilisée', partial: '◐ Partielle', unused: '○ Non utilisée' };
      const trs = rows
        .map(
          (r) => `
          <tr class="rr-mx-row is-${r.status}">
            <td>
              <div class="rr-mx-feat">${esc(r.feature)}</div>
              <span class="rr-ad-cat">${esc(r.project)}</span>
            </td>
            <td class="rr-mx-you">${formatInline(r.youVal)}</td>
            <td class="rr-mx-agent">${formatInline(r.agentVal)}</td>
            <td class="rr-mx-ext">${formatInline(r.extVal)}</td>
            <td><span class="rr-ad-pill is-${r.status}">${statusLbl[r.status]}</span></td>
          </tr>
        `
        )
        .join('');
      return `
        <figure class="rr-diagram rr-diag-matrix">
          ${headerHtml}
          <div class="rr-table-wrap rr-mx-wrap">
            <table class="rr-table rr-mx-table">
              <thead>
                <tr>
                  <th>Feature & Projet</th>
                  <th>👤 Toi (Usage perso)</th>
                  <th>🤖 Antigravity</th>
                  <th>🌍 Autres personnes (externe)</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>${trs}</tbody>
            </table>
          </div>
        </figure>
      `;
    }

    if (mode === 'split') {
      const cards = [];
      for (const ln of bodyLines) {
        const m = /^card\s*:\s*(.+)$/i.exec(ln);
        const payload = m ? m[1] : ln;
        const cols = payload.split('|').map((c) => c.trim());
        if (cols.length < 3) continue;
        const label = cols[0];
        const tone = validTone(cols[1].toLowerCase());
        const metric = cols[2];
        const details = (cols[3] || '')
          .split(';')
          .map((d) => d.trim())
          .filter(Boolean);
        cards.push({ label, tone, metric, details });
      }
      if (!cards.length) return null;
      const cardsHtml = cards
        .map((c) => {
          const detHtml = c.details.length
            ? `<ul class="rr-split-list">${c.details.map((d) => `<li>${formatInline(d)}</li>`).join('')}</ul>`
            : '';
          return `
            <div class="rr-split-card tone-${c.tone}">
              <div class="rr-split-lbl">${esc(c.label)}</div>
              <div class="rr-split-metric">${esc(c.metric)}</div>
              ${detHtml}
            </div>
          `;
        })
        .join('');
      return `<figure class="rr-diagram rr-diag-split">${headerHtml}<div class="rr-split-grid">${cardsHtml}</div></figure>`;
    }

    if (mode === 'adoption') {
      const items = [];
      for (const ln of bodyLines) {
        const m = /^feature\s*:\s*(.+)$/i.exec(ln);
        const payload = m ? m[1] : ln;
        const cols = payload.split('|').map((c) => c.trim());
        if (cols.length < 2) continue;
        const name = cols[0];
        const rawSt = (cols[1] || '').toLowerCase();
        const status = rawSt === 'used' || rawSt === 'ok' || rawSt === 'active'
          ? 'used'
          : (rawSt === 'partial' || rawSt === 'wip' ? 'partial' : 'unused');
        const proof = cols[2] || '';
        const cat = cols[3] || '';
        items.push({ name, status, proof, cat });
      }
      if (!items.length) return null;
      const usedN = items.filter((x) => x.status === 'used').length;
      const partN = items.filter((x) => x.status === 'partial').length;
      const unN = items.filter((x) => x.status === 'unused').length;
      const statusLabel = { used: '● Utilisée', partial: '◐ Partielle', unused: '○ Non utilisée' };
      const sumPills = [
        usedN ? `<span class="rr-ad-sum is-used">${usedN} utilisée${usedN > 1 ? 's' : ''}</span>` : '',
        partN ? `<span class="rr-ad-sum is-partial">${partN} partielle${partN > 1 ? 's' : ''}</span>` : '',
        unN ? `<span class="rr-ad-sum is-unused">${unN} non utilisée${unN > 1 ? 's' : ''}</span>` : ''
      ].filter(Boolean).join('');

      const rowsHtml = items
        .map(
          (it) => `
          <div class="rr-ad-row is-${it.status}">
            <div class="rr-ad-main">
              <div class="rr-ad-top">
                <span class="rr-ad-name">${esc(it.name)}</span>
                ${it.cat ? `<span class="rr-ad-cat">${esc(it.cat)}</span>` : ''}
              </div>
              ${it.proof ? `<div class="rr-ad-proof">${formatInline(it.proof)}</div>` : ''}
            </div>
            <span class="rr-ad-pill is-${it.status}">${statusLabel[it.status]}</span>
          </div>
        `
        )
        .join('');

      const headWithSummary = `
        <div class="rr-diag-head rr-ad-head">
          <div class="rr-diag-head-left">
            <span class="rr-diag-badge">ADOPTION</span>
            ${title ? `<span class="rr-diag-title">${esc(title)}</span>` : ''}
          </div>
          <div class="rr-ad-sums">${sumPills}</div>
        </div>
      `;
      return `<figure class="rr-diagram rr-diag-adoption">${headWithSummary}<div class="rr-ad-list">${rowsHtml}</div></figure>`;
    }

    if (mode === 'bars') {
      const items = [];
      for (const ln of bodyLines) {
        const cols = ln.split('|').map((c) => c.trim());
        if (cols.length < 2) continue;
        const val = Number(cols[1]);
        if (!Number.isFinite(val)) continue;
        items.push({
          label: cols[0],
          value: val,
          detail: cols[2] || '',
          tone: validTone((cols[3] || 'accent').toLowerCase())
        });
      }
      if (!items.length) return null;
      const maxVal = Math.max(1, ...items.map((x) => x.value));
      const rowsHtml = items
        .map((it) => {
          const pct = Math.max(6, Math.round((it.value / maxVal) * 100));
          return `
            <div class="rr-bar-row tone-${it.tone}">
              <div class="rr-bar-top">
                <span class="rr-bar-label">${esc(it.label)}</span>
                <span class="rr-bar-detail">${esc(it.detail)}</span>
                <span class="rr-bar-num">${esc(it.value)}</span>
              </div>
              <div class="rr-bar-track">
                <div class="rr-bar-fill" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join('');
      return `<figure class="rr-diagram rr-diag-bars">${headerHtml}<div class="rr-bars-list">${rowsHtml}</div></figure>`;
    }

    if (mode === 'layers') {
      const layers = [];
      for (const ln of bodyLines) {
        const m = /^layer\s*:\s*(.+)$/i.exec(ln);
        const payload = m ? m[1] : ln;
        const cols = payload.split('|').map((c) => c.trim());
        if (cols.length < 2) continue;
        const name = cols[0];
        let tone = 'accent';
        let chipsRaw = cols[1];
        if (cols.length >= 3) {
          tone = validTone(cols[1].toLowerCase());
          chipsRaw = cols.slice(2).join(' ; ');
        }
        const chips = chipsRaw
          .split(';')
          .map((c) => c.trim())
          .filter(Boolean);
        layers.push({ name, tone, chips });
      }
      if (!layers.length) return null;
      const stackHtml = layers
        .map((ly, idx) => {
          const chipsHtml = ly.chips
            .map((c) => {
              const parts = c.split('::').map((p) => p.trim());
              if (parts.length >= 2) {
                return `<div class="rr-layer-chip"><strong>${esc(parts[0])}</strong><span>${esc(parts[1])}</span></div>`;
              }
              return `<div class="rr-layer-chip"><strong>${esc(c)}</strong></div>`;
            })
            .join('');
          const connector = idx < layers.length - 1 ? `<div class="rr-layer-conn">${downArrowSvg}</div>` : '';
          return `
            <div class="rr-layer tone-${ly.tone}">
              <div class="rr-layer-head">
                <span class="rr-layer-idx">0${idx + 1}</span>
                <span class="rr-layer-name">${esc(ly.name)}</span>
              </div>
              <div class="rr-layer-chips">${chipsHtml}</div>
            </div>
            ${connector}
          `;
        })
        .join('');
      return `<figure class="rr-diagram rr-diag-layers">${headerHtml}<div class="rr-layers-stack">${stackHtml}</div></figure>`;
    }

    // Flow mode (also parses simple Mermaid flowchart LR/TD lines!)
    const rows = [];
    for (const ln of bodyLines) {
      if (mode === 'mermaid' && /^(?:flowchart|graph)\s+/i.test(ln)) continue;
      const rowLabelMatch = /^row\s*:\s*([^|]+)\|\s*(.+)$/i.exec(ln);
      const rowLabel = rowLabelMatch ? rowLabelMatch[1].trim() : '';
      const expr = rowLabelMatch ? rowLabelMatch[2].trim() : ln;

      // Split on arrows: --> or -- label -->
      const tokens = expr.split(/\s*--(?:\s*([^->]+?)\s*)?-->\s*/);
      if (tokens.length < 2) continue;

      const steps = [];
      for (let t = 0; t < tokens.length; t += 2) {
        const rawNode = (tokens[t] || '').trim();
        const edgeLabel = (tokens[t + 1] || '').trim();
        if (!rawNode) continue;

        let inner = rawNode;
        const br = /\[([\s\S]+)\]/.exec(rawNode);
        if (br) inner = br[1];
        inner = inner.replace(/^["']|["']$/g, '').trim();

        const parts = inner.split('|').map((p) => p.trim()).filter(Boolean);
        let tone = 'accent';
        if (parts.length >= 2 && /^(accent|emerald|violet|amber|rose)$/i.test(parts[parts.length - 1])) {
          tone = parts.pop().toLowerCase();
        }
        const nodeTitle = parts[0] || inner;
        const nodeSub = parts.slice(1).join(' · ');
        steps.push({ title: nodeTitle, sub: nodeSub, tone, edgeLabel });
      }
      if (steps.length) rows.push({ rowLabel, steps });
    }

    if (!rows.length) return null;

    const rowsHtml = rows
      .map((r) => {
        const nodesHtml = r.steps
          .map((st, idx) => {
            const arrow =
              idx < r.steps.length - 1
                ? `<div class="rr-flow-edge">${st.edgeLabel ? `<span class="rr-edge-lbl">${esc(st.edgeLabel)}</span>` : ''}${arrowSvg}</div>`
                : '';
            return `
              <div class="rr-flow-node tone-${st.tone}">
                <div class="rr-node-title">${esc(st.title)}</div>
                ${st.sub ? `<div class="rr-node-sub">${esc(st.sub)}</div>` : ''}
              </div>
              ${arrow}
            `;
          })
          .join('');
        return `
          <div class="rr-flow-lane">
            ${r.rowLabel ? `<div class="rr-flow-lane-lbl">${esc(r.rowLabel)}</div>` : ''}
            <div class="rr-flow-row">${nodesHtml}</div>
          </div>
        `;
      })
      .join('');

    return `<figure class="rr-diagram rr-diag-flow">${headerHtml}<div class="rr-flow-wrap">${rowsHtml}</div></figure>`;
  }

  function renderSectionBlocks(sec) {
    const out = [];
    const blocks = sec.blocks || [];
    for (let idx = 0; idx < blocks.length; idx++) {
      const b = blocks[idx];

      // Smart upgrade: "Chiffres clés" + bullet list -> Bento KPI cards!
      if (b.type === 'h3' && /chiffres\s+cl[ée]s/i.test(b.text) && blocks[idx + 1]?.type === 'ul') {
        out.push(`<div class="rr-subhead rr-kpi-head"><span class="rr-sub-dot"></span>${formatInline(b.text)}</div>`);
        out.push(renderKpiGrid(blocks[idx + 1].items));
        idx += 1;
        continue;
      }

      if (b.type === 'h3') {
        out.push(`<h3 class="rr-h3">${formatInline(b.text)}</h3>`);
      } else if (b.type === 'p') {
        out.push(`<p class="rr-p">${formatInline(b.text)}</p>`);
      } else if (b.type === 'quote') {
        out.push(`<blockquote class="rr-quote">${b.lines.map((l) => `<div>${formatInline(l)}</div>`).join('')}</blockquote>`);
      } else if (b.type === 'code') {
        const diagHtml = renderDiagramBlock(b.lang, b.code);
        if (diagHtml) {
          out.push(diagHtml);
        } else {
          const cid = `code-${sec.id}-${idx}`;
          out.push(`
            <div class="rr-code-block">
              <div class="rr-code-bar">
                <span>${esc(b.lang || 'code')}</span>
                <button class="rr-copy-btn" data-copy-target="${cid}">Copier</button>
              </div>
              <pre id="${cid}"><code>${esc(b.code)}</code></pre>
            </div>
          `);
        }
      } else if (b.type === 'table') {
        const ths = b.headers.map((h) => `<th>${formatInline(h)}</th>`).join('');
        const trs = b.rows
          .map((row) => `<tr>${b.headers.map((_h, ci) => `<td>${formatInline(row[ci] || '')}</td>`).join('')}</tr>`)
          .join('');
        out.push(`
          <div class="rr-table-wrap">
            <table class="rr-table">
              <thead><tr>${ths}</tr></thead>
              <tbody>${trs}</tbody>
            </table>
          </div>
        `);
      } else if (b.type === 'ul') {
        const lis = b.items
          .map((it) => {
            const sub = it.children?.length
              ? `<ul class="rr-sublist">${it.children.map((c) => `<li>${formatInline(c)}</li>`).join('')}</ul>`
              : '';
            return `<li><span class="rr-li-txt">${formatInline(it.text)}</span>${sub}</li>`;
          })
          .join('');
        out.push(`<ul class="rr-list">${lis}</ul>`);
      } else if (b.type === 'ol') {
        // Detect dated timeline items like "**22 déc.** — ..."
        const isTimeline = b.items.length >= 3 && b.items.some((it) => /^\*\*\d{1,2}[^*]*\*\*\s*[—–-]/.test(it.text.trim()));
        if (isTimeline) {
          const tItems = b.items
            .map((it) => {
              const m = /^\*\*([^*]+)\*\*\s*[—–-]\s*(.+)$/.exec(it.text.trim());
              if (m) {
                return `
                  <div class="rr-tl-item">
                    <div class="rr-tl-dot"></div>
                    <div class="rr-tl-date">${esc(m[1].trim())}</div>
                    <div class="rr-tl-body">${formatInline(m[2].trim())}</div>
                  </div>
                `;
              }
              return `
                <div class="rr-tl-item">
                  <div class="rr-tl-dot"></div>
                  <div class="rr-tl-date">#${esc(it.num)}</div>
                  <div class="rr-tl-body">${formatInline(it.text)}</div>
                </div>
              `;
            })
            .join('');
          out.push(`<div class="rr-timeline">${tItems}</div>`);
        } else {
          const lis = b.items
            .map((it) => `<li><span class="rr-ol-num">${esc(it.num)}</span><span class="rr-li-txt">${formatInline(it.text)}</span></li>`)
            .join('');
          out.push(`<ol class="rr-olist">${lis}</ol>`);
        }
      }
    }
    return out.join('');
  }

  function formatOpenedWhen(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) return `Ouvert à ${hh}:${mm}`;
    const months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    return `Ouvert le ${d.getDate()} ${months[d.getMonth()]}`;
  }

  function mountRecapReader(container, api, initialState, initialFile = null) {
    document.body.classList.add('recap-reader-mode');

    let currentFile = initialFile || null;
    let currentDoc = null;
    let searchQuery = '';

    const loadDoc = async (fileName = null, markRead = false) => {
      if (markRead && fileName && typeof api.toggleRecapRead === 'function') {
        await api.toggleRecapRead(fileName, true);
      }
      const doc = typeof api.getRecapDoc === 'function' ? await api.getRecapDoc(fileName) : null;
      currentDoc = doc;
      if (doc?.report?.fileName) {
        currentFile = doc.report.fileName;
        document.title = `${doc.report.dateLabel} — Rapport Hebdomadaire Antigravity`;
      }
      render();
    };

    const applySearchHighlight = (rootEl, query) => {
      const q = String(query || '').trim();
      const countEl = container.querySelector('[data-role="search-count"]');
      if (!q) {
        if (countEl) countEl.textContent = '';
        return;
      }
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escaped, 'gi');
      let hits = 0;

      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let n;
      while ((n = walker.nextNode())) {
        if (!n.nodeValue || !n.nodeValue.trim()) continue;
        if (n.parentElement && n.parentElement.closest('script, style, button')) continue;
        nodes.push(n);
      }

      for (const txtNode of nodes) {
        const val = txtNode.nodeValue;
        re.lastIndex = 0;
        if (!re.test(val)) continue;
        re.lastIndex = 0;
        const frag = document.createDocumentFragment();
        let lastIdx = 0;
        let m;
        while ((m = re.exec(val)) !== null) {
          if (m.index > lastIdx) frag.appendChild(document.createTextNode(val.slice(lastIdx, m.index)));
          const mark = document.createElement('mark');
          mark.className = 'rr-hl';
          mark.textContent = m[0];
          frag.appendChild(mark);
          hits += 1;
          lastIdx = m.index + m[0].length;
        }
        if (lastIdx < val.length) frag.appendChild(document.createTextNode(val.slice(lastIdx)));
        txtNode.parentNode.replaceChild(frag, txtNode);
      }

      if (countEl) countEl.textContent = hits > 0 ? `${hits}` : '0';
      const firstHit = rootEl.querySelector('mark.rr-hl');
      if (firstHit) firstHit.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const render = () => {
      const report = currentDoc?.report || null;
      const snapshot = currentDoc?.snapshot || { reports: [] };
      const archives = snapshot.reports || [];

      if (!report) {
        container.innerHTML = `
          <div class="rr-shell">
            <div class="rr-empty-screen">
              <div class="rr-empty-ico">◈</div>
              <h1>Aucun rapport hebdomadaire disponible</h1>
              <p>Les bilans automatiques générés chaque dimanche à 09:00 apparaîtront ici dès leur création dans <code>Documents\\Antigravity-Recaps</code>.</p>
              <button class="rr-btn primary" data-rr-act="open-folder">📁 Ouvrir le dossier Recaps</button>
            </div>
          </div>
        `;
        return;
      }

      const parsed = parseMarkdownToEditorial(currentDoc.markdown);
      const isOpened = Boolean(report.opened);
      const openedWhen = formatOpenedWhen(report.openedAt);

      const tocHtml = parsed.toc
        .map(
          (t, idx) => `
          <button class="rr-toc-item ${idx === 0 ? 'active' : ''}" data-rr-scroll="${esc(t.id)}">
            ${t.num ? `<span class="rr-toc-num">${esc(t.num)}</span>` : '<span class="rr-toc-dot"></span>'}
            <span class="rr-toc-label">${esc(t.title)}</span>
          </button>
        `
        )
        .join('');

      const archivesHtml = archives
        .map((r) => {
          const isCur = r.fileName === report.fileName;
          return `
            <button class="rr-arch-item ${isCur ? 'active' : ''} ${r.opened ? 'is-opened' : 'is-unread'}" data-rr-file="${esc(r.fileName)}">
              <div class="rr-arch-row">
                <span class="rr-arch-date">${esc(r.dateLabel)}</span>
                <span class="rr-arch-badge ${r.opened ? 'is-opened' : 'is-unread'}">${r.opened ? '✓ Lu' : 'Nouveau'}</span>
              </div>
              <div class="rr-arch-meta">${esc(r.fileName)} · ${r.sizeKb} Ko</div>
            </button>
          `;
        })
        .join('');

      const sectionsHtml = parsed.sections
        .map((sec) => {
          const body = renderSectionBlocks(sec);
          if (!sec.title) {
            return `<div class="rr-intro-block">${body}</div>`;
          }
          return `
            <section class="rr-section" id="${esc(sec.id)}" data-rr-sec="${esc(sec.id)}">
              <div class="rr-sec-head">
                ${sec.num ? `<span class="rr-sec-num">${esc(sec.num)}</span>` : ''}
                <h2 class="rr-h2">${formatInline(sec.title)}</h2>
              </div>
              <div class="rr-sec-body">${body}</div>
            </section>
          `;
        })
        .join('');

      container.innerHTML = `
        <div class="rr-shell">
          <div class="rr-progress-track"><div class="rr-progress-fill" data-role="progress"></div></div>

          <aside class="rr-sidebar">
            <div class="rr-brand">
              <span class="rr-brand-ico">◈</span>
              <div>
                <div class="rr-brand-title">Antigravity Recaps</div>
                <div class="rr-brand-sub">Bilan hebdomadaire</div>
              </div>
            </div>

            <div class="rr-search-box">
              <span class="rr-search-ico">⌕</span>
              <input type="text" class="rr-search-input" data-role="search" placeholder="Rechercher…" value="${esc(searchQuery)}" />
              <span class="rr-search-count" data-role="search-count"></span>
            </div>

            <div class="rr-side-group">
              <div class="rr-side-title">Sommaire</div>
              <nav class="rr-toc" data-role="toc">${tocHtml}</nav>
            </div>

            <div class="rr-side-group rr-arch-group">
              <div class="rr-side-title">Rapports (${archives.length})</div>
              <div class="rr-arch-list">${archivesHtml}</div>
            </div>
          </aside>

          <main class="rr-main" data-role="scroll-main">
            <article class="rr-article" data-role="article">
              <header class="rr-hero ${isOpened ? 'is-opened' : 'is-unread'}">
                <div class="rr-hero-top-bar">
                  <div class="rr-hero-pills">
                    <span class="rr-eyebrow">◈ Rapport Hebdomadaire</span>
                    <span class="rr-state-pill ${isOpened ? 'is-opened' : 'is-unread'}">
                      ${isOpened ? `✓ ${esc(openedWhen || 'Déjà ouvert')}` : '● Nouveau rapport'}
                    </span>
                  </div>
                  <div class="rr-hero-actions">
                    <button class="rr-btn" data-rr-act="toggle-read" title="${isOpened ? 'Marquer comme non lu sur le widget' : 'Marquer comme lu'}">
                      ${isOpened ? '↺ Marquer non lu' : '✓ Marquer lu'}
                    </button>
                    <button class="rr-btn" data-rr-act="print" title="Imprimer ou enregistrer en PDF">🖨 PDF</button>
                    <button class="rr-btn" data-rr-act="open-raw" title="Ouvrir le fichier Markdown brut">✎ .md</button>
                    <button class="rr-btn" data-rr-act="open-folder" title="Ouvrir le dossier Antigravity-Recaps">📁</button>
                  </div>
                </div>

                <h1 class="rr-title">${formatInline(parsed.heroTitle || report.title)}</h1>
                ${report.period ? `<div class="rr-period-line">${esc(report.period)}</div>` : ''}

                <div class="rr-meta-strip">
                  <span class="rr-meta-chip">📅 ${esc(report.dateLabel)}</span>
                  <span class="rr-meta-chip">📑 ${parsed.toc.length || report.sectionsCount} sections</span>
                  <span class="rr-meta-chip">⏱ ~${parsed.readMin} min de lecture</span>
                  <span class="rr-meta-chip">📄 ${report.sizeKb} Ko</span>
                </div>
              </header>

              <div class="rr-content" data-role="content">
                ${sectionsHtml}
              </div>

              <footer class="rr-footer-bar">
                <span>Fichier source : <code>${esc(report.fileName)}</code></span>
                <span>Prochain bilan automatique : chaque dimanche à 09:00</span>
              </footer>
            </article>
          </main>
        </div>
      `;

      const mainEl = container.querySelector('[data-role="scroll-main"]');
      const progEl = container.querySelector('[data-role="progress"]');
      const contentEl = container.querySelector('[data-role="content"]');
      const searchEl = container.querySelector('[data-role="search"]');

      if (searchQuery && contentEl) {
        applySearchHighlight(contentEl, searchQuery);
      }

      // Scroll progress & TOC scroll-spy
      if (mainEl) {
        const onScroll = () => {
          const max = Math.max(1, mainEl.scrollHeight - mainEl.clientHeight);
          const pct = Math.min(100, Math.max(0, (mainEl.scrollTop / max) * 100));
          if (progEl) progEl.style.width = `${pct}%`;

          const secs = [...mainEl.querySelectorAll('[data-rr-sec]')];
          let activeId = secs[0]?.dataset.rrSec || '';
          const threshold = mainEl.scrollTop + 130;
          for (const s of secs) {
            if (s.offsetTop <= threshold) activeId = s.dataset.rrSec;
          }
          container.querySelectorAll('[data-rr-scroll]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.rrScroll === activeId);
          });
        };
        mainEl.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      }

      if (searchEl) {
        let deb = null;
        searchEl.addEventListener('input', () => {
          searchQuery = searchEl.value;
          clearTimeout(deb);
          deb = setTimeout(() => {
            render();
            const restored = container.querySelector('[data-role="search"]');
            if (restored) {
              restored.focus();
              restored.setSelectionRange(restored.value.length, restored.value.length);
            }
          }, 180);
        });
      }
    };

    container.addEventListener('click', async (e) => {
      const tocBtn = e.target.closest('[data-rr-scroll]');
      if (tocBtn) {
        const target = container.querySelector(`#${CSS.escape(tocBtn.dataset.rrScroll)}`);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      const fileBtn = e.target.closest('[data-rr-file]');
      if (fileBtn) {
        searchQuery = '';
        await loadDoc(fileBtn.dataset.rrFile, true);
        return;
      }

      const copyBtn = e.target.closest('[data-copy-target]');
      if (copyBtn) {
        const pre = container.querySelector(`#${CSS.escape(copyBtn.dataset.copyTarget)}`);
        if (pre && navigator.clipboard) {
          try {
            await navigator.clipboard.writeText(pre.textContent || '');
            copyBtn.textContent = '✓ Copié';
            setTimeout(() => { copyBtn.textContent = 'Copier'; }, 1400);
          } catch {}
        }
        return;
      }

      const extLink = e.target.closest('[data-ext-url]');
      if (extLink) {
        e.preventDefault();
        if (typeof api.openExternal === 'function') api.openExternal(extLink.dataset.extUrl);
        return;
      }

      const actBtn = e.target.closest('[data-rr-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.rrAct;
      if (act === 'toggle-read' && currentDoc?.report && typeof api.toggleRecapRead === 'function') {
        await api.toggleRecapRead(currentDoc.report.fileName, !currentDoc.report.opened);
        await loadDoc(currentDoc.report.fileName, false);
      } else if (act === 'print') {
        window.print();
      } else if (act === 'open-raw' && currentDoc?.report && typeof api.openRecapExternal === 'function') {
        api.openRecapExternal(currentDoc.report.fileName);
      } else if (act === 'open-folder' && typeof api.openRecapsFolder === 'function') {
        api.openRecapsFolder();
      }
    });

    if (typeof api.onConfigUpdated === 'function') {
      api.onConfigUpdated((newCfg) => {
        if (newCfg) {
          document.documentElement.setAttribute('data-theme', newCfg.theme === 'light' ? 'light' : 'dark');
          if (newCfg.appearance?.accent && /^#[0-9a-fA-F]{3,8}$/.test(String(newCfg.appearance.accent).trim())) {
            document.documentElement.style.setProperty('--accent', String(newCfg.appearance.accent).trim());
          }
          loadDoc(currentFile, false);
        }
      });
    }

    loadDoc(currentFile, false);
  }

  root.mountRecapReader = mountRecapReader;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { esc, formatInline, parseMarkdownToEditorial, mountRecapReader };
  }
})(typeof window !== 'undefined' ? window : globalThis);
