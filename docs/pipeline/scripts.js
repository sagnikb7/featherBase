// Panel 2B: AI skill blueprints and CLI script directory.
function selectSkillBlueprint(key) {
  activeSkillBlueprint = key;
  ['images', 'data', 'sync', 'refresh'].forEach((k) => {
    const btn = document.getElementById('skillbtn-' + k);
    if (btn) btn.classList.toggle('is-active', k === key);
  });

  const b = SKILL_BLUEPRINTS[key];
  document.getElementById('skill-blueprint-header').innerHTML =
    '<div style="min-width:0;flex:1 1 380px;">' +
      '<div class="drawer-title">' +
        '<span>' + b.title + '</span>' +
      '</div>' +
      '<div class="drawer-meta">' +
        '<code>' + b.skillPath + '</code><br />' +
        '<span>' + b.summary + '</span>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '<div class="cmd-box">' +
        '<code>' + b.cmd + '</code>' +
        '<button type="button" class="copy-btn" data-cmd="' + b.cmd.replace(/"/g, '&quot;') + '" onclick="copyText(this, this.dataset.cmd)">Copy</button>' +
      '</div>' +
    '</div>';

  document.getElementById('skill-blueprint-svg').innerHTML = b.svg;
  document.getElementById('skill-blueprint-steps').innerHTML = b.steps.map((st) =>
    '<div class="skill-step-card">' +
      '<div class="skill-step-top">' +
        '<span class="step-pill">' + st.badge + '</span>' +
        '<span class="env-pill">' + st.env + '</span>' +
      '</div>' +
      '<h3 class="skill-step-title">' + st.title + '</h3>' +
      '<div style="color:var(--ink-muted);">' + st.body + '</div>' +
      '<div class="skill-step-io">' + st.io + '</div>' +
    '</div>'
  ).join('');
}

function filterScriptCatalog(filter) {
  activeScriptFilter = filter;
  ['all', 'skill', 'cli', 'legacy'].forEach((f) => {
    const btn = document.getElementById('sfilter-' + f);
    if (btn) btn.classList.toggle('is-active', f === filter);
  });

  const items = SCRIPT_CATALOG.filter((s) => filter === 'all' || s.kind === filter);
  document.getElementById('scripts-catalog-grid').innerHTML = items.map((s) => {
    const cls = s.kind === 'skill' ? ' is-skill' : (s.kind === 'legacy' ? ' is-legacy' : '');
    return '<div class="script-card">' +
      '<div class="script-card-head">' +
        '<h3 class="script-title">' + s.name + '</h3>' +
        '<div class="script-badges">' +
          '<span class="kind-badge' + cls + '">' + s.kindLabel + '</span>' +
          '<span class="kind-badge">' + s.tokens + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="script-path">' + s.path + ' · <span>' + s.boundary + '</span></div>' +
      '<p class="script-desc">' + s.desc + '</p>' +
      '<div class="cmd-box" style="justify-content:space-between;margin-top:auto;">' +
        '<code>' + s.cmd + '</code>' +
        '<button type="button" class="copy-btn" data-cmd="' + s.cmd.replace(/"/g, '&quot;') + '" onclick="copyText(this, this.dataset.cmd)">Copy</button>' +
      '</div>' +
    '</div>';
  }).join('');
}
