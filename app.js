const tooltip = document.querySelector('#tooltip');
let DATA = null;
let baselineMode = 'known';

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
  return `<div class="segment ${kind}" style="width:${width}%" data-tip="${esc(label)}：${count}名（${fmt(width)}）">${text}</div>`;
}

function stackRow(label, sublabel, metric, valueLabel = '判明者分母') {
  return `<div class="stack-row">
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
  const journals = [...DATA.journals].sort((a, b) => b.current.all_pct - a.current.all_pct);
  document.querySelector('#journal-chart').innerHTML = legend() + journals
    .map((j) => stackRow(j.label, `${j.n}名・対象論文${j.papers}本・全員分母 ${fmt(j.current.all_pct)}`, j.current))
    .join('');
}

function renderYears() {
  document.querySelector('#year-chart').innerHTML = legend() + DATA.years
    .map((y) => stackRow(`${y.label}年掲載`, `${y.n}名・対象論文${y.papers}本・全員分母 ${fmt(y.current.all_pct)}`, y.current))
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

function bindTooltips() {
  document.querySelectorAll('[data-tip]').forEach((el) => {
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
    bindTooltips();
  })
  .catch((error) => {
    document.querySelectorAll('.chart-card').forEach((card) => {
      card.innerHTML = `<p class="error">集計データを読み込めませんでした（${esc(error.message)}）。</p>`;
    });
  });
