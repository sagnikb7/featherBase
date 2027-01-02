// Panels 6 & 7: Wiki archive Markdown explorer, catalog insights, and cladogram.
function renderInlineMd(raw) {
  return escapeHtml(raw)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

function parseSimpleMarkdown(md) {
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inList = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      if (inList) { out.push('</ul>'); inList = false; }
      continue;
    }
    if (/^---+$/.test(trimmed)) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push('<hr>');
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      if (inList) { out.push('</ul>'); inList = false; }
      const lvl = hMatch[1].length;
      out.push('<h' + lvl + '>' + renderInlineMd(hMatch[2]) + '</h' + lvl + '>');
      continue;
    }
    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push('<li>' + renderInlineMd(ulMatch[1]) + '</li>');
      continue;
    }
    if (inList) { out.push('</ul>'); inList = false; }
    if (trimmed.startsWith('>')) {
      out.push('<blockquote>' + renderInlineMd(trimmed.replace(/^>\s?/, '')) + '</blockquote>');
      continue;
    }
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^[-:]+$/.test(c))) continue;
      out.push('<p style="font-family:var(--font-mono,monospace);font-size:0.84em;">' + cells.map(renderInlineMd).join(' · ') + '</p>');
      continue;
    }
    out.push('<p>' + renderInlineMd(trimmed) + '</p>');
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

let wikiFilesCache = null;
let selectedWikiFile = null;
async function ensureWikiExplorerLoaded() {
  if (wikiFilesCache !== null) return;
  const countEl = document.getElementById('wiki-explorer-count');
  countEl.textContent = 'Loading archived Markdown files…';
  try {
    const res = await fetch('/pipeline/api/wiki-archive');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    wikiFilesCache = data.files || [];
    countEl.textContent = wikiFilesCache.length + ' archived Wikipedia Markdown files';
    filterWikiExplorer();
    if (wikiFilesCache.length && !selectedWikiFile) openWikiFile(wikiFilesCache[0].filename);
  } catch (err) {
    countEl.textContent = 'Could not load wiki archive (' + err.message + '). Serve via Express /pipeline on localhost.';
  }
}

function filterWikiExplorer() {
  if (!wikiFilesCache) return;
  const q = (document.getElementById('wiki-search-input').value || '').trim().toLowerCase();
  const filtered = wikiFilesCache.filter((f) => !q || f.filename.toLowerCase().includes(q));
  document.getElementById('wiki-file-list').innerHTML = filtered.map((f) => {
    const cls = f.filename === selectedWikiFile ? ' is-selected' : '';
    const kb = (f.bytes / 1024).toFixed(1) + ' KB';
    return '<button type="button" class="explorer-item' + cls + '" onclick="openWikiFile(\'' + escapeHtml(f.filename) + '\')">' +
      '<span>' + escapeHtml(f.serial ? '#' + f.serial + ' ' + f.slug.replace(/_/g, ' ') : f.filename) + '</span>' +
      '<span style="color:var(--ink-muted);font-size:0.78rem;white-space:nowrap;">' + kb + '</span>' +
    '</button>';
  }).join('') || '<div style="color:var(--ink-muted);font-size:0.85rem;padding:8px;">No matching files.</div>';
}

async function openWikiFile(filename) {
  selectedWikiFile = filename;
  filterWikiExplorer();
  const metaEl = document.getElementById('wiki-viewer-meta');
  const bodyEl = document.getElementById('wiki-viewer-body');
  metaEl.textContent = 'Loading DataCollector/wiki_archive/' + filename + '…';
  bodyEl.innerHTML = '';
  try {
    const res = await fetch('/pipeline/api/wiki-archive/' + encodeURIComponent(filename));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    metaEl.textContent = 'DataCollector/wiki_archive/' + filename + ' · ' + (text.length / 1024).toFixed(1) + ' KB';
    bodyEl.innerHTML = parseSimpleMarkdown(text);
  } catch (err) {
    metaEl.textContent = 'Failed to load ' + filename + ' (' + err.message + ')';
  }
}

function jumpToWikiFile(filename) {
  activateTab('wiki', false);
  ensureWikiExplorerLoaded().then(() => openWikiFile(filename));
}

let catalogSummaryCache = null;
let activeColorFilter = null;
let cladoOrderFocus = '';
const cladoExpanded = new Set();
let cladoResizeObserver = null;
let cladoWireRaf = null;
let cladoListenersBound = false;

async function ensureTaxonomyLoaded() {
  if (catalogSummaryCache !== null) return;
  document.getElementById('tax-tree-container').innerHTML = '<p class="clado-empty">Loading catalog summary from local dump…</p>';
  try {
    const res = await fetch('/pipeline/api/catalog-summary');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    catalogSummaryCache = await res.json();
    populateOrderFocusSelect();
    renderTaxonomyInsights();
    renderTaxonomyTree();
  } catch (err) {
    document.getElementById('tax-tree-container').innerHTML = '<p class="clado-empty">Could not load /pipeline/api/catalog-summary (' + escapeHtml(err.message) + '). Run pnpm db:sync-local and serve via localhost Express.</p>';
  }
}

function populateOrderFocusSelect() {
  const select = document.getElementById('tax-order-select');
  if (!select || !catalogSummaryCache) return;
  const orders = catalogSummaryCache.taxonomyTree || [];
  select.innerHTML = '<option value="">All orders (' + orders.length + ')</option>' +
    orders.map((o) => '<option value="' + escapeHtml(o.name) + '">' + escapeHtml(o.name) + ' (' + o.count + ' spp)</option>').join('');
  select.value = cladoOrderFocus;
}

function setCladoOrderFocus(orderName) {
  cladoOrderFocus = orderName || '';
  cladoExpanded.clear();
  if (cladoOrderFocus && catalogSummaryCache) {
    const target = (catalogSummaryCache.taxonomyTree || []).find((o) => o.name === cladoOrderFocus);
    if (target) {
      cladoExpanded.add('o:' + target.name);
      for (const fam of target.families) {
        cladoExpanded.add('f:' + target.name + '|' + fam.name);
        for (const grp of fam.groups) {
          cladoExpanded.add('g:' + target.name + '|' + fam.name + '|' + grp.name);
        }
      }
    }
  }
  renderTaxonomyTree();
}

function expandCladoLevel(mode) {
  if (!catalogSummaryCache) return;
  cladoExpanded.clear();
  const orders = (catalogSummaryCache.taxonomyTree || []).filter((o) => !cladoOrderFocus || o.name === cladoOrderFocus);
  if (mode === 'orders' || mode === 'families') {
    for (const o of orders) {
      cladoExpanded.add('o:' + o.name);
      if (mode === 'families') {
        for (const fam of o.families) {
          cladoExpanded.add('f:' + o.name + '|' + fam.name);
        }
      }
    }
  }
  renderTaxonomyTree();
}

function toggleCladoNode(key) {
  if (!key) return;
  if (cladoExpanded.has(key)) {
    cladoExpanded.delete(key);
  } else {
    cladoExpanded.add(key);
  }
  renderTaxonomyTree();
}

function bindCladoListeners(container) {
  if (cladoListenersBound || !container) return;
  cladoListenersBound = true;
  container.addEventListener('click', (ev) => {
    const wikiBtn = ev.target.closest('[data-wiki-file]');
    if (wikiBtn) {
      const file = wikiBtn.getAttribute('data-wiki-file');
      if (file) jumpToWikiFile(file);
      return;
    }
    const nodeBtn = ev.target.closest('[data-node-key]');
    if (nodeBtn) {
      toggleCladoNode(nodeBtn.getAttribute('data-node-key'));
    }
  });
  container.addEventListener('mouseover', (ev) => {
    const node = ev.target.closest('[data-node-id]');
    if (!node) return;
    const id = node.getAttribute('data-node-id');
    container.querySelectorAll('.clado-wire.is-highlight').forEach((w) => w.classList.remove('is-highlight'));
    container.querySelectorAll('.clado-wire[data-parent="' + id + '"], .clado-wire[data-child="' + id + '"]').forEach((w) => w.classList.add('is-highlight'));
  });
  container.addEventListener('mouseleave', () => {
    container.querySelectorAll('.clado-wire.is-highlight').forEach((w) => w.classList.remove('is-highlight'));
  });
  if (typeof ResizeObserver !== 'undefined') {
    cladoResizeObserver = new ResizeObserver(() => scheduleDrawCladogramWires());
    cladoResizeObserver.observe(container);
  }
  window.addEventListener('resize', () => scheduleDrawCladogramWires());
}

function scheduleDrawCladogramWires() {
  if (typeof requestAnimationFrame !== 'function') {
    drawCladogramWires();
    return;
  }
  if (cladoWireRaf !== null) cancelAnimationFrame(cladoWireRaf);
  cladoWireRaf = requestAnimationFrame(() => {
    cladoWireRaf = null;
    drawCladogramWires();
  });
}

function drawCladogramWires() {
  const container = document.getElementById('tax-tree-container');
  if (!container) return;
  const canvas = container.querySelector('.clado-canvas');
  const svg = container.querySelector('.clado-wires');
  if (!canvas || !svg) return;

  const canvasRect = canvas.getBoundingClientRect();
  const width = Math.max(canvas.scrollWidth, Math.ceil(canvasRect.width));
  const height = Math.max(canvas.scrollHeight, Math.ceil(canvasRect.height));
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);

  const nodeMap = new Map();
  canvas.querySelectorAll('[data-node-id]').forEach((el) => {
    nodeMap.set(el.getAttribute('data-node-id'), el);
  });

  const paths = [];
  const dots = [];
  const parentAnchors = new Set();

  canvas.querySelectorAll('[data-parent-id]').forEach((childEl) => {
    const parentId = childEl.getAttribute('data-parent-id');
    const childId = childEl.getAttribute('data-node-id');
    const wireRank = childEl.getAttribute('data-wire-rank') || 'group';
    const parentEl = nodeMap.get(parentId);
    if (!parentEl) return;

    const pRect = parentEl.getBoundingClientRect();
    const cRect = childEl.getBoundingClientRect();
    if (pRect.width === 0 || cRect.width === 0) return;

    const x1 = pRect.right - canvasRect.left;
    const y1 = pRect.top + pRect.height / 2 - canvasRect.top;
    const x2 = cRect.left - canvasRect.left;
    const y2 = cRect.top + cRect.height / 2 - canvasRect.top;
    const dx = Math.max(18, x2 - x1);
    const cx1 = x1 + dx * 0.52;
    const cx2 = x2 - dx * 0.42;

    paths.push(
      '<path class="clado-wire clado-wire--' + wireRank + '" data-parent="' + parentId + '" data-child="' + childId +
      '" d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
      ' C' + cx1.toFixed(1) + ' ' + y1.toFixed(1) +
      ', ' + cx2.toFixed(1) + ' ' + y2.toFixed(1) +
      ', ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '"/>'
    );
    if (!parentAnchors.has(parentId) && wireRank !== 'species') {
      parentAnchors.add(parentId);
      const dotCls = wireRank === 'family' ? ' clado-dot--family' : (wireRank === 'group' ? ' clado-dot--group' : '');
      dots.push('<circle class="clado-dot' + dotCls + '" cx="' + x1.toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="3"/>');
    }
  });

  svg.innerHTML = paths.join('') + dots.join('');
}

function renderMiniBars(containerId, items, total, fillColor) {
  const max = items.reduce((m, x) => Math.max(m, x.count), 1);
  document.getElementById(containerId).innerHTML = items.map((item) => {
    const pct = Math.round((item.count / max) * 100);
    return '<div style="display:grid;grid-template-columns:minmax(90px,130px) minmax(0,1fr) 40px;align-items:center;gap:8px;padding:3px 0;font-size:0.82rem;">' +
      '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(item.label) + '</span>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + fillColor + ';"></div></div>' +
      '<span style="text-align:right;color:var(--ink-muted);">' + item.count + '</span>' +
    '</div>';
  }).join('');
}

function setColorFilter(color) {
  activeColorFilter = activeColorFilter === color ? null : color;
  document.getElementById('color-filter-clear').style.display = activeColorFilter ? 'inline-flex' : 'none';
  renderTaxonomyInsights();
  renderTaxonomyTree();
}

function renderTaxonomyInsights() {
  const d = catalogSummaryCache;
  if (!d) return;
  document.getElementById('tax-snapshot-note').textContent = 'Snapshot: ' + d.snapshotCount + ' species (recompute after #801–1394)';
  document.getElementById('tax-kpi-row').innerHTML = [
    ['Species', d.counts.species],
    ['Orders', d.counts.orders],
    ['Families', d.counts.families],
    ['Common Groups', d.counts.commonGroups],
    ['Plumage Colors', d.counts.colors],
    ['Wiki Archives', d.counts.wikiArchived]
  ].map(([label, val]) => '<div class="tax-kpi"><div class="tax-kpi-num">' + val + '</div><div class="tax-kpi-label">' + label + '</div></div>').join('');

  const flagHtml = [];
  (d.healthFlags.similarOrders || []).forEach((pair) => {
    flagHtml.push('<span class="health-pill health-warn">Order spelling split: <strong>' + escapeHtml(pair.orders[0]) + '</strong> (' + pair.counts[0] + ') vs <strong>' + escapeHtml(pair.orders[1]) + '</strong> (' + pair.counts[1] + ')</span>');
  });
  if ((d.healthFlags.rareColors || []).length) {
    flagHtml.push('<span class="health-pill">Rare colors (&le;2 spp): ' + d.healthFlags.rareColors.map((c) => escapeHtml(c.color) + ' (' + c.count + ')').join(', ') + '</span>');
  }
  if ((d.healthFlags.missingWiki || []).length) {
    flagHtml.push('<span class="health-pill health-warn">Missing wiki archives: ' + d.healthFlags.missingWiki.length + '</span>');
  } else {
    flagHtml.push('<span class="health-pill">Wiki archive coverage: 100%</span>');
  }
  document.getElementById('tax-health-flags').innerHTML = flagHtml.join('');

  const maxColor = d.colors.reduce((m, c) => Math.max(m, c.count), 1);
  document.getElementById('tax-color-chart').innerHTML = d.colors.map((c) => {
    const hex = PLUMAGE_HEX_MAP[c.color] || '#9aa1a8';
    const pct = Math.round((c.count / maxColor) * 100);
    const cls = activeColorFilter === c.color ? ' is-active' : '';
    return '<button type="button" class="color-bar-row' + cls + '" onclick="setColorFilter(\'' + escapeHtml(c.color) + '\')">' +
      '<span class="swatch-dot-sm" style="background:' + hex + ';"></span>' +
      '<span>' + escapeHtml(c.color) + '</span>' +
      '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;background:' + hex + ';"></div></div>' +
      '<span style="text-align:right;color:var(--ink-muted);">' + c.count + '</span>' +
    '</button>';
  }).join('');

  renderMiniBars('tax-iucn-chart', d.iucn, d.snapshotCount, 'var(--accent, #2e6f40)');
  renderMiniBars('tax-seasonality-chart', d.seasonality.slice(0, 10), d.snapshotCount, '#3b82f6');
  renderMiniBars('tax-size-chart', d.sizes, d.snapshotCount, '#8b5cf6');
}

function renderTaxonomyTree() {
  const d = catalogSummaryCache;
  if (!d) return;
  const container = document.getElementById('tax-tree-container');
  const metaEl = document.getElementById('tax-tree-meta');
  const searchEl = document.getElementById('tax-search-input');
  const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
  const autoExpandAll = Boolean(q || activeColorFilter);
  bindCladoListeners(container);

  let nextId = 1;
  const allocId = (prefix) => prefix + (nextId++);
  const rootId = allocId('n');

  let totalOrders = 0;
  let totalFamilies = 0;
  let totalGroups = 0;
  let totalSpecies = 0;
  const orderHtml = [];

  for (const order of d.taxonomyTree || []) {
    if (cladoOrderFocus && order.name !== cladoOrderFocus) continue;
    const orderKey = 'o:' + order.name;
    const orderId = allocId('n');
    const orderOpen = autoExpandAll || cladoExpanded.has(orderKey);

    const famHtml = [];
    let orderMatches = 0;
    let orderFamCount = 0;

    for (const fam of order.families || []) {
      const famKey = 'f:' + order.name + '|' + fam.name;
      const famId = allocId('n');
      const famOpen = autoExpandAll || cladoExpanded.has(famKey);

      const grpHtml = [];
      let famMatches = 0;
      let famGrpCount = 0;

      for (const grp of fam.groups || []) {
        const matchedSpecies = (grp.species || []).filter((sp) => {
          const colorOk = !activeColorFilter || (sp.colors || []).includes(activeColorFilter);
          if (!colorOk) return false;
          if (!q) return true;
          return order.name.toLowerCase().includes(q)
            || fam.name.toLowerCase().includes(q)
            || grp.name.toLowerCase().includes(q)
            || sp.name.toLowerCase().includes(q)
            || (sp.scientificName || '').toLowerCase().includes(q)
            || String(sp.serialNumber) === q;
        });
        if (!matchedSpecies.length) continue;

        famMatches += matchedSpecies.length;
        famGrpCount += 1;
        const grpKey = 'g:' + order.name + '|' + fam.name + '|' + grp.name;
        const grpId = allocId('n');
        const grpOpen = autoExpandAll || cladoExpanded.has(grpKey);

        let speciesBranch = '';
        if (grpOpen) {
          const useGrid = matchedSpecies.length > 10;
          const chips = matchedSpecies.map((sp) => {
            const spId = allocId('s');
            const dots = (sp.colors || []).slice(0, 3).map((c) => {
              const hex = PLUMAGE_HEX_MAP[c] || '#9aa1a8';
              return '<span class="tax-species-dot" style="background:' + hex + ';" title="' + escapeHtml(c) + '"></span>';
            }).join('');
            const wikiAttr = sp.wikiFile
              ? ' data-wiki-file="' + escapeHtml(sp.wikiFile) + '" title="' + escapeHtml(sp.name + ' (' + (sp.scientificName || '') + ') — open wiki archive') + '"'
              : ' title="' + escapeHtml(sp.name + ' (' + (sp.scientificName || '') + ')') + '"';
            const extraCls = sp.wikiFile ? '' : ' is-no-wiki';
            const wireAttrs = useGrid ? '' : ' data-node-id="' + spId + '" data-parent-id="' + grpId + '" data-wire-rank="species"';
            return '<button type="button" class="tax-species-chip' + extraCls + '"' + wireAttrs + wikiAttr + '>' +
              '<span class="tax-species-serial">#' + sp.serialNumber + '</span>' +
              '<span class="tax-species-name">' + escapeHtml(sp.name) + '</span>' +
              (dots ? '<span class="tax-species-dots">' + dots + '</span>' : '') +
            '</button>';
          }).join('');
          const clusterId = useGrid ? allocId('c') : '';
          const listOpen = useGrid
            ? '<div class="clado-species-grid" data-node-id="' + clusterId + '" data-parent-id="' + grpId + '" data-wire-rank="species">'
            : '<div class="clado-species-grid--compact">';
          speciesBranch = '<div class="clado-children clado-children--species">' + listOpen + chips + '</div></div>';
        }

        grpHtml.push(
          '<div class="clado-branch">' +
            '<button type="button" class="clado-node clado-node--group" data-node-id="' + grpId + '" data-parent-id="' + famId + '" data-wire-rank="group" data-node-key="' + escapeHtml(grpKey) + '" aria-expanded="' + (grpOpen ? 'true' : 'false') + '">' +
              '<span class="clado-node-head"><span class="clado-rank">Group</span><span class="clado-toggle" aria-hidden="true">' + (grpOpen ? '−' : '+') + '</span></span>' +
              '<span class="clado-title">' + escapeHtml(grp.name) + '</span>' +
              '<span class="clado-sub">' + matchedSpecies.length + ' spp</span>' +
            '</button>' +
            speciesBranch +
          '</div>'
        );
      }

      if (!famMatches) continue;
      orderMatches += famMatches;
      orderFamCount += 1;
      totalGroups += famGrpCount;

      const groupsContainer = famOpen
        ? '<div class="clado-children clado-children--groups">' + grpHtml.join('') + '</div>'
        : '';

      famHtml.push(
        '<div class="clado-branch">' +
          '<button type="button" class="clado-node clado-node--family" data-node-id="' + famId + '" data-parent-id="' + orderId + '" data-wire-rank="family" data-node-key="' + escapeHtml(famKey) + '" aria-expanded="' + (famOpen ? 'true' : 'false') + '">' +
            '<span class="clado-node-head"><span class="clado-rank">Family</span><span class="clado-toggle" aria-hidden="true">' + (famOpen ? '−' : '+') + '</span></span>' +
            '<span class="clado-title">' + escapeHtml(fam.name) + '</span>' +
            '<span class="clado-sub">' + famMatches + ' spp · ' + famGrpCount + ' grp</span>' +
          '</button>' +
          groupsContainer +
        '</div>'
      );
    }

    if (!orderMatches) continue;
    totalOrders += 1;
    totalFamilies += orderFamCount;
    totalSpecies += orderMatches;

    const familiesContainer = orderOpen
      ? '<div class="clado-children clado-children--families">' + famHtml.join('') + '</div>'
      : '';

    orderHtml.push(
      '<div class="clado-branch">' +
        '<button type="button" class="clado-node clado-node--order" data-node-id="' + orderId + '" data-parent-id="' + rootId + '" data-wire-rank="order" data-node-key="' + escapeHtml(orderKey) + '" aria-expanded="' + (orderOpen ? 'true' : 'false') + '">' +
          '<span class="clado-node-head"><span class="clado-rank">Order</span><span class="clado-toggle" aria-hidden="true">' + (orderOpen ? '−' : '+') + '</span></span>' +
          '<span class="clado-title">' + escapeHtml(order.name) + '</span>' +
          '<span class="clado-sub">' + orderMatches + ' spp · ' + orderFamCount + ' fam</span>' +
        '</button>' +
        familiesContainer +
      '</div>'
    );
  }

  if (metaEl) {
    const filterTag = activeColorFilter ? ' · color: ' + activeColorFilter : '';
    const focusTag = cladoOrderFocus ? ' · focus: ' + cladoOrderFocus : '';
    metaEl.textContent = totalSpecies + ' spp · ' + totalOrders + ' ord · ' + totalFamilies + ' fam · ' + totalGroups + ' grp' + focusTag + filterTag;
  }

  if (!orderHtml.length) {
    container.innerHTML = '<p class="clado-empty">No matching species for the current filter.</p>';
    return;
  }

  const rootLabel = cladoOrderFocus ? cladoOrderFocus : 'India Catalog';
  const rootRank = cladoOrderFocus ? 'Focused Order' : 'Catalog';
  const rootSub = totalSpecies + ' spp · ' + totalOrders + (totalOrders === 1 ? ' order' : ' orders');

  container.innerHTML =
    '<div class="clado-canvas">' +
      '<svg class="clado-wires" aria-hidden="true"></svg>' +
      '<div class="clado-tree-root">' +
        '<div class="clado-node clado-node--root" data-node-id="' + rootId + '">' +
          '<span class="clado-rank">' + escapeHtml(rootRank) + '</span>' +
          '<span class="clado-title">' + escapeHtml(rootLabel) + '</span>' +
          '<span class="clado-sub">' + escapeHtml(rootSub) + '</span>' +
        '</div>' +
        '<div class="clado-children clado-children--orders">' + orderHtml.join('') + '</div>' +
      '</div>' +
    '</div>';

  scheduleDrawCladogramWires();
}

function toggleTaxonomyFullscreen(forceState) {
  const card = document.getElementById('tax-tree-card');
  const btn = document.getElementById('tax-fullscreen-btn');
  if (!card || !btn) return;
  const next = typeof forceState === 'boolean' ? forceState : !card.classList.contains('is-fullscreen');
  card.classList.toggle('is-fullscreen', next);
  document.body.style.overflow = next ? 'hidden' : '';
  btn.textContent = next ? 'Exit fullscreen' : 'Fullscreen';
  btn.setAttribute('aria-pressed', String(next));
  hideGlossaryTip();
  setTimeout(() => scheduleDrawCladogramWires(), 40);
}

function hideGlossaryTip() {
  const tip = document.getElementById('clado-glossary-tip');
  if (tip) tip.hidden = true;
}

function showGlossaryTipForNode(nodeEl) {
  const tip = document.getElementById('clado-glossary-tip');
  const glossary = catalogSummaryCache && catalogSummaryCache.glossary;
  if (!tip || !glossary || !nodeEl) return;

  const rank = nodeEl.getAttribute('data-wire-rank');
  const rawKey = nodeEl.getAttribute('data-node-key') || '';
  if (rank !== 'order' && rank !== 'family') {
    hideGlossaryTip();
    return;
  }

  const name = rank === 'order'
    ? rawKey.replace(/^o:/, '')
    : rawKey.replace(/^f:/, '').split('|').pop();
  const entry = rank === 'order' ? glossary.orders[name] : glossary.families[name];
  if (!entry) {
    hideGlossaryTip();
    return;
  }

  const metaParts = [];
  if (entry.catalogCount) metaParts.push('Catalog: ' + entry.catalogCount + ' spp');
  if (entry.wikiSpeciesCount) metaParts.push('Wikipedia: ' + entry.wikiSpeciesCount + ' spp');
  if (rank === 'order' && Array.isArray(entry.families) && entry.families.length) {
    metaParts.push(entry.families.length + ' families in India');
  }

  const desc = entry.summary
    ? escapeHtml(entry.summary)
    : 'Families in India: ' + escapeHtml((entry.families || []).join(', '));

  tip.innerHTML =
    '<div class="clado-glossary-tip-head">' +
      '<strong>' + escapeHtml(name) + (entry.commonName ? ' · ' + escapeHtml(entry.commonName) : '') + '</strong>' +
      '<span class="clado-glossary-tip-rank">' + escapeHtml(rank) + '</span>' +
    '</div>' +
    '<div>' + desc + '</div>' +
    (metaParts.length ? '<div class="clado-glossary-tip-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' : '');

  const rect = nodeEl.getBoundingClientRect();
  tip.hidden = false;
  const tipRect = tip.getBoundingClientRect();
  let left = rect.right + 12;
  if (left + tipRect.width > window.innerWidth - 12) {
    left = Math.max(12, rect.left - tipRect.width - 12);
  }
  const top = Math.min(window.innerHeight - tipRect.height - 12, Math.max(12, rect.top));
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const card = document.getElementById('tax-tree-card');
    if (card && card.classList.contains('is-fullscreen')) {
      toggleTaxonomyFullscreen(false);
    }
  }
});

const treeContainerForTip = document.getElementById('tax-tree-container');
if (treeContainerForTip) {
  treeContainerForTip.addEventListener('mouseover', (e) => {
    const node = e.target.closest('.clado-node[data-wire-rank="order"], .clado-node[data-wire-rank="family"]');
    if (node) showGlossaryTipForNode(node);
  });
  treeContainerForTip.addEventListener('mouseout', (e) => {
    const node = e.target.closest('.clado-node[data-wire-rank="order"], .clado-node[data-wire-rank="family"]');
    if (node && (!e.relatedTarget || !node.contains(e.relatedTarget))) hideGlossaryTip();
  });
  treeContainerForTip.addEventListener('focusin', (e) => {
    const node = e.target.closest('.clado-node[data-wire-rank="order"], .clado-node[data-wire-rank="family"]');
    if (node) showGlossaryTipForNode(node);
  });
  treeContainerForTip.addEventListener('focusout', hideGlossaryTip);
  treeContainerForTip.addEventListener('scroll', hideGlossaryTip, { passive: true });
}
