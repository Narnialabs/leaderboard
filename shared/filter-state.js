// Keep the valid category combinations identical on Benchmark and Analysis.
function normalizeTaskSelection(selection) {
  if (selection.dim === '1d') {
    selection.task = 'prediction';
    selection.outputType = 'scalar';
  }
}

function selectionCategory(selection) {
  const path = `dimension_${selection.dim}/${selection.task}`;
  return selection.task === 'prediction' ? `${path}/${selection.outputType}` : path;
}

// On a phone the filters fold behind one line that names the current selection.
function toggleFilters(button) {
  const open = button.closest('.lb-filters').classList.toggle('open');
  button.setAttribute('aria-expanded', String(open));
  button.querySelector('.filters-action').textContent = open ? 'Close' : 'Change';
}

// Each new operation invalidates all pending writes to the same region.
function latestRequest() {
  let version = 0;
  return () => {
    const current = ++version;
    return () => current === version;
  };
}

// Saved views are local to one page and opt-in. A shared URL always wins.
function savedView(page) {
  if (location.hash || location.search) return null;
  try {
    const value = JSON.parse(localStorage.getItem('physicsbench.view.' + page));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* storage may be disabled */ }
  return null;
}

function bindViewPreference(page, snapshot) {
  const host = document.getElementById('view-preference');
  if (!host || !host.querySelector) return;
  const key = 'physicsbench.view.' + page;
  host.innerHTML = '<button type="button" title="Use these settings when opening this page on this device">Save default</button>' +
    '<button type="button" hidden>Clear default</button><span role="status"></span>';
  const [save, clear] = host.querySelectorAll('button');
  const status = host.querySelector('span');
  try { clear.hidden = !localStorage.getItem(key); }
  catch { host.hidden = true; return; }
  function update(remember) {
    try {
      if (remember) localStorage.setItem(key, JSON.stringify(snapshot()));
      else localStorage.removeItem(key);
      clear.hidden = !remember;
      status.textContent = remember ? 'Saved on this device' : 'Default cleared';
    } catch { status.textContent = 'Storage unavailable'; }
  }
  save.onclick = () => update(true);
  clear.onclick = () => update(false);
}
