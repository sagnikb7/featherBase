// Shared shell helpers: theme switcher, accessible tabs, tooltips, copy, escaping.
// ── Theme Switcher (Paper / Forest / Midnight) ──
const THEMES = ['light', 'dark', 'midnight'];
function setTheme(theme) {
  if (!THEMES.includes(theme)) return;
  document.documentElement.setAttribute('data-theme', theme);
  THEMES.forEach((t) => {
    const btn = document.getElementById('theme-' + t);
    if (btn) btn.setAttribute('aria-pressed', String(t === theme));
  });
  try {
    localStorage.setItem('fb-pipeline-doc-theme', theme);
  } catch (_) {}
}

(function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem('fb-pipeline-doc-theme');
  } catch (_) {}
  if (saved && THEMES.includes(saved)) {
    setTheme(saved);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    setTheme('dark');
  }
})();

// ── Accessible Tabs with Arrow Key Navigation ──
const TAB_IDS = ['progress', 'flow', 'scripts', 'cost', 'guards', 'wiki', 'taxonomy'];
function activateTab(id, moveFocus) {
  TAB_IDS.forEach((t) => {
    const btn = document.getElementById('tabbtn-' + t);
    const panel = document.getElementById('panel-' + t);
    const active = t === id;
    if (btn) {
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
      if (active && moveFocus) btn.focus();
    }
    if (panel) {
      panel.classList.toggle('is-active', active);
    }
  });
  if (id === 'wiki') ensureWikiExplorerLoaded();
  if (id === 'taxonomy') ensureTaxonomyLoaded();
}

document.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
  const currentIdx = TAB_IDS.findIndex((t) => document.getElementById('tabbtn-' + t).getAttribute('aria-selected') === 'true');
  if (currentIdx === -1) return;
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    activateTab(TAB_IDS[(currentIdx + 1) % TAB_IDS.length], true);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    activateTab(TAB_IDS[(currentIdx - 1 + TAB_IDS.length) % TAB_IDS.length], true);
  } else if (e.key === 'Home') {
    e.preventDefault();
    activateTab(TAB_IDS[0], true);
  } else if (e.key === 'End') {
    e.preventDefault();
    activateTab(TAB_IDS[TAB_IDS.length - 1], true);
  }
});

// ── Hover Tooltip ──
const tipEl = document.getElementById('hover-tip');
function showTip(e, text) {
  tipEl.textContent = text;
  tipEl.style.display = 'block';
  const x = Math.min(e.clientX + 14, window.innerWidth - 332);
  const y = Math.min(e.clientY + 14, window.innerHeight - 72);
  tipEl.style.left = Math.max(8, x) + 'px';
  tipEl.style.top = Math.max(8, y) + 'px';
}
function hideTip() {
  tipEl.style.display = 'none';
}
window.addEventListener('scroll', hideTip, { passive: true });

// ── Copy Command Helper ──
function copyText(btn, text) {
  if (!navigator.clipboard) return;
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.textContent;
    btn.textContent = 'Copied';
    setTimeout(() => { btn.textContent = orig; }, 1300);
  }).catch(() => {});
}

// ── 140-Batch Catalog Matrix (#0001 -> #1394) ──
let matrixMode = 'split';
let selectedBatch = 1;

function pad4(n) {
  return String(n).padStart(4, '0');
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}
