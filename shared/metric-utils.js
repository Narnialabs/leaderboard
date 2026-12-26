// PapaParse represents a blank CSV field as null. Preserve actual zeroes.
function metricNumber(value) {
  if (value == null || (typeof value === 'string' && !value.trim())) return NaN;
  return Number.isFinite(Number(value)) ? Number(value) : NaN;
}

function measuredMetrics(columns, ...groups) {
  return columns.filter(col => groups.every(rows =>
    rows.some(row => Number.isFinite(metricNumber(row[col])))));
}

function meanMetric(rows, column) {
  const values = rows.map(row => metricNumber(row[column])).filter(Number.isFinite);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

// Each size contributes one domain-level Quality score, with equal log weight.
// Missing model scores get the established floor. A missing board suppresses the award.
function overallChampion(boards) {
  if (boards.length !== 4) return null;
  const bySize = boards.map(rows => {
    const scores = new Map();
    for (const row of rows) {
      const score = metricNumber(row['Total Score']);
      if (row.Model && Number.isFinite(score)) scores.set(row.Model, score);
    }
    return scores;
  });
  if (bySize.some(scores => !scores.size)) return null;
  const models = new Set(bySize.flatMap(scores => [...scores.keys()]));
  let best = null;
  for (const model of models) {
    const scores = bySize.map(board => board.get(model) ?? null);
    const logs = scores.map(score => Math.log(Math.max(score ?? 0, 0.01)));
    const mean = Math.exp(logs.reduce((a, b) => a + b, 0) / logs.length);
    if (!best || mean > best.mean) best = { model, scores, mean };
  }
  return best;
}
