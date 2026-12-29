const tooltip = document.querySelector('#tooltip');
let DATA = null;
let baselineMode = 'known';
let journalOutcome = 'current';
let journalSort = 'all';
let yearOutcome = 'current';
let waffleOutcome = 'current';
const explorerState = {
  dimension: 'journals',
  outcome: 'current',
  denominator: 'all',
  sort: 'rate',
  query: '',
  selected: ''
};

const fmt = (value) => `${Number(value).toFixed(1)}%`;
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

function legend() {
  return `<div class="legend" aria-label="凡例">
    <span><i class="swatch yes"></i>専任講師以上</span>
    <span><i class="swatch no"></i>未満・未到達</span>
    <span><i class="swatch unknown"></i>不明</span>
  </div>`;
}

function segment(kind, count, total, label) {
  if (!count) return '';
  const width = count / total * 100;
  const text = width >= 9 ? `${count}` : '';
  return `<span class="segment ${kind}" style="width:${width}%" data-tip="${esc(label)}：${count}名（${fmt(width)}）">${text}</span>`;
}

function stackRow(label, sublabel, metric, valueLabel = '判明者分母', attrs = '') {
  return `<div class="stack-row" ${attrs}>
    <div class="row-label">${esc(label)}<small>${esc(sublabel)}</small></div>
    <div class="stack-bar" role="img" aria-label="${esc(label)}：専任講師以上${metric.yes}名、未満・未到達${metric.no}名、不明${metric.unknown}名">
      ${segment('yes', metric.yes, metric.n, '専任講師以上')}
      ${segment('no', metric.no, metric.n, '未満・未到達')}
      ${segment('unknown', metric.unknown, metric.n, '不明')}
    </div>
    <div class="row-value"><strong>${fmt(metric.known_pct)}</strong><span>${valueLabel}<br>${metric.yes}/${metric.yes + metric.no}名</span></div>
  </div>`;
}

function intervalRow(label, metric) {
  const left = metric.all_pct;
  const width = metric.upper_pct - metric.all_pct;
  return `<div class="interval-row">
    <div class="row-label">${esc(label)}</div>
    <div class="interval-track" data-tip="下限 ${fmt(metric.all_pct)}／判明者分母 ${fmt(metric.known_pct)}／上限 ${fmt(metric.upper_pct)}">
      <div class="interval-range" style="left:${left}%;width:${width}%"></div>
      <div class="interval-marker" style="left:${metric.known_pct}%"></div>
    </div>
    <div class="interval-value"><strong>${fmt(metric.all_pct)}–${fmt(metric.upper_pct)}</strong><br>● 判明者 ${fmt(metric.known_pct)}</div>
  </div>`;
}

function renderHeadline() {
  const h = DATA.headline;
  document.querySelector('#headline-chart').innerHTML = `
    ${legend()}
    ${stackRow('掲載時点', `282名・全員分母 ${fmt(h.baseline.all_pct)}`, h.baseline)}
    ${stackRow('現在（2026-12-30）', `282名・全員分母 ${fmt(h.current.all_pct)}`, h.current)}
    ${stackRow('一度でも到達', `282名・全員分母 ${fmt(h.ever.all_pct)}`, h.ever)}
    ${stackRow('掲載時点で未満 → その後到達', `159名・全員分母 ${fmt(h.transition.all_pct)}`, h.transition)}
    <div class="interval-list">
      <p class="interval-title">不明による幅（左端＝全員分母の下限、赤丸＝判明者分母、右端＝上限）</p>
      ${intervalRow('掲載時点', h.baseline)}
      ${intervalRow('現在', h.current)}
      ${intervalRow('一度でも到達', h.ever)}
      ${intervalRow('掲載時点で未満 → 到達', h.transition)}
    </div>`;
}

function rateRow(label, sublabel, metric, mode = 'known', alt = false) {
  const pct = mode === 'known' ? metric.known_pct : metric.all_pct;
  const denominator = mode === 'known' ? metric.yes + metric.no : metric.n;
  const unknownWidth = mode === 'all' ? metric.unknown / metric.n * 100 : 0;
  return `<div class="rate-row">
    <div class="row-label">${esc(label)}<small>${esc(sublabel)}</small></div>
    <div class="rate-track" data-tip="${esc(label)}：${metric.yes}/${denominator}名（${fmt(pct)}）、不明${metric.unknown}名">
      <div class="rate-fill ${alt ? 'alt' : ''}" style="width:${pct}%"></div>
      ${unknownWidth ? `<div class="rate-unknown" style="width:${unknownWidth}%"></div>` : ''}
    </div>
    <div class="row-value"><strong>${fmt(pct)}</strong><span>${metric.yes}/${denominator}名<br>不明 ${metric.unknown}名</span></div>
  </div>`;
}

function renderBaseline() {
  const groups = DATA.baseline_groups.filter((g) => g.transition);
  document.querySelector('#baseline-chart').innerHTML = legend() + groups
    .map((g) => rateRow(g.label, `${g.n}名`, g.transition, baselineMode, g.label === '大学院生・DC'))
    .join('');
}

function renderJournals() {
  const metricOf = (j) => j[journalOutcome];
  const journals = [...DATA.journals].sort((a, b) => {
    if (journalSort === 'known') return metricOf(b).known_pct - metricOf(a).known_pct;
    if (journalSort === 'unknown') return (metricOf(a).unknown / metricOf(a).n) - (metricOf(b).unknown / metricOf(b).n);
    return metricOf(b).all_pct - metricOf(a).all_pct;
  });
  document.querySelector('#journal-chart').innerHTML = legend() + journals
    .map((j) => {
      const m = metricOf(j);
      return stackRow(
        j.label,
        `${j.n}名・対象論文${j.papers}本・全員分母 ${fmt(m.all_pct)}`,
        m,
        '判明者分母',
        `data-journal="${esc(j.label)}" tabindex="0" title="押すと探索パネルで詳細表示"`
      );
    })
    .join('');
  document.querySelectorAll('[data-journal]').forEach((row) => {
    const open = () => {
      explorerState.dimension = 'journals';
      explorerState.outcome = journalOutcome;
      explorerState.selected = row.dataset.journal;
      syncExplorerControls();
      renderExplorer();
      document.querySelector('#explorer').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    row.addEventListener('click', open);
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  });
}

function renderYears() {
  document.querySelector('#year-chart').innerHTML = legend() + DATA.years
    .map((y) => {
      const m = y[yearOutcome];
      return stackRow(
        `${y.label}年掲載`,
        `${y.n}名・対象論文${y.papers}本・全員分母 ${fmt(m.all_pct)}`,
        m,
        '判明者分母',
        `data-year="${esc(y.label)}"`
      );
    })
    .join('');
}

function renderRanks() {
  const max = Math.max(...DATA.current_ranks.map((r) => r.n));
  document.querySelector('#rank-chart').innerHTML = DATA.current_ranks.map((r) => {
    const pct = r.n / DATA.meta.authors * 100;
    const cls = r.label === '不明' ? 'unknown-fill' : (['教授', '准教授', '専任講師等'].includes(r.label) ? '' : 'alt');
    return `<div class="rate-row">
      <div class="row-label">${esc(r.label)}</div>
      <div class="rate-track" data-tip="${esc(r.label)}：${r.n}名（${fmt(pct)}）">
        <div class="rate-fill ${cls}" style="width:${r.n / max * 100}%"></div>
      </div>
      <div class="row-value"><strong>${r.n}名</strong><span>${fmt(pct)}</span></div>
    </div>`;
  }).join('');
}

function renderPaperCounts() {
  const rows = [];
  for (const item of DATA.paper_counts) {
    rows.push(rateRow(`${item.label}・現在`, `${item.n}名`, item.current, 'known'));
    rows.push(rateRow(`${item.label}・その後到達`, `掲載時点で未満 ${item.transition.n}名`, item.transition, 'known', true));
  }
  document.querySelector('#paper-count-chart').innerHTML = rows.join('');
}

function renderSensitivity() {
  document.querySelector('#sensitivity-chart').innerHTML = DATA.sensitivity.map((item) => `
    <div class="rate-row">
      <div class="row-label">${esc(item.label)}</div>
      <div class="rate-track" data-tip="${esc(item.label)}：${item.yes}/${item.n}名（${fmt(item.pct)}）">
        <div class="rate-fill" style="width:${item.pct}%"></div>
      </div>
      <div class="row-value"><strong>${fmt(item.pct)}</strong><span>${item.yes}/${item.n}名</span></div>
    </div>`).join('');
}

const outcomeLabels = {
  current: '現在、専任講師以上',
  ever: '一度でも到達',
  transition: '掲載時点で未満 → その後到達'
};

function explorerItems() {
  const { dimension, outcome } = explorerState;
  let items = [];
  if (dimension === 'journals') {
    items = DATA.journals.map((j) => ({
      label: j.label,
      sublabel: `${j.n}名・対象論文${j.papers}本`,
      metric: j[outcome]
    }));
  } else if (dimension === 'years') {
    items = DATA.years.map((y) => ({
      label: `${y.label}年掲載`,
      sublabel: `${y.n}名・対象論文${y.papers}本`,
      metric: y[outcome]
    }));
  } else if (dimension === 'baseline') {
    items = DATA.baseline_groups
      .filter((g) => outcome !== 'transition' || g.transition)
      .map((g) => ({
        label: g.label,
        sublabel: `${g.n}名`,
        metric: g[outcome]
      }));
  } else if (dimension === 'paper_counts') {
    items = DATA.paper_counts.map((p) => ({
      label: `対象誌に${p.label}`,
      sublabel: outcome === 'transition' ? `掲載時点で未満 ${p.transition.n}名` : `${p.n}名`,
      metric: p[outcome]
    }));
  } else if (dimension === 'journal_year') {
    items = DATA.journal_year
      .filter((x) => x.n > 0)
      .map((x) => ({
        label: `${x.journal} ${x.year}年`,
        sublabel: `${x.n}名`,
        metric: x[outcome]
      }));
  }

  const query = explorerState.query.trim().toLowerCase();
  if (query) {
    items = items.filter((item) => `${item.label} ${item.sublabel}`.toLowerCase().includes(query));
  }

  const pct = (m) => explorerState.denominator === 'known' ? m.known_pct : m.all_pct;
  items.sort((a, b) => {
    if (explorerState.sort === 'unknown') {
      return (a.metric.unknown / a.metric.n) - (b.metric.unknown / b.metric.n);
    }
    if (explorerState.sort === 'n') return b.metric.n - a.metric.n;
    if (explorerState.sort === 'label') return a.label.localeCompare(b.label, 'ja');
    return pct(b.metric) - pct(a.metric);
  });
  return items;
}

function explorerRow(item) {
  const m = item.metric;
  const knownDenominator = m.yes + m.no;
  const denominator = explorerState.denominator === 'known' ? knownDenominator : m.n;
  const pct = explorerState.denominator === 'known' ? m.known_pct : m.all_pct;
  const selected = explorerState.selected === item.label ? ' is-selected' : '';
  return `<button type="button" class="stack-row explorer-row${selected}" data-explorer-label="${esc(item.label)}" aria-pressed="${selected ? 'true' : 'false'}">
    <span class="row-label">${esc(item.label)}<small>${esc(item.sublabel)}・不明 ${m.unknown}名</small></span>
    <span class="stack-bar" role="img" aria-label="${esc(item.label)}：専任講師以上${m.yes}名、未満・未到達${m.no}名、不明${m.unknown}名">
      ${segment('yes', m.yes, m.n, '専任講師以上')}
      ${segment('no', m.no, m.n, '未満・未到達')}
      ${segment('unknown', m.unknown, m.n, '不明')}
    </span>
    <span class="row-value"><strong>${fmt(pct)}</strong><span>${explorerState.denominator === 'known' ? '判明者分母' : '全員分母'}<br>${m.yes}/${denominator}名</span></span>
  </button>`;
}

function renderExplorerDetail(item) {
  const box = document.querySelector('#explorer-detail');
  if (!item) {
    box.innerHTML = '<h3>行を選ぶと詳細を表示します</h3><p>不明が多い切り口ほど、全員分母と判明者分母の差が大きくなります。</p>';
    return;
  }
  const m = item.metric;
  const unknownPct = m.n ? m.unknown / m.n * 100 : 0;
  box.innerHTML = `
    <h3>${esc(item.label)}</h3>
    <p>${esc(outcomeLabels[explorerState.outcome])}：専任講師以上 ${m.yes}名、未満・未到達 ${m.no}名、不明 ${m.unknown}名。</p>
    <div class="detail-grid">
      <div><span>全員分母（下限）</span><strong>${fmt(m.all_pct)}</strong><br>${m.yes}/${m.n}名</div>
      <div><span>判明者分母</span><strong>${fmt(m.known_pct)}</strong><br>${m.yes}/${m.yes + m.no}名</div>
      <div><span>不明による上限</span><strong>${fmt(m.upper_pct)}</strong><br>${m.yes + m.unknown}/${m.n}名</div>
      <div><span>不明率</span><strong>${fmt(unknownPct)}</strong><br>${m.unknown}/${m.n}名</div>
    </div>
    <p>判明者分母は、専任教員ほど見つけやすいため高めに出ます。比較するときは不明率も一緒に見てください。</p>`;
}

function updateExplorerUrl() {
  const params = new URLSearchParams();
  params.set('dim', explorerState.dimension);
  params.set('outcome', explorerState.outcome);
  params.set('den', explorerState.denominator);
  params.set('sort', explorerState.sort);
  if (explorerState.query) params.set('q', explorerState.query);
  if (explorerState.selected) params.set('selected', explorerState.selected);
  history.replaceState(null, '', `${location.pathname}?${params.toString()}#explorer`);
}

function renderExplorer() {
  if (!DATA) return;
  const items = explorerItems();
  const totalN = items.reduce((sum, item) => sum + item.metric.n, 0);
  const totalYes = items.reduce((sum, item) => sum + item.metric.yes, 0);
  const totalKnown = items.reduce((sum, item) => sum + item.metric.yes + item.metric.no, 0);
  const totalUnknown = items.reduce((sum, item) => sum + item.metric.unknown, 0);
  const denominator = explorerState.denominator === 'known' ? totalKnown : totalN;
  const pct = denominator ? totalYes / denominator * 100 : 0;

  document.querySelector('#explorer-summary').innerHTML = `
    <span><strong>${items.length}</strong> 区分</span>
    <span>合計 <strong>${totalYes}/${denominator}名（${fmt(pct)}）</strong></span>
    <span>不明 <strong>${totalUnknown}名</strong></span>
    <span>${esc(outcomeLabels[explorerState.outcome])}</span>`;

  document.querySelector('#explorer-chart').innerHTML = legend() + (
    items.length
      ? items.map(explorerRow).join('')
      : '<p class="caption">条件に合う区分がありません。検索語を短くしてください。</p>'
  );

  document.querySelectorAll('[data-explorer-label]').forEach((row) => {
    row.addEventListener('click', () => {
      explorerState.selected = row.dataset.explorerLabel;
      renderExplorer();
    });
  });

  renderExplorerDetail(items.find((item) => item.label === explorerState.selected));
  updateExplorerUrl();
  bindTooltips();
}

function syncExplorerControls() {
  const dimension = document.querySelector('#explorer-dimension');
  const outcome = document.querySelector('#explorer-outcome');
  const denominator = document.querySelector('#explorer-denominator');
  const sort = document.querySelector('#explorer-sort');
  const search = document.querySelector('#explorer-search');
  if (!dimension) return;

  const transitionUnavailable = ['journals', 'years', 'journal_year'].includes(explorerState.dimension);
  if (transitionUnavailable && explorerState.outcome === 'transition') {
    explorerState.outcome = 'current';
  }
  dimension.value = explorerState.dimension;
  outcome.value = explorerState.outcome;
  denominator.value = explorerState.denominator;
  sort.value = explorerState.sort;
  search.value = explorerState.query;
  outcome.querySelector('option[value="transition"]').disabled = transitionUnavailable;
}

function initExplorer() {
  const params = new URLSearchParams(location.search);
  if (params.get('dim')) explorerState.dimension = params.get('dim');
  if (params.get('outcome')) explorerState.outcome = params.get('outcome');
  if (params.get('den')) explorerState.denominator = params.get('den');
  if (params.get('sort')) explorerState.sort = params.get('sort');
  if (params.get('q')) explorerState.query = params.get('q');
  if (params.get('selected')) explorerState.selected = params.get('selected');
  syncExplorerControls();

  document.querySelector('#explorer-dimension').addEventListener('change', (event) => {
    explorerState.dimension = event.target.value;
    explorerState.selected = '';
    syncExplorerControls();
    renderExplorer();
  });
  document.querySelector('#explorer-outcome').addEventListener('change', (event) => {
    explorerState.outcome = event.target.value;
    renderExplorer();
  });
  document.querySelector('#explorer-denominator').addEventListener('change', (event) => {
    explorerState.denominator = event.target.value;
    renderExplorer();
  });
  document.querySelector('#explorer-sort').addEventListener('change', (event) => {
    explorerState.sort = event.target.value;
    renderExplorer();
  });
  document.querySelector('#explorer-search').addEventListener('input', (event) => {
    explorerState.query = event.target.value;
    renderExplorer();
  });
  renderExplorer();
}

function renderWaffle() {
  const m = DATA.headline[waffleOutcome];
  const dots = [
    ...Array.from({ length: m.yes }, () => 'yes'),
    ...Array.from({ length: m.no }, () => 'no'),
    ...Array.from({ length: m.unknown }, () => 'unknown')
  ];
  const labels = {
    current: '現在、専任講師以上',
    ever: '一度でも専任講師以上に到達',
    baseline: '掲載時点で専任講師以上'
  };
  document.querySelector('#waffle-chart').innerHTML = `
    <div class="waffle" role="img" aria-label="${labels[waffleOutcome]} ${m.yes}名、未満・未到達 ${m.no}名、不明 ${m.unknown}名">
      ${dots.map((kind) => `<span class="waffle-dot ${kind}" data-kind="${kind}" data-tip="${kind === 'yes' ? '専任講師以上' : kind === 'no' ? '未満・未到達' : '不明'}"></span>`).join('')}
    </div>
    <div class="waffle-legend">
      <button type="button" data-waffle-kind="yes"><i class="swatch yes"></i> 専任講師以上 ${m.yes}名</button>
      <button type="button" data-waffle-kind="no"><i class="swatch no"></i> 未満・未到達 ${m.no}名</button>
      <button type="button" data-waffle-kind="unknown"><i class="swatch unknown"></i> 不明 ${m.unknown}名</button>
    </div>`;
  document.querySelector('#waffle-caption').textContent =
    `${labels[waffleOutcome]}は ${m.yes}/${m.n}名（全員分母 ${fmt(m.all_pct)}、判明者分母 ${fmt(m.known_pct)}）。凡例を押すと、その色だけが強調されます。`;

  document.querySelectorAll('[data-waffle-kind]').forEach((button) => {
    button.addEventListener('click', () => {
      const kind = button.dataset.waffleKind;
      document.querySelectorAll('.waffle-dot').forEach((dot) => {
        dot.style.opacity = dot.dataset.kind === kind ? '1' : '.16';
      });
    });
  });
  bindTooltips();
}

function renderFlow() {
  const groups = DATA.baseline_groups;
  const outcomes = [
    { key: 'yes', label: '現在：専任講師以上', color: '#147d73' },
    { key: 'no', label: '現在：未満', color: '#d8a7a0' },
    { key: 'unknown', label: '現在：不明', color: '#c2bbab' }
  ];
  const width = 640;
  const height = 560;
  const top = 34;
  const bottom = 24;
  const gap = 12;
  const usable = height - top - bottom - gap * (groups.length - 1);
  const scale = usable / DATA.meta.authors;
  const leftX = 168;
  const rightX = 468;
  const barWidth = 18;

  let leftY = top;
  const leftSegments = [];
  for (const group of groups) {
    const groupHeight = group.n * scale;
    let segmentY = leftY;
    for (const outcome of outcomes) {
      const count = group.current[outcome.key];
      const segmentHeight = count * scale;
      leftSegments.push({ group, outcome, count, y: segmentY, height: segmentHeight });
      segmentY += segmentHeight;
    }
    leftY += groupHeight + gap;
  }

  const rightTotals = outcomes.map((outcome) => ({
    ...outcome,
    total: groups.reduce((sum, group) => sum + group.current[outcome.key], 0)
  }));
  let rightY = top;
  const rightSegments = new Map();
  for (const outcome of rightTotals) {
    let segmentY = rightY;
    for (const group of groups) {
      const count = group.current[outcome.key];
      const segmentHeight = count * scale;
      rightSegments.set(`${group.label}:${outcome.key}`, { y: segmentY, height: segmentHeight });
      segmentY += segmentHeight;
    }
    outcome.y = rightY;
    outcome.height = outcome.total * scale;
    rightY += outcome.height + gap;
  }

  const bands = leftSegments
    .filter((segment) => segment.count > 0)
    .map((segment) => {
      const right = rightSegments.get(`${segment.group.label}:${segment.outcome.key}`);
      const x1 = leftX + barWidth;
      const x2 = rightX;
      const mid = (x1 + x2) / 2;
      const y1 = segment.y;
      const y1b = segment.y + segment.height;
      const y2 = right.y;
      const y2b = right.y + right.height;
      return `<path class="flow-band" fill="${segment.outcome.color}" data-tip="${esc(segment.group.label)} → ${esc(segment.outcome.label)}：${segment.count}名"
        d="M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2} L ${x2} ${y2b} C ${mid} ${y2b}, ${mid} ${y1b}, ${x1} ${y1b} Z"></path>`;
    })
    .join('');

  let labelY = top;
  const leftLabels = groups.map((group) => {
    const groupHeight = group.n * scale;
    const y = labelY + groupHeight / 2;
    labelY += groupHeight + gap;
    return `<text class="flow-label" x="0" y="${y - 2}">${esc(group.label)}</text>
      <text class="flow-small" x="0" y="${y + 15}">${group.n}名</text>
      <rect x="${leftX}" y="${y - groupHeight / 2}" width="${barWidth}" height="${groupHeight}" rx="4" fill="#173f5f"></rect>`;
  }).join('');

  const rightLabels = rightTotals.map((outcome) => `
    <rect x="${rightX}" y="${outcome.y}" width="${barWidth}" height="${outcome.height}" rx="4" fill="${outcome.color}"></rect>
    <text class="flow-label" x="${rightX + 28}" y="${outcome.y + outcome.height / 2 - 2}">${esc(outcome.label.replace('現在：', ''))}</text>
    <text class="flow-small" x="${rightX + 28}" y="${outcome.y + outcome.height / 2 + 15}">${outcome.total}名</text>
  `).join('');

  document.querySelector('#flow-chart').innerHTML = `
    <svg class="flow-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="掲載時点の立場から現在の職階への流れ">
      <text class="flow-small" x="0" y="18">掲載時点</text>
      <text class="flow-small" x="${rightX}" y="18">現在</text>
      ${bands}
      ${leftLabels}
      ${rightLabels}
    </svg>`;
  bindTooltips();
}

function bindTooltips() {
  document.querySelectorAll('[data-tip]:not([data-tip-bound])').forEach((el) => {
    el.dataset.tipBound = 'true';
    el.addEventListener('mouseenter', (event) => {
      tooltip.textContent = el.dataset.tip;
      tooltip.classList.add('is-visible');
      tooltip.setAttribute('aria-hidden', 'false');
      moveTooltip(event);
    });
    el.addEventListener('mousemove', moveTooltip);
    el.addEventListener('mouseleave', () => {
      tooltip.classList.remove('is-visible');
      tooltip.setAttribute('aria-hidden', 'true');
    });
  });
}

function moveTooltip(event) {
  tooltip.style.left = `${event.clientX}px`;
  tooltip.style.top = `${event.clientY}px`;
}

document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => {
    baselineMode = button.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderBaseline();
    bindTooltips();
  });
});

document.querySelectorAll('[data-journal-outcome]').forEach((button) => {
  button.addEventListener('click', () => {
    journalOutcome = button.dataset.journalOutcome;
    document.querySelectorAll('[data-journal-outcome]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderJournals();
    bindTooltips();
  });
});

document.querySelectorAll('[data-journal-sort]').forEach((button) => {
  button.addEventListener('click', () => {
    journalSort = button.dataset.journalSort;
    document.querySelectorAll('[data-journal-sort]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderJournals();
    bindTooltips();
  });
});

document.querySelectorAll('[data-year-outcome]').forEach((button) => {
  button.addEventListener('click', () => {
    yearOutcome = button.dataset.yearOutcome;
    document.querySelectorAll('[data-year-outcome]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderYears();
    bindTooltips();
  });
});

document.querySelector('#year-play')?.addEventListener('click', () => {
  const rows = [...document.querySelectorAll('[data-year]')];
  rows.forEach((row) => row.classList.remove('is-highlighted'));
  rows.forEach((row, index) => {
    window.setTimeout(() => {
      rows.forEach((r) => r.classList.toggle('is-highlighted', r === row));
    }, index * 650);
  });
  window.setTimeout(() => rows.forEach((row) => row.classList.remove('is-highlighted')), rows.length * 650 + 500);
});

document.querySelectorAll('[data-waffle]').forEach((button) => {
  button.addEventListener('click', () => {
    waffleOutcome = button.dataset.waffle;
    document.querySelectorAll('[data-waffle]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderWaffle();
  });
});

fetch('data/aggregate.json')
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then((data) => {
    DATA = data;
    renderHeadline();
    renderBaseline();
    renderJournals();
    renderYears();
    renderRanks();
    renderPaperCounts();
    renderSensitivity();
    initExplorer();
    renderWaffle();
    renderFlow();
    bindTooltips();
  })
  .catch((error) => {
    document.querySelectorAll('.chart-card').forEach((card) => {
      card.innerHTML = `<p class="error">集計データを読み込めませんでした（${esc(error.message)}）。</p>`;
    });
  });
