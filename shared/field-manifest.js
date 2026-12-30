// A single request per page supplies the available model/dataset pairs,
// original sample IDs and shared error caps to every 3D field viewer.
// scripts/build_derived.cjs makes this index from the far larger manifest.json.
let fieldManifestRequest = null;
let fieldIndex = null;

function indexFieldManifest({ boards }) {
  const geometry = new Set(), groups = new Map(), caps = new Map();
  for (const [board, { samples, channels }] of Object.entries(boards)) {
    const [dataset, target, size] = board.split('|');
    groups.set(board, samples.map(([slot, sample_index, source_file]) => ({ slot, sample_index, source_file })));
    for (const [channel, { models, errors }] of Object.entries(channels)) {
      for (const model of models) geometry.add(model + '|' + dataset);
      for (const [slot, [cap]] of Object.entries(errors)) caps.set([dataset, target, channel, size, slot].join('|'), cap);
    }
  }
  return { geometry, groups, caps };
}

function ensureEval3DManifestData() {
  if (!fieldManifestRequest) {
    fieldManifestRequest = fetch('output/pred3d_field/viewer_index.json?t=' + PAGE_CACHE_BUST)
      .then(response => {
        if (!response.ok) throw new Error('3D field index HTTP ' + response.status);
        return response.json();
      })
      .then(index => {
        fieldIndex = indexFieldManifest(index);
        return index;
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

function getEval3DErrorCap(dataset, target, channel, size, slot) {
  return fieldIndex?.caps.get([dataset, target, channel, size, slot].join('|')) || null;
}
