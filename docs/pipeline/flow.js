// Panel 2: Interactive architecture flowchart stage inspector.
function inspectStage(key) {
  document.querySelectorAll('.flow-node').forEach((n) => n.classList.remove('is-active'));
  const activeNode = document.getElementById('fnode-' + key);
  if (activeNode) activeNode.classList.add('is-active');

  const s = STAGE_DATA[key];
  document.getElementById('insp-badge').textContent = s.badge;
  document.getElementById('insp-body').innerHTML =
    '<div>' +
      '<div class="field-label">Stage</div>' +
      '<div style="font-weight:600;font-size:0.96rem;">' + s.title + '</div>' +
    '</div>' +
    '<div>' +
      '<div class="field-label">Command / trigger</div>' +
      '<div class="cmd-box" style="width:100%;justify-content:space-between;margin-top:4px;">' +
        '<code>' + s.cmd + '</code>' +
        '<button type="button" class="copy-btn" data-cmd="' + s.cmd.replace(/"/g, '&quot;') + '" onclick="copyText(this, this.dataset.cmd)">Copy</button>' +
      '</div>' +
    '</div>' +
    '<div>' +
      '<div class="field-label">Files &amp; collections</div>' +
      '<div>' + s.files + '</div>' +
    '</div>' +
    '<div>' +
      '<div class="field-label">Engine / model</div>' +
      '<div style="font-weight:600;color:var(--accent);">' + s.engine + '</div>' +
    '</div>' +
    '<div class="guard-callout">' +
      '<strong>Determinism &amp; safety guardrail</strong>' +
      '<div style="margin-top:4px;color:var(--ink-muted);">' + s.guard + '</div>' +
    '</div>';
}

