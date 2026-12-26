// A single request per page supplies the available model/dataset pairs,
// original sample IDs and common colour scales to every 3D field viewer.
let fieldManifestRequest = null;
let fieldIndex = null;

function indexFieldManifest(manifest) {
  const geometry = new Set(manifest.entries.map(e => e.model + '|' + e.dataset));
  const groups = new Map(), errors = new Map(), ranges = new Map();
  for (const group of manifest.representative_samples || []) {
    groups.set([group.dataset, group.target_key, group.size].join('|'), group.samples);
  }
  const key = row => [row.dataset, row.target_key, row.dimension, row.size, row.sample].join('|');
  for (const row of manifest.global_error_ranges || []) {
    if (Number.isFinite(row.max_error)) errors.set(key(row), row.max_error);
  }
  for (const row of manifest.global_value_ranges || []) {
    if (Number.isFinite(row.value_min) && Number.isFinite(row.value_max)) {
      ranges.set(key(row), { vmin: row.value_min, vmax: row.value_max });
    }
  }
  return { geometry, groups, errors, ranges };
}

function ensureEval3DManifestData() {
  if (!fieldManifestRequest) {
    fieldManifestRequest = fetch('output/pred3d_field/manifest.json?t=' + PAGE_CACHE_BUST)
      .then(response => {
        if (!response.ok) throw new Error('3D manifest HTTP ' + response.status);
        return response.json();
      })
      .then(manifest => {
        fieldIndex = indexFieldManifest(manifest);
        return manifest;
      })
      .catch(error => {
        // An unavailable index permits local scales. A later request can retry.
        fieldManifestRequest = null;
        console.warn('Could not load 3D field metadata', error);
        return null;
      });
  }
  return fieldManifestRequest;
}

function pred3dHasGeom(model, dataset) {
  return fieldIndex?.geometry.has(model + '|' + dataset) ?? false;
}

function getEval3DRepresentativeSamples(dataset, target, size) {
  const samples = fieldIndex?.groups.get([dataset, target, size].join('|'));
  if (samples?.length) return samples;
  return Array.from({ length: 12 }, (_, slot) => ({ slot, sample_index: slot, source_file: '' }));
}

function getEval3DRepresentativeSample(dataset, target, size, slot) {
  return getEval3DRepresentativeSamples(dataset, target, size).find(sample => sample.slot === slot)
    || { slot, sample_index: slot, source_file: '' };
}

function getEval3DGlobalErrorMax(dataset, target, channel, size, slot) {
  return fieldIndex?.errors.get([dataset, target, channel, size, slot].join('|')) ?? null;
}

function getEval3DGlobalValueRange(dataset, target, channel, size, slot) {
  return fieldIndex?.ranges.get([dataset, target, channel, size, slot].join('|')) ?? null;
}
