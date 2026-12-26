// Lightweight URL hash ↔ state synchronization
// Persists filter state in the URL hash so refresh preserves selections.

function pushHashState(obj) {
  var params = new URLSearchParams();
  for (var k in obj) {
    if (obj[k] != null && obj[k] !== '') params.set(k, String(obj[k]));
  }
  var hash = params.toString();
  var currentHash = window.location.hash.slice(1);
  if (hash !== currentHash) {
    var clean = window.location.pathname + window.location.search;
    history.replaceState(null, '', hash ? '#' + hash : clean);
  }
}

function readHashState() {
  var hash = window.location.hash.slice(1);
  if (!hash) return {};
  var params = new URLSearchParams(hash);
  var obj = {};
  params.forEach(function(v, k) { obj[k] = v; });
  return obj;
}

// Move legacy entry options to the hash once. A later choice such as Axis All
// omits x from the hash and must never inherit the old query's x on refresh.
function readEntryState(keys) {
  const state = readHashState();
  const query = new URLSearchParams(window.location.search);
  const snapshot = state.preset && state.dim && state.task && state.ds;
  let consumed = false;
  for (const key of keys) {
    if (!query.has(key)) continue;
    if (!snapshot && state[key] === undefined) state[key] = query.get(key);
    query.delete(key);
    consumed = true;
  }
  if (consumed) {
    const search = query.toString();
    const hash = new URLSearchParams(state).toString();
    history.replaceState(null, '', window.location.pathname + (search ? '?' + search : '') + (hash ? '#' + hash : ''));
  }
  return state;
}
