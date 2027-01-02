// Panel 1: 140-batch catalog matrix and detail drawer.

function getBatchInfo(batchNo) {
  const start = (batchNo - 1) * 10 + 1;
  const end = Math.min(batchNo * 10, CATALOG_STATE.totalSpecies);
  const count = end - start + 1;

  let dataStatus = 'Pending new generation (0/' + count + ' generated)';
  let dataColor = 'var(--status-pending)';
  let isLight = true;
  let note = 'New Wikipedia species appended safely above #0600.';

  if (batchNo >= 1 && batchNo <= CATALOG_STATE.completedBatches) {
    dataStatus = 'v3 verified — 10/10 stamped fb-pipeline-v3.0 in MongoDB (data/birdsV2/' + batchNo + '.json)';
    dataColor = 'var(--status-v3)';
    isLight = false;
    if (batchNo === 1) {
      note = 'Includes Fulvous whistling duck (#0001) & Lesser whistling duck (#0002); pushed to MongoDB with images complete.';
    } else if (batchNo === 61) {
      note = 'Full 10-species batch: Barnacle goose (#0601) through Rufous-backed dwarf kingfisher (#0610), pushed to MongoDB with all 40 images in birdImages CDN.';
    } else if (batchNo >= 62 && batchNo <= 65) {
      note = 'New species batch (#0611–0650) verified and pushed to MongoDB with images complete in birdImages CDN.';
    } else if (batchNo >= 66 && batchNo <= 70) {
      note = 'New species batch (#0651–0700) verified and pushed to MongoDB with 200 JPEGs & 50 WebP thumbs (#667 fixed to Lanius giganteus).';
    } else if (batchNo >= 71 && batchNo <= CATALOG_STATE.completedBatches) {
      note = 'New species batch (#0701–0800) verified and pushed to MongoDB with 400 JPEGs & 100 WebP thumbs (#785 fixed to Microtarsus priocephalus).';
    } else {
      note = 'Enriched from archived Wikipedia Markdown + eBird taxonomy and pushed to MongoDB (images auto-skipped).';
    }
  } else if (batchNo === CATALOG_STATE.completedBatches + 1) {
    note = 'Recommended next new-species batch (#0801–0810 -> data/birdsV2/81.json).';
  }

  let imgStatus = 'Pending image collection (0/' + count + ' imaged)';
  let imgColor = 'var(--status-pending)';

  if (batchNo === 4) {
    imgStatus = 'Resolved — 9 in birdImages CDN + 1 extinct (#0033 Pink-headed duck)';
    imgColor = 'var(--status-img-na)';
    note = 'Contains #0033 Pink-headed duck (Rhodonessa caryophyllacea), marked no_images_available.';
  } else if (batchNo === 7) {
    imgStatus = 'Resolved — 8 in birdImages CDN + 2 unphotographed (#0064, #0065)';
    imgColor = 'var(--status-img-na)';
    note = 'Contains #0064 Manipur bush quail & #0065 Himalayan quail, marked no_images_available.';
  } else if (batchNo <= CATALOG_STATE.completedBatches) {
    imgStatus = 'Complete — 10/10 optimised in birdImages CDN + WebP thumbs (0 ms auto-skip)';
    imgColor = 'var(--status-img-ok)';
  }

  const cmd = 'pnpm pipeline:status --serials "' + start + '-' + end + '"';
  return { batchNo, start, end, count, dataStatus, dataColor, imgStatus, imgColor, isLight, note, cmd };
}

function renderMatrix() {
  const grid = document.getElementById('batch-matrix');
  grid.innerHTML = '';

  for (let b = 1; b <= CATALOG_STATE.totalBatches; b += 1) {
    const info = getBatchInfo(b);
    const btn = document.createElement('button');
    btn.type = 'button';
    const lightCell = (matrixMode === 'data' && info.isLight)
      || (matrixMode === 'img' && b > CATALOG_STATE.completedBatches)
      || (matrixMode === 'split' && b > CATALOG_STATE.completedBatches);
    btn.className = 'batch-cell'
      + (b === selectedBatch ? ' is-selected' : '')
      + (lightCell ? ' is-light-cell' : '');
    btn.setAttribute('aria-label', 'Batch ' + b + ', serials ' + pad4(info.start) + ' to ' + pad4(info.end));

    const tip = 'Batch ' + String(b).padStart(2, '0') + ' (' + pad4(info.start) + '–' + pad4(info.end) + ') · Data: ' + info.dataStatus + ' · Images: ' + info.imgStatus;
    btn.onmousemove = (e) => showTip(e, tip);
    btn.onmouseleave = hideTip;
    btn.onclick = () => {
      hideTip();
      selectedBatch = b;
      renderMatrix();
      renderDrawer(info);
    };

    const labelSpan = '<span class="batch-num">' + String(b).padStart(2, '0') + '</span>';
    if (matrixMode === 'data') {
      btn.style.background = info.dataColor;
      btn.innerHTML = labelSpan;
    } else if (matrixMode === 'img') {
      btn.style.background = info.imgColor;
      btn.innerHTML = labelSpan;
    } else {
      btn.innerHTML =
        '<span class="batch-band" style="height:50%;background:' + info.dataColor + ';"></span>' +
        '<span class="batch-band" style="height:50%;background:' + info.imgColor + ';border-top:1px solid rgba(0,0,0,0.16);"></span>' +
        labelSpan;
    }
    grid.appendChild(btn);
  }
  renderDrawer(getBatchInfo(selectedBatch));
}


function renderDrawer(info) {
  const drawer = document.getElementById('batch-drawer');
  const costInfo = BATCH_RUN_COSTS[info.batchNo];
  const costLine = costInfo
    ? '<br /><strong style="color:var(--ink);">Est. run cost:</strong> ~$' + costInfo.cost.toFixed(2) + ' (' + (typeof costInfo.total === 'number' ? costInfo.total.toLocaleString() : costInfo.total) + ' tokens)' + (costInfo.note ? ' — ' + costInfo.note : '')
    : '<br /><strong style="color:var(--ink);">Est. run cost:</strong> ~$0.54–$0.76 (projected for 10 spp with Hydrogen + Neon)';
  drawer.innerHTML =
    '<div style="min-width:0;flex:1 1 360px;">' +
      '<div class="drawer-title">' +
        '<span>Batch ' + String(info.batchNo).padStart(2, '0') + '</span>' +
        '<span class="serial-badge">' + pad4(info.start) + ' – ' + pad4(info.end) + '</span>' +
      '</div>' +
      '<div class="drawer-meta">' +
        '<strong style="color:var(--ink);">Data:</strong> ' + info.dataStatus + '<br />' +
        '<strong style="color:var(--ink);">Images:</strong> ' + info.imgStatus +
        costLine + '<br />' +
        '<span>' + info.note + '</span>' +
      '</div>' +
    '</div>' +
    '<div class="cmd-box">' +
      '<code>' + info.cmd + '</code>' +
      '<button type="button" class="copy-btn" data-cmd="' + info.cmd.replace(/"/g, '&quot;') + '" onclick="copyText(this, this.dataset.cmd)">Copy</button>' +
    '</div>';
}

function setMatrixMode(mode) {
  matrixMode = mode;
  ['split', 'data', 'img'].forEach((m) => {
    const el = document.getElementById('mode-' + m);
    if (el) el.classList.toggle('is-active', m === mode);
  });
  renderMatrix();
}

