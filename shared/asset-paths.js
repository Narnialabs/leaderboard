// Bump when republishing PNGs, point clouds or prediction JSON at the same paths.
const PAGE_CACHE_BUST = 'v20261130a';

// Coupled 2D runs publish a folder per component. AirfRANS uses the
// target key (u, v, p_over_rho, nu_t), even when the UI also shows an axis.
function fieldImageKey(row) {
  return row.Component || row['Target Key'] || 'depth';
}

function fieldImagePaths(model, dataset, key, size) {
  const root = 'output/pred2d_field';
  return {
    pred: `${root}/${model}/${dataset}/${key}/${size}`,
    gt: `${root}/_gt/${dataset}/${key}`,
  };
}

// A model may have metrics but no published geometry. Only link to a slot
// if both sides of the comparison have a viewer for the requested channel.
function representativeSlots(manifest, dataset, target, size, channel, models) {
  const group = manifest?.representative_samples?.find(g =>
    g.dataset === dataset && g.target_key === target && g.size === size);
  if (!group || !channel) return new Map();
  const slots = new Map();
  for (const entry of manifest.entries || []) {
    if (entry.dataset !== dataset || entry.target_key !== target ||
        entry.size !== size || entry.dimension !== channel || !models.includes(entry.model)) continue;
    if (!slots.has(entry.sample)) slots.set(entry.sample, new Set());
    slots.get(entry.sample).add(entry.model);
  }
  return new Map(group.samples
    .filter(s => models.every(m => slots.get(s.slot)?.has(m)))
    .map(s => [s.sample_index, s.slot]));
}

// Samples counts distinct designs. A vector with Axis All needs a separate
// panel for each channel of EACH design. A multi-scenario overview keeps one
// representative channel per group and interleaves modes across datasets.
function fieldViewerSlots(groups, sampleCount) {
  const perDataset = new Map();
  const units = [];
  for (const group of groups) {
    const round = perDataset.get(group.ds) || 0;
    perDataset.set(group.ds, round + 1);
    const channels = groups.length === 1 ? group.chs : group.chs.slice(0, 1);
    for (let chIdx = 0; chIdx < channels.length; chIdx++) {
      units.push({ group, chIdx, round });
    }
  }
  units.sort((a, b) => a.round - b.round);
  const slots = [];
  for (let sample = 0; sample < sampleCount; sample++) {
    for (const { group, chIdx } of units) slots.push({ ...group, chIdx, sample });
  }
  return slots;
}
