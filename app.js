const tooltip = document.querySelector('#tooltip');
let DATA = null;
let baselineMode = 'known';
let baselineView = 'ranks';
let cohortView = 'current';
let journalOutcome = 'rank_current';
let journalSort = 'all';
let yearOutcome = 'rank_current';
let waffleOutcome = 'rank_current';
const explorerState = {
  dimension: 'journals',
  outcome: 'rank_current',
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

const rankClasses = {
  '教授': 'rank-professor',
  '准教授': 'rank-associate',
  '専任講師等': 'rank-lecturer',
  'その他専任教員': 'rank-lecturer',
  '助教': 'rank-assistant',
  '助教・特任助教': 'rank-assistant',
  '非常勤・兼任講師': 'rank-parttime',
  '特別研究員PD': 'rank-pd',
  '大学院生・DC': 'rank-grad',
  '特任・客員': 'rank-special',
  '研究所・研究員': 'rank-institute',
  '海外大学教員': 'rank-overseas',
  '名誉教授': 'rank-emeritus',
  'その他': 'rank-other',
  '不明': 'unknown'
};

function rankClass(label) {
  return rankClasses[label] || 'rank-other';
}

function rankLegend(ranks) {
  const labels = [...new Set(ranks.map((r) => r.label))];
  return `<div class="legend" aria-label="職階の凡例">${labels.map((label) =>
    `<span><i class="swatch ${rankClass(label)}"></i>${esc(label)}</span>`
  ).join('')}</div>`;
}

function rankSegments(ranks, total) {
  return ranks.filter((r) => r.n > 0).map((r) => {
    const width = total ? r.n / total * 100 : 0;
    const text = width >= 7 ? `${r.n}` : '';
    return `<span class="segment ${rankClass(r.label)}" style="width:${width}%" data-tip="${esc(r.label)}：${r.n}名（${fmt(width)}）">${text}</span>`;
  }).join('');
}

function rankStackRow(label, sublabel, ranks, total, valueMain, valueSub, attrs = '') {
  const aria = ranks.filter((r) => r.n > 0).map((r) => `${r.label}${r.n}名`).join('、');
  return `<div class="stack-row" ${attrs}>
    <div class="row-label">${esc(label)}<small>${esc(sublabel)}</small></div>
    <div class="stack-bar" role="img" aria-label="${esc(label)}：${esc(aria)}">${rankSegments(ranks, total)}</div>
    <div class="row-value"><strong>${esc(valueMain)}</strong><span>${valueSub}</span></div>
  </div>`;
}

function rankCount(ranks, labels) {
  return ranks.filter((r) => labels.includes(r.label)).reduce((sum, r) => sum + r.n, 0);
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
  const baselineProf = rankCount(h.baseline_ranks, ['教授']);
  const baselineAssoc = rankCount(h.baseline_ranks, ['准教授']);
  const currentProf = rankCount(h.current_ranks, ['教授']);
  const currentAssoc = rankCount(h.current_ranks, ['准教授']);
  document.querySelector('#headline-chart').innerHTML = `
    ${rankLegend([...h.baseline_ranks, ...h.current_ranks])}
    ${rankStackRow('掲載時点', '282名', h.baseline_ranks, 282, `教授${baselineProf}・准教授${baselineAssoc}`, '大学院生・DC 93名<br>不明 81名')}
    ${rankStackRow('現在（2026-12-30）', '282名', h.current_ranks, 282, `教授${currentProf}・准教授${currentAssoc}`, '専任講師等 18名<br>不明 104名')}
    <div class="interval-list">
      <p class="interval-title">補助指標：不明による幅（左端＝全員分母の下限、赤丸＝判明者分母、右端＝上限）</p>
      ${intervalRow('現在：教授・准教授', h.professor_associate)}
      ${intervalRow('現在：専任講師以上', h.current)}
      ${intervalRow('一度でも専任講師以上', h.ever)}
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
  const box = document.querySelector('#baseline-chart');
  if (baselineView === 'ranks') {
    box.innerHTML = rankLegend(DATA.current_ranks) + DATA.baseline_groups.map((g) => {
      const prof = rankCount(g.current_ranks, ['教授']);
      const assoc = rankCount(g.current_ranks, ['准教授']);
      const lecturer = rankCount(g.current_ranks, ['専任講師等']);
      const unknown = rankCount(g.current_ranks, ['不明']);
      return rankStackRow(
        g.label,
        `${g.n}名`,
        g.current_ranks,
        g.n,
        `教授${prof}・准教授${assoc}`,
        `専任講師等 ${lecturer}名<br>不明 ${unknown}名`
      );
    }).join('');
    return;
  }
  const mode = baselineView === 'transition-all' ? 'all' : 'known';
  const groups = DATA.baseline_groups.filter((g) => g.transition);
  box.innerHTML = legend() + groups
    .map((g) => rateRow(g.label, `${g.n}名`, g.transition, mode, g.label === '大学院生・DC'))
    .join('');
}

function renderJournals() {
  const sortMetric = (j) => journalOutcome === 'rank_current' ? j.professor_associate : j[journalOutcome];
  const journals = [...DATA.journals].sort((a, b) => {
    const ma = sortMetric(a);
    const mb = sortMetric(b);
    if (journalSort === 'known') return mb.known_pct - ma.known_pct;
    if (journalSort === 'unknown') return (ma.unknown / ma.n) - (mb.unknown / mb.n);
    return mb.all_pct - ma.all_pct;
  });
  document.querySelector('#journal-chart').innerHTML =
    (journalOutcome === 'rank_current' ? rankLegend(DATA.current_ranks) : legend()) + journals
    .map((j) => {
      const attrs = `data-journal="${esc(j.label)}" tabindex="0" title="押すと探索パネルで詳細表示"`;
      if (journalOutcome === 'rank_current') {
        const prof = rankCount(j.current_ranks, ['教授']);
        const assoc = rankCount(j.current_ranks, ['准教授']);
        const lecturer = rankCount(j.current_ranks, ['専任講師等']);
        const unknown = rankCount(j.current_ranks, ['不明']);
        return rankStackRow(
          j.label,
          `${j.n}名・対象論文${j.papers}本`,
          j.current_ranks,
          j.n,
          `教授${prof}・准教授${assoc}`,
          `専任講師等 ${lecturer}名<br>不明 ${unknown}名`,
          attrs
        );
      }
      const m = j[journalOutcome];
      return stackRow(
        j.label,
        `${j.n}名・対象論文${j.papers}本・全員分母 ${fmt(m.all_pct)}`,
        m,
        '判明者分母',
        attrs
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
  document.querySelector('#year-chart').innerHTML =
    (yearOutcome === 'rank_current' ? rankLegend(DATA.current_ranks) : legend()) + DATA.years
    .map((y) => {
      const attrs = `data-year="${esc(y.label)}"`;
      if (yearOutcome === 'rank_current') {
        const prof = rankCount(y.current_ranks, ['教授']);
        const assoc = rankCount(y.current_ranks, ['准教授']);
        const lecturer = rankCount(y.current_ranks, ['専任講師等']);
        const unknown = rankCount(y.current_ranks, ['不明']);
        return rankStackRow(
          `${y.label}年掲載`,
          `${y.n}名・対象論文${y.papers}本`,
          y.current_ranks,
          y.n,
          `教授${prof}・准教授${assoc}`,
          `専任講師等 ${lecturer}名<br>不明 ${unknown}名`,
          attrs
        );
      }
      const m = y[yearOutcome];
      return stackRow(
        `${y.label}年掲載`,
        `${y.n}名・対象論文${y.papers}本・全員分母 ${fmt(m.all_pct)}`,
        m,
        '判明者分母',
        attrs
      );
    })
    .join('');
}

function renderRanks() {
  const max = Math.max(...DATA.current_ranks.map((r) => r.n));
  document.querySelector('#rank-chart').innerHTML = DATA.current_ranks.map((r) => {
    const pct = r.n / DATA.meta.authors * 100;
    return `<div class="rate-row">
      <div class="row-label">${esc(r.label)}</div>
      <div class="rate-track" data-tip="${esc(r.label)}：${r.n}名（${fmt(pct)}）">
        <div class="rate-fill ${rankClass(r.label) === 'unknown' ? 'unknown-fill' : ''}" style="width:${r.n / max * 100}%"></div>
      </div>
      <div class="row-value"><strong>${r.n}名</strong><span>${fmt(pct)}</span></div>
    </div>`;
  }).join('');
}

function renderPaperCounts() {
  const rows = [];
  for (const item of DATA.paper_counts) {
    const prof = rankCount(item.current_ranks, ['教授']);
    const assoc = rankCount(item.current_ranks, ['准教授']);
    const lecturer = rankCount(item.current_ranks, ['専任講師等']);
    rows.push(rankStackRow(
      `${item.label}・現在の職階`,
      `${item.n}名`,
      item.current_ranks,
      item.n,
      `教授${prof}・准教授${assoc}`,
      `専任講師等 ${lecturer}名`
    ));
    rows.push(rateRow(`${item.label}・教授・准教授`, `${item.n}名`, item.professor_associate, 'known'));
  }
  document.querySelector('#paper-count-chart').innerHTML = rankLegend(DATA.current_ranks) + rows.join('');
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
  rank_current: '現在の職階分布',
  professor_associate: '現在、教授・准教授',
  current: '現在、専任講師以上（補助指標）',
  ever: '一度でも専任講師以上に到達',
  transition: '掲載時点で未満 → その後到達'
};

function explorerItems() {
  const { dimension, outcome } = explorerState;
  let items = [];
  if (dimension === 'journals') {
    items = DATA.journals.map((j) => ({
      label: j.label,
      sublabel: `${j.n}名・対象論文${j.papers}本`,
      metric: outcome === 'rank_current' ? j.professor_associate : j[outcome],
      ranks: j.current_ranks
    }));
  } else if (dimension === 'years') {
    items = DATA.years.map((y) => ({
      label: `${y.label}年掲載`,
      sublabel: `${y.n}名・対象論文${y.papers}本`,
      metric: outcome === 'rank_current' ? y.professor_associate : y[outcome],
      ranks: y.current_ranks
    }));
  } else if (dimension === 'baseline') {
    items = DATA.baseline_groups
      .filter((g) => outcome !== 'transition' || g.transition)
      .map((g) => ({
        label: g.label,
        sublabel: `${g.n}名`,
        metric: outcome === 'rank_current' ? g.professor_associate : g[outcome],
        ranks: g.current_ranks
      }));
  } else if (dimension === 'paper_counts') {
    items = DATA.paper_counts.map((p) => ({
      label: `対象誌に${p.label}`,
      sublabel: outcome === 'transition' ? `掲載時点で未満 ${p.transition.n}名` : `${p.n}名`,
      metric: outcome === 'rank_current' ? p.professor_associate : p[outcome],
      ranks: p.current_ranks
    }));
  } else if (dimension === 'journal_year') {
    items = DATA.journal_year
      .filter((x) => x.n > 0)
      .map((x) => ({
        label: `${x.journal} ${x.year}年`,
        sublabel: `${x.n}名`,
        metric: outcome === 'rank_current' ? x.professor_associate : x[outcome],
        ranks: x.current_ranks
      }));
  } else if (dimension === 'cohorts') {
    items = DATA.cohorts.map((c) => ({
      label: c.label,
      sublabel: `${c.n}名・対象論文${c.papers}本`,
      metric: outcome === 'rank_current' ? c.professor_associate : c[outcome],
      ranks: c.current_ranks
    }));
  } else if (dimension === 'expansion_journals') {
    items = DATA.expansion_journals.map((j) => ({
      label: j.label,
      sublabel: `${j.cohort === 'young' ? '若手専用' : '大学拠点'}・${j.n}名・対象論文${j.papers}本`,
      metric: outcome === 'rank_current' ? j.professor_associate : j[outcome],
      ranks: j.current_ranks
    }));
  } else if (dimension === 'expansion_years') {
    items = DATA.expansion_years.map((y) => ({
      label: `${y.label}年掲載（別コホート）`,
      sublabel: `${y.n}名・対象論文${y.papers}本`,
      metric: outcome === 'rank_current' ? y.professor_associate : y[outcome],
      ranks: y.current_ranks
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
  if (explorerState.outcome === 'rank_current' && item.ranks) {
    const prof = rankCount(item.ranks, ['教授']);
    const assoc = rankCount(item.ranks, ['准教授']);
    const lecturer = rankCount(item.ranks, ['専任講師等']);
    const unknown = rankCount(item.ranks, ['不明']);
    const selected = explorerState.selected === item.label ? ' is-selected' : '';
    return `<button type="button" class="stack-row explorer-row${selected}" data-explorer-label="${esc(item.label)}" aria-pressed="${selected ? 'true' : 'false'}">
      <span class="row-label">${esc(item.label)}<small>${esc(item.sublabel)}・不明 ${unknown}名</small></span>
      <span class="stack-bar" role="img" aria-label="${esc(item.label)}の現在の職階分布">${rankSegments(item.ranks, m.n)}</span>
      <span class="row-value"><strong>教授${prof}・准教授${assoc}</strong><span>専任講師等 ${lecturer}名<br>不明 ${unknown}名</span></span>
    </button>`;
  }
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
  if (explorerState.outcome === 'rank_current' && item.ranks) {
    const rankText = item.ranks.filter((r) => r.n > 0).map((r) => `${r.label}${r.n}名`).join('、');
    box.innerHTML = `
      <h3>${esc(item.label)}</h3>
      <p>現在の職階：${esc(rankText)}。</p>
      <div class="detail-grid">
        <div><span>教授</span><strong>${rankCount(item.ranks, ['教授'])}名</strong></div>
        <div><span>准教授</span><strong>${rankCount(item.ranks, ['准教授'])}名</strong></div>
        <div><span>専任講師等</span><strong>${rankCount(item.ranks, ['専任講師等'])}名</strong></div>
        <div><span>不明</span><strong>${rankCount(item.ranks, ['不明'])}名</strong><br>${fmt(unknownPct)}</div>
      </div>
      <p>特任・客員は通常の教授・准教授・専任講師へ混ぜていません。不明が多い区分ほど、各職階の人数は下限として読む必要があります。</p>`;
    return;
  }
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
    <span>${esc(outcomeLabels[explorerState.outcome])}${explorerState.outcome === 'rank_current' ? '（合計は教授・准教授）' : ''}</span>`;

  document.querySelector('#explorer-chart').innerHTML = (explorerState.outcome === 'rank_current' ? rankLegend(DATA.current_ranks) : legend()) + (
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

  const transitionUnavailable = ['journals', 'years', 'journal_year', 'expansion_journals', 'expansion_years'].includes(explorerState.dimension);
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

function renderCohorts() {
  const ranksOf = (item) => cohortView === 'baseline' ? item.baseline_ranks : item.current_ranks;
  document.querySelector('#cohort-chart').innerHTML =
    rankLegend(DATA.cohorts.flatMap(ranksOf)) + DATA.cohorts.map((c) => {
      const ranks = ranksOf(c);
      const prof = rankCount(ranks, ['教授']);
      const assoc = rankCount(ranks, ['准教授']);
      const lecturer = rankCount(ranks, ['専任講師等']);
      const unknown = rankCount(ranks, ['不明']);
      return rankStackRow(
        c.label,
        `${c.n}名・対象論文${c.papers}本`,
        ranks,
        c.n,
        `教授${prof}・准教授${assoc}`,
        `専任講師等 ${lecturer}名<br>不明 ${unknown}名`
      );
    }).join('');

  document.querySelector('#expansion-journal-chart').innerHTML =
    rankLegend(DATA.current_ranks) + DATA.expansion_journals.map((j) => {
      const prof = rankCount(j.current_ranks, ['教授']);
      const assoc = rankCount(j.current_ranks, ['准教授']);
      const lecturer = rankCount(j.current_ranks, ['専任講師等']);
      const unknown = rankCount(j.current_ranks, ['不明']);
      return rankStackRow(
        j.label,
        `${j.cohort === 'young' ? '若手専用' : '大学拠点'}・${j.n}名・対象論文${j.papers}本`,
        j.current_ranks,
        j.n,
        `教授${prof}・准教授${assoc}`,
        `専任講師等 ${lecturer}名<br>不明 ${unknown}名`
      );
    }).join('');
  bindTooltips();
}

function renderWaffle() {
  let categories;
  let caption;
  if (waffleOutcome === 'rank_current') {
    categories = DATA.current_ranks;
    caption = '現在は教授34名、准教授65名、専任講師等18名、助教14名、非常勤・兼任講師18名、不明104名です。凡例を押すと、その職階だけが強調されます。';
  } else if (waffleOutcome === 'baseline') {
    categories = DATA.baseline_ranks;
    caption = '掲載時点は教授15名、准教授18名、専任講師等6名、大学院生・DC93名、不明81名でした。凡例を押すと、その区分だけが強調されます。';
  } else {
    const m = DATA.headline.current;
    categories = [
      { label: '専任講師以上', n: m.yes },
      { label: '未満', n: m.no },
      { label: '不明', n: m.unknown }
    ];
    caption = `補助指標として一括りにすると、現在は専任講師以上 ${m.yes}/${m.n}名（全員分母 ${fmt(m.all_pct)}、判明者分母 ${fmt(m.known_pct)}）です。`;
  }
  const dots = categories.flatMap((category) =>
    Array.from({ length: category.n }, () => category.label)
  );
  const dotClass = (label) => {
    if (label === '専任講師以上') return 'yes';
    if (label === '未満') return 'no';
    return rankClass(label);
  };
  document.querySelector('#waffle-chart').innerHTML = `
    <div class="waffle" role="img" aria-label="${esc(categories.filter((c) => c.n > 0).map((c) => `${c.label}${c.n}名`).join('、'))}">
      ${dots.map((label) => `<span class="waffle-dot ${dotClass(label)}" data-kind="${esc(label)}" data-tip="${esc(label)}"></span>`).join('')}
    </div>
    <div class="waffle-legend">
      ${categories.filter((c) => c.n > 0).map((c) =>
        `<button type="button" data-waffle-kind="${esc(c.label)}"><i class="swatch ${dotClass(c.label)}"></i> ${esc(c.label)} ${c.n}名</button>`
      ).join('')}
    </div>`;
  document.querySelector('#waffle-caption').textContent = caption;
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
  const outcomeColors = {
    '教授': '#173f5f',
    '准教授': '#147d73',
    '専任講師等': '#62a99f',
    '助教': '#9bb8c9',
    '非常勤・兼任講師': '#d8a7a0',
    '特別研究員PD': '#c98b5e',
    '大学院生・DC': '#e3c878',
    '特任・客員': '#8d7bb8',
    '研究所・研究員': '#7d8b6f',
    '海外大学教員': '#4f7f9f',
    'その他': '#b7a99a',
    '不明': '#c2bbab'
  };
  const outcomes = DATA.rank_order.map((label) => ({
    key: label,
    label: `現在：${label}`,
    color: outcomeColors[label] || '#b7a99a'
  }));
  const outcomeCount = (group, key) => rankCount(group.current_ranks, [key]);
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
      const count = outcomeCount(group, outcome.key);
      const segmentHeight = count * scale;
      leftSegments.push({ group, outcome, count, y: segmentY, height: segmentHeight });
      segmentY += segmentHeight;
    }
    leftY += groupHeight + gap;
  }

  const rightTotals = outcomes.map((outcome) => ({
    ...outcome,
    total: groups.reduce((sum, group) => sum + outcomeCount(group, outcome.key), 0)
  }));
  let rightY = top;
  const rightSegments = new Map();
  for (const outcome of rightTotals) {
    let segmentY = rightY;
    for (const group of groups) {
      const count = outcomeCount(group, outcome.key);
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

document.querySelectorAll('[data-baseline-view]').forEach((button) => {
  button.addEventListener('click', () => {
    baselineView = button.dataset.baselineView;
    document.querySelectorAll('[data-baseline-view]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderBaseline();
    bindTooltips();
  });
});

document.querySelectorAll('[data-cohort-view]').forEach((button) => {
  button.addEventListener('click', () => {
    cohortView = button.dataset.cohortView;
    document.querySelectorAll('[data-cohort-view]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderCohorts();
  });
});

document.querySelectorAll('[data-journal-outcome]').forEach((button) => {
  button.addEventListener('click', () => {
    journalOutcome = button.dataset.journalOutcome;
    document.querySelectorAll('[data-cohort-view]').forEach((button) => {
  button.addEventListener('click', () => {
    cohortView = button.dataset.cohortView;
    document.querySelectorAll('[data-cohort-view]').forEach((b) => b.classList.toggle('is-active', b === button));
    renderCohorts();
  });
});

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
    renderCohorts();
    renderWaffle();
    renderFlow();
    bindTooltips();
  })
  .catch((error) => {
    document.querySelectorAll('.chart-card').forEach((card) => {
      card.innerHTML = `<p class="error">集計データを読み込めませんでした（${esc(error.message)}）。</p>`;
    });
  });
