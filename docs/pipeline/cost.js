// Panel 3: Batch cost simulator and recorded run cost table.
function renderRunCostTable() {
  const tbody = document.getElementById('run-cost-tbody');
  if (!tbody) return;
  let totalCost = 0;
  const rows = Object.keys(BATCH_RUN_COSTS).sort((a, b) => Number(a) - Number(b)).map((k) => {
    const r = BATCH_RUN_COSTS[k];
    totalCost += r.cost;
    const fmt = (v) => (typeof v === 'number' ? v.toLocaleString() : '—');
    const tot = typeof r.total === 'number' ? r.total.toLocaleString() : r.total;
    return '<tr style="border-bottom: 1px solid var(--border);">' +
      '<td style="padding: 8px 10px; font-weight: 600;">' + r.label + '</td>' +
      '<td style="padding: 8px 10px;"><code>' + r.serials + '</code></td>' +
      '<td style="padding: 8px 10px;">' + fmt(r.input) + '</td>' +
      '<td style="padding: 8px 10px;">' + fmt(r.cache) + '</td>' +
      '<td style="padding: 8px 10px;">' + fmt(r.output) + '</td>' +
      '<td style="padding: 8px 10px;">' + tot + '</td>' +
      '<td style="padding: 8px 10px; text-align: right; font-weight: 600; color: var(--status-img-ok);">$' + r.cost.toFixed(2) + '</td>' +
    '</tr>';
  });
  rows.push(
    '<tr style="font-weight: 600;">' +
      '<td colspan="6" style="padding: 10px;">Total across 80 completed v3 batches (800 species)</td>' +
      '<td style="padding: 10px; text-align: right; color: var(--accent);">~$' + totalCost.toFixed(2) + '</td>' +
    '</tr>'
  );
  tbody.innerHTML = rows.join('');
}

function updateCostSim() {
  const batches = Number(document.getElementById('batch-slider').value);
  const spp = Math.min(batches * 10, CATALOG_STATE.remainingSpecies);
  const tokensM = (batches * 0.261).toFixed(1);
  const carbon = (batches * 1.21).toFixed(2);
  const hybrid = (batches * 0.58).toFixed(2);
  const saved = (Number(carbon) - Number(hybrid)).toFixed(2);

  document.getElementById('sim-count').textContent = batches + ' batch' + (batches === 1 ? '' : 'es') + ' (' + spp.toLocaleString() + ' spp)';
  document.getElementById('sim-tokens').textContent = tokensM + 'M tokens';
  document.getElementById('sim-carbon').textContent = '$' + carbon;
  document.getElementById('sim-hybrid').textContent = '$' + hybrid;
  document.getElementById('sim-saved').textContent = '$' + saved + ' saved';
}

