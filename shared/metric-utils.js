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

// The models that lead one board, best first. A score is relative to the other models of
// its board, so models within LEAD_MARGIN points of the best one count as leading too.
const LEAD_MARGIN = 1;
function sizeLeaders(rows) {
  const score = row => metricNumber(row['Total Score']);
  const scored = rows.filter(row => row.Model && Number.isFinite(score(row))).sort((a, b) => score(b) - score(a));
  return scored.filter(row => score(scored[0]) - score(row) < LEAD_MARGIN).map(row => row.Model);
}
