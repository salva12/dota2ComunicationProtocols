const status = document.querySelector('#benchmark-status');
const meta = document.querySelector('#benchmark-meta');
const scenariosRoot = document.querySelector('#benchmark-scenarios');
const protocolLabels = { rest: 'REST', graphql: 'GraphQL', grpc: 'gRPC' };
const scenarioLabels = { 'in-memory': 'In-memory', postgres: 'PostgreSQL-backed' };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

function makeChart(title, values, label, unit) {
  const chart = element('div', 'benchmark-chart');
  chart.append(element('h4', '', title));
  const max = Math.max(...values.map((entry) => entry.value));
  for (const entry of values) {
    const row = element('div', 'chart-row');
    row.append(element('span', 'chart-label', entry.label));
    const track = element('div', 'chart-track');
    const bar = element('span', `chart-bar ${entry.label.toLowerCase()}-bar`);
    bar.style.width = `${max > 0 ? Math.max(1, entry.value / max * 100) : 0}%`;
    track.append(bar);
    row.append(track);
    row.append(element('strong', 'chart-value', `${entry.value.toFixed(2)} ${unit}`));
    chart.append(row);
  }
  chart.setAttribute('aria-label', `${title} ${label}`);
  return chart;
}

function renderScenario(scenario, results) {
  const section = element('section', 'scenario-results');
  const heading = element('div', 'scenario-heading');
  heading.append(element('p', 'eyebrow', 'SCENARIO'));
  heading.append(element('h2', '', scenarioLabels[scenario] ?? scenario));
  heading.append(element('p', 'scenario-description',
    scenario === 'in-memory'
      ? 'Static fixture; no database queries.'
      : 'Same hero loaded through the existing PostgreSQL repository.'));
  section.append(heading);

  const chartGrid = element('div', 'benchmark-chart-grid');
  chartGrid.append(makeChart('p95 latency', results.map((result) => ({
    label: protocolLabels[result.protocol],
    value: result.latencyMs.p95
  })), 'milliseconds by protocol', 'ms'));
  chartGrid.append(makeChart('Throughput', results.map((result) => ({
    label: protocolLabels[result.protocol],
    value: result.rps
  })), 'requests per second by protocol', 'RPS'));
  section.append(chartGrid);

  const wrapper = element('div', 'benchmark-table-wrap');
  const table = element('table', 'benchmark-table');
  const header = document.createElement('thead');
  const headerRow = document.createElement('tr');
  for (const label of [
    'Protocol', 'p50 (ms)', 'p95 (ms)', 'p99 (ms)', 'RPS', 'Error rate',
    'API CPU avg / samples', 'API memory avg / peak', 'Postgres CPU avg / samples', 'Postgres memory avg / peak'
  ]) headerRow.append(element('th', '', label));
  header.append(headerRow);
  table.append(header);
  const body = document.createElement('tbody');
  for (const result of results) {
    const row = document.createElement('tr');
    const cells = [
      protocolLabels[result.protocol] ?? result.protocol,
      result.latencyMs.p50.toFixed(3),
      result.latencyMs.p95.toFixed(3),
      result.latencyMs.p99.toFixed(3),
      result.rps.toFixed(2),
      `${(result.errorRate * 100).toFixed(3)}% (${result.errors}/${result.requests})`,
      `${result.apiContainer.cpuPercentAverage.toFixed(2)}% / ${result.apiContainer.sampleCount}`,
      `${formatBytes(result.apiContainer.memoryBytesAverage)} / ${formatBytes(result.apiContainer.memoryBytesPeak)}`,
      `${result.postgresContainer.cpuPercentAverage.toFixed(2)}% / ${result.postgresContainer.sampleCount}`,
      `${formatBytes(result.postgresContainer.memoryBytesAverage)} / ${formatBytes(result.postgresContainer.memoryBytesPeak)}`
    ];
    for (const value of cells) row.append(element('td', '', value));
    body.append(row);
  }
  table.append(body);
  wrapper.append(table);
  section.append(wrapper);
  return section;
}

try {
  const response = await fetch('/benchmark-results/latest.json', { cache: 'no-store' });
  if (response.status === 404) {
    status.textContent = 'No actual benchmark results yet. Run the command above to generate the first comparison.';
    status.classList.add('benchmark-empty');
  } else if (!response.ok) {
    throw new Error(`Could not load benchmark results (HTTP ${response.status}).`);
  } else {
    const result = await response.json();
    if (!Array.isArray(result.results) || result.results.length !== 6) {
      throw new Error('The saved benchmark result is incomplete; run the benchmark again.');
    }
    const date = new Date(result.generatedAt);
    meta.textContent = `Measured ${date.toLocaleString()} · ${result.configuration.vus} VUs · ${result.configuration.durationSeconds}s measurement · ${result.configuration.warmupSeconds}s warm-up · Hero #${result.configuration.heroId}`;
    for (const scenario of ['in-memory', 'postgres']) {
      const results = result.results.filter((entry) => entry.scenario === scenario);
      if (results.length !== 3) throw new Error(`The ${scenario} scenario is incomplete; run the benchmark again.`);
      scenariosRoot.append(renderScenario(scenario, results));
    }
    status.textContent = 'Showing the latest complete measured run.';
    status.classList.add('benchmark-success');
  }
} catch (error) {
  status.textContent = error instanceof Error ? error.message : String(error);
  status.classList.add('error');
}
