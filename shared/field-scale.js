// Field tiles are normalized 8-bit images. Compare all models for one
// dataset / channel / sample together, without mixing unrelated quantities.
const FieldScale = (() => {
  function range(values) {
    let vmin = Infinity, vmax = -Infinity;
    for (const v of values) {
      if (v < vmin) vmin = v;
      if (v > vmax) vmax = v;
    }
    return { vmin, vmax };
  }

  // The scale of a 3D field covers the middle 96% of its ground truth. A few extreme points,
  // such as the peaks of a stress field, would leave the other points in a single colour. The
  // prediction takes no part, so that one ground truth looks the same beside every model.
  function middle(values) {
    const sorted = Float32Array.from(values).sort(), last = sorted.length - 1;
    const vmin = sorted[Math.floor(0.02 * last)], vmax = sorted[Math.ceil(0.98 * last)];
    return vmin < vmax ? { vmin, vmax } : range(values);
  }

  function errorCap(gt, predictions) {
    // An exact histogram on the original byte lattice avoids a full-size sort.
    const counts = new Uint32Array(256);
    let max = 0;
    for (const pred of predictions) {
      for (let i = 0; i < gt.length; i++) {
        const delta = Math.round(Math.abs(gt[i] - pred[i]) * 255);
        counts[delta]++;
        max = Math.max(max, delta);
      }
    }
    let rank = Math.ceil(0.95 * gt.length * predictions.length);
    for (let i = 0; i < counts.length; i++) {
      rank -= counts[i];
      if (rank <= 0) return (i || max || 1) / 255;
    }
    return 1;
  }

  function unavailable(cell) {
    cell.querySelector('.f2d-triptych').style.opacity = '0.2';
    cell.querySelector('.f2d-mae').textContent = 'N/A';
  }

  async function paintGroup(cells, read, paint, paintError) {
    const [ground, ...models] = await Promise.allSettled([
      read(cells[0].dataset.gt), ...cells.map(c => read(c.dataset.pred))
    ]);
    if (ground.status !== 'fulfilled') return cells.forEach(unavailable);
    const { gray: gt, W, H } = ground.value;
    const valid = [];
    models.forEach((item, i) => {
      if (item.status !== 'fulfilled' || item.value.W !== W || item.value.H !== H)
        unavailable(cells[i]);
      else valid.push({ cell: cells[i], pred: item.value.gray });
    });
    if (!valid.length) return;
    const { vmin, vmax } = range(gt);
    const cap = errorCap(gt, valid.map(row => row.pred));
    for (const { cell, pred } of valid) {
      if (!cell.isConnected) continue;
      let sum = 0, clipped = 0;
      for (let i = 0; i < gt.length; i++) {
        const delta = Math.abs(pred[i] - gt[i]);
        sum += delta;
        if (delta > cap + 1e-7) clipped++;
      }
      paint(cell.querySelector('.f2d-gt-cv'), gt, W, H, vmin, vmax);
      paint(cell.querySelector('.f2d-pred-cv'), pred, W, H, vmin, vmax);
      paintError(cell.querySelector('.f2d-err-cv'), pred, gt, W, H, cap);
      cell.querySelector('.f2d-mae').textContent = 'MAE ' + (sum / gt.length).toFixed(3);
      const note = document.createElement('div');
      note.className = 'field-scale-note';
      note.textContent = 'GT ' + vmin.toFixed(3) + '–' + vmax.toFixed(3) +
        ' · |Δ| 0–' + cap.toFixed(3) + ' · ' + (100 * clipped / gt.length).toFixed(1) + '% above cap';
      cell.appendChild(note);
    }
  }

  function observe(root, read, paint, paintError) {
    const groups = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !target.isConnected) continue;
        const key = target.dataset.gt;
        const group = groups.get(key);
        if (!group) continue;
        groups.delete(key);
        group.forEach(cell => observer.unobserve(cell));
        paintGroup(group, read, paint, paintError);
      }
    }, { rootMargin: '300px' });
    for (const cell of root.querySelectorAll('.f2d-cell')) {
      const key = cell.dataset.gt;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(cell);
      observer.observe(cell);
    }
    return observer;
  }

  const note = 'Normalized image values · GT range per sample, shared by predictions. Error cap uses the pooled 95th percentile for that sample, or the maximum when p95 is zero.';
  return { observe, middle, errorCap, note };
})();
