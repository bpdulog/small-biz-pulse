/**
 * SmallBiz Pulse — Application State, DOM Rendering & Event Wiring
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'smallbiz_pulse_data_v1';
  const { analyzeFinancials, simulateWhatIf, parseCsvToMonthly, exportMonthlyCsv, fmtCurrency } =
    window.SmallBizFinance;
  const { renderMonthlyTrendChart, renderDollarBreakdown, renderWorkingCapitalChart } =
    window.SmallBizCharts;

  const FALLBACK_DEMO = {
    businessName: 'Brightleaf Goods & Services',
    industry: 'General Small Business',
    currency: 'USD',
    asOfDate: '2026-11-30',
    balanceSheet: {
      cashOnHand: 68500,
      accountsReceivable: 24200,
      inventoryAndOtherCurrentAssets: 18500,
      accountsPayable: 14800,
      shortTermDebt: 9500
    },
    monthly: [
      { month: '2025-12', revenue: 42000, cogs: 17640, payroll: 12500, rentAndUtilities: 3800, marketing: 2100, otherOpex: 2400 },
      { month: '2026-01', revenue: 36500, cogs: 15695, payroll: 12500, rentAndUtilities: 3800, marketing: 1800, otherOpex: 2200 },
      { month: '2026-02', revenue: 38200, cogs: 16044, payroll: 12500, rentAndUtilities: 3800, marketing: 1950, otherOpex: 2150 },
      { month: '2026-03', revenue: 44800, cogs: 18368, payroll: 12800, rentAndUtilities: 3800, marketing: 2400, otherOpex: 2500 },
      { month: '2026-04', revenue: 46100, cogs: 18901, payroll: 12800, rentAndUtilities: 3800, marketing: 2500, otherOpex: 2350 },
      { month: '2026-05', revenue: 49500, cogs: 19800, payroll: 13200, rentAndUtilities: 3800, marketing: 2700, otherOpex: 2600 },
      { month: '2026-06', revenue: 51200, cogs: 20480, payroll: 13200, rentAndUtilities: 3950, marketing: 2850, otherOpex: 2550 },
      { month: '2026-07', revenue: 47800, cogs: 19598, payroll: 13200, rentAndUtilities: 3950, marketing: 2400, otherOpex: 2400 },
      { month: '2026-08', revenue: 50400, cogs: 20160, payroll: 13500, rentAndUtilities: 3950, marketing: 2600, otherOpex: 2500 },
      { month: '2026-09', revenue: 53900, cogs: 21560, payroll: 13500, rentAndUtilities: 3950, marketing: 2900, otherOpex: 2650 },
      { month: '2026-10', revenue: 55600, cogs: 22240, payroll: 13800, rentAndUtilities: 3950, marketing: 3100, otherOpex: 2700 },
      { month: '2026-11', revenue: 58400, cogs: 22776, payroll: 13800, rentAndUtilities: 3950, marketing: 3250, otherOpex: 2800 }
    ]
  };

  const GLOSSARY_TERMS = [
    {
      term: 'Gross Margin (%)',
      meaning: 'How much of every sales dollar remains after paying direct costs (materials, inventory, direct labor).',
      meta: 'Formula: (Revenue - COGS) / Revenue • Healthy: 40%+ (services often 60%+)'
    },
    {
      term: 'Net Profit Margin (%)',
      meaning: 'The percentage of revenue left as true bottom-line profit after all operating expenses are paid.',
      meta: 'Formula: Net Profit / Revenue • Healthy: 10%–20% for most small businesses'
    },
    {
      term: 'Break-Even Point',
      meaning: 'The minimum monthly sales needed to cover all fixed and variable costs—where profit is $0.',
      meta: 'Formula: Operating Expenses / Gross Margin Ratio • Aim for 15%+ cushion above this'
    },
    {
      term: 'Cash Runway',
      meaning: 'How many months your cash on hand will last if your business is burning cash each month.',
      meta: 'Formula: Cash / Monthly Net Burn • Healthy: Cash-flow positive or 9+ months'
    },
    {
      term: 'Current Ratio',
      meaning: 'Measures whether short-term assets (cash, receivables, inventory) can cover bills due within 12 months.',
      meta: 'Formula: Current Assets / Current Liabilities • Healthy: 1.5x to 3.0x'
    },
    {
      term: 'Working Capital',
      meaning: 'The day-to-day financial cushion available to fund operations, payroll, and inventory.',
      meta: 'Formula: Current Assets - Current Liabilities • Healthy: Positive and growing'
    }
  ];

  let currentData = null;
  let currentAnalysis = null;
  let isCustomData = false;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function loadInitialData() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        currentData = JSON.parse(saved);
        isCustomData = true;
        renderAll();
        return;
      } catch (_) {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    await loadDemoData();
  }

  async function loadDemoData() {
    try {
      const res = await fetch('./data/demo.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      currentData = await res.json();
    } catch (_) {
      currentData = JSON.parse(JSON.stringify(FALLBACK_DEMO));
    }
    isCustomData = false;
    renderAll();
  }

  function saveCustomData(data) {
    currentData = data;
    isCustomData = true;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    renderAll();
  }

  function renderAll() {
    currentAnalysis = analyzeFinancials(currentData);
    const a = currentAnalysis;
    const c = a.currency;

    // Header
    $('biz-name').textContent = a.businessName;
    $('biz-industry').textContent = a.industry;
    $('as-of-date').textContent = a.asOfDate ? `As of ${a.asOfDate}` : `${a.count} months`;

    const badge = $('data-badge');
    badge.textContent = isCustomData ? 'Custom Browser Data' : 'Demo Data';
    badge.className = `badge ${isCustomData ? 'badge-custom' : 'badge-demo'}`;
    $('btn-reset-demo').hidden = !isCustomData;

    // Health Score
    $('health-score').textContent = a.health.score;
    const pill = $('health-pill');
    pill.textContent = a.health.label;
    pill.className = `status-pill status-${a.health.status}`;

    const pillars = [
      { label: 'Profitability', val: a.health.pillars.profitability },
      { label: 'Liquidity', val: a.health.pillars.liquidity },
      { label: 'Cash Runway', val: a.health.pillars.runway },
      { label: 'Break-Even Cushion', val: a.health.pillars.cushion }
    ];
    $('health-pillars').innerHTML = pillars
      .map(
        (p) => `
      <div class="pillar-row">
        <div class="pillar-head"><span>${p.label}</span><span>${p.val} / 25</span></div>
        <div class="pillar-track"><div class="pillar-fill" style="width:${(p.val / 25) * 100}%"></div></div>
      </div>`
      )
      .join('');

    // KPIs
    $('kpi-cash').textContent = fmtCurrency(a.balanceSheet.cashOnHand, c);
    $('kpi-runway').textContent =
      a.ratios.runwayMonths === Infinity
        ? `Cash-flow positive (${a.ratios.zeroRevBufferMonths.toFixed(1)} mo zero-rev buffer)`
        : `${a.ratios.runwayMonths.toFixed(1)} months runway at current burn`;

    $('kpi-net-profit').textContent = fmtCurrency(a.averages.netProfit, c);
    $('kpi-net-margin').textContent = `Period net margin: ${a.ratios.netMarginPct.toFixed(1)}%`;

    $('kpi-gross-margin').textContent = `${a.ratios.grossMarginPct.toFixed(1)}%`;
    $('kpi-gross-profit').textContent = `Gross profit: ${fmtCurrency(a.totals.grossProfit, c)}`;

    $('kpi-breakeven').textContent = fmtCurrency(a.ratios.breakEvenMonthly, c);
    const diff = a.averages.revenue - a.ratios.breakEvenMonthly;
    $('kpi-breakeven-sub').textContent =
      diff >= 0
        ? `Avg sales are ${fmtCurrency(diff, c)} above break-even`
        : `Avg sales are ${fmtCurrency(Math.abs(diff), c)} below break-even`;

    // Insights
    $('insights-list').innerHTML = a.insights
      .map(
        (ins) => `
      <div class="insight-card insight-${ins.tone}">
        <div class="insight-title">${escapeHtml(ins.title)}</div>
        <p class="insight-detail">${escapeHtml(ins.detail)}</p>
      </div>`
      )
      .join('');

    // Charts
    renderMonthlyTrendChart($('chart-monthly-trend'), a.monthly, c);
    $('period-rev-total').textContent = `Total Revenue: ${fmtCurrency(a.totals.revenue, c)}`;
    renderDollarBreakdown($('chart-dollar-breakdown'), a.totals, c);
    renderWorkingCapitalChart($('chart-working-capital'), a.balanceSheet, c);

    // Working capital metrics
    $('wc-net').textContent = fmtCurrency(a.ratios.workingCapital, c);
    $('wc-current-ratio').textContent = `${a.ratios.currentRatio.toFixed(2)}x`;
    $('wc-quick-ratio').textContent = `${a.ratios.quickRatio.toFixed(2)}x`;
    $('wc-buffer').textContent =
      a.ratios.zeroRevBufferMonths === Infinity ? '∞' : `${a.ratios.zeroRevBufferMonths.toFixed(1)} mo`;

    renderSimulator();
  }

  function renderSimulator() {
    if (!currentAnalysis) return;
    const c = currentAnalysis.currency;
    const revPct = Number($('sim-rev').value);
    const cogsPct = Number($('sim-cogs').value);
    const opexPct = Number($('sim-opex').value);
    const hireCost = Number($('sim-hire').value);

    $('sim-rev-val').textContent = `${revPct > 0 ? '+' : ''}${revPct}%`;
    $('sim-cogs-val').textContent = `${cogsPct > 0 ? '+' : ''}${cogsPct}%`;
    $('sim-opex-val').textContent = `${opexPct > 0 ? '+' : ''}${opexPct}%`;
    $('sim-hire-val').textContent = fmtCurrency(hireCost, c);

    const sim = simulateWhatIf(currentAnalysis, {
      revenuePct: revPct,
      cogsPct,
      opexPct,
      newMonthlyCost: hireCost
    });

    const deltaSign = sim.profitDelta >= 0 ? '+' : '';
    const deltaClass = sim.profitDelta >= 0 ? 'delta-pos' : 'delta-neg';

    $('sim-results').innerHTML = `
      <div class="sim-box">
        <span class="eyebrow">Simulated Monthly Profit</span>
        <div class="sim-box-val">${escapeHtml(fmtCurrency(sim.netProfit, c))}</div>
        <div class="sim-delta ${deltaClass}">${deltaSign}${escapeHtml(fmtCurrency(sim.profitDelta, c))} / mo vs. baseline</div>
      </div>
      <div class="sim-box">
        <span class="eyebrow">Simulated Net Margin</span>
        <div class="sim-box-val">${sim.netMargin.toFixed(1)}%</div>
        <div class="sim-delta">Baseline: ${(currentAnalysis.averages.revenue > 0 ? (currentAnalysis.averages.netProfit / currentAnalysis.averages.revenue) * 100 : 0).toFixed(1)}%</div>
      </div>
      <div class="sim-box">
        <span class="eyebrow">New Break-Even Revenue</span>
        <div class="sim-box-val">${escapeHtml(fmtCurrency(sim.breakEvenMonthly, c))}</div>
        <div class="sim-delta">Baseline: ${escapeHtml(fmtCurrency(currentAnalysis.ratios.breakEvenMonthly, c))}</div>
      </div>
      <div class="sim-box">
        <span class="eyebrow">Simulated Cash Runway</span>
        <div class="sim-box-val">${sim.runwayMonths === Infinity ? 'Cash Positive' : `${sim.runwayMonths.toFixed(1)} mo`}</div>
        <div class="sim-delta">Cash on hand: ${escapeHtml(fmtCurrency(currentAnalysis.balanceSheet.cashOnHand, c))}</div>
      </div>
    `;
  }

  function renderGlossary(filter = '') {
    const q = filter.trim().toLowerCase();
    const filtered = GLOSSARY_TERMS.filter(
      (g) => !q || g.term.toLowerCase().includes(q) || g.meaning.toLowerCase().includes(q)
    );
    $('glossary-grid').innerHTML = filtered
      .map(
        (g) => `
      <div class="card glossary-card">
        <h3>${escapeHtml(g.term)}</h3>
        <p>${escapeHtml(g.meaning)}</p>
        <div class="glossary-meta">${escapeHtml(g.meta)}</div>
      </div>`
      )
      .join('');
  }

  // Modal & Form helpers
  function openModal(tabId) {
    populateEditForm();
    switchTab(tabId || 'tab-edit');
    $('import-feedback').hidden = true;
    $('data-modal').hidden = false;
  }

  function closeModal() {
    $('data-modal').hidden = true;
  }

  function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      const active = panel.id === tabId;
      panel.classList.toggle('active', active);
      panel.hidden = !active;
    });
  }

  function populateEditForm() {
    const d = currentData;
    const bs = d.balanceSheet || {};
    $('in-biz-name').value = d.businessName || '';
    $('in-industry').value = d.industry || '';
    $('in-as-of').value = d.asOfDate || '';
    $('in-cash').value = bs.cashOnHand ?? 0;
    $('in-ar').value = bs.accountsReceivable ?? 0;
    $('in-inv').value = bs.inventoryAndOtherCurrentAssets ?? 0;
    $('in-ap').value = bs.accountsPayable ?? 0;
    $('in-debt').value = bs.shortTermDebt ?? 0;

    const tbody = $('edit-monthly-tbody');
    tbody.innerHTML = '';
    (d.monthly || []).forEach((m) => appendMonthRow(m));
  }

  function appendMonthRow(m = {}) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="text" class="month-in" value="${escapeHtml(m.month || '2026-12')}" required /></td>
      <td><input type="number" min="0" step="10" value="${m.revenue ?? 0}" /></td>
      <td><input type="number" min="0" step="10" value="${m.cogs ?? 0}" /></td>
      <td><input type="number" min="0" step="10" value="${m.payroll ?? 0}" /></td>
      <td><input type="number" min="0" step="10" value="${m.rentAndUtilities ?? 0}" /></td>
      <td><input type="number" min="0" step="10" value="${m.marketing ?? 0}" /></td>
      <td><input type="number" min="0" step="10" value="${m.otherOpex ?? 0}" /></td>
      <td><button type="button" class="btn-icon btn-del-row" title="Remove row">&times;</button></td>
    `;
    tr.querySelector('.btn-del-row').addEventListener('click', () => {
      if ($('edit-monthly-tbody').children.length > 1) tr.remove();
    });
    $('edit-monthly-tbody').appendChild(tr);
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function wireEvents() {
    $('btn-open-edit').addEventListener('click', () => openModal('tab-edit'));
    $('btn-open-import').addEventListener('click', () => openModal('tab-import'));
    $('btn-close-modal').addEventListener('click', closeModal);
    $('data-modal').addEventListener('click', (e) => {
      if (e.target === $('data-modal')) closeModal();
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    $('btn-print').addEventListener('click', () => window.print());

    $('btn-reset-demo').addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      loadDemoData();
    });

    // Simulator sliders
    ['sim-rev', 'sim-cogs', 'sim-opex', 'sim-hire'].forEach((id) => {
      $(id).addEventListener('input', renderSimulator);
    });
    $('btn-reset-sim').addEventListener('click', () => {
      $('sim-rev').value = 0;
      $('sim-cogs').value = 0;
      $('sim-opex').value = 0;
      $('sim-hire').value = 0;
      renderSimulator();
    });

    // Glossary filter
    $('glossary-search').addEventListener('input', (e) => renderGlossary(e.target.value));

    // Edit form submit
    $('btn-add-month').addEventListener('click', () => appendMonthRow());
    $('edit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const rows = Array.from($('edit-monthly-tbody').querySelectorAll('tr')).map((tr) => {
        const inputs = tr.querySelectorAll('input');
        return {
          month: inputs[0].value.trim(),
          revenue: Number(inputs[1].value) || 0,
          cogs: Number(inputs[2].value) || 0,
          payroll: Number(inputs[3].value) || 0,
          rentAndUtilities: Number(inputs[4].value) || 0,
          marketing: Number(inputs[5].value) || 0,
          otherOpex: Number(inputs[6].value) || 0
        };
      });

      saveCustomData({
        ...currentData,
        businessName: $('in-biz-name').value.trim() || 'My Small Business',
        industry: $('in-industry').value.trim() || 'General Small Business',
        asOfDate: $('in-as-of').value.trim(),
        balanceSheet: {
          cashOnHand: Number($('in-cash').value) || 0,
          accountsReceivable: Number($('in-ar').value) || 0,
          inventoryAndOtherCurrentAssets: Number($('in-inv').value) || 0,
          accountsPayable: Number($('in-ap').value) || 0,
          shortTermDebt: Number($('in-debt').value) || 0
        },
        monthly: rows
      });
      closeModal();
    });

    // File upload (CSV / JSON)
    $('file-upload').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const fb = $('import-feedback');
      try {
        const text = await file.text();
        if (file.name.toLowerCase().endsWith('.json')) {
          const parsed = JSON.parse(text);
          if (!Array.isArray(parsed.monthly)) {
            throw new Error('JSON must contain a "monthly" array.');
          }
          saveCustomData(parsed);
        } else {
          const monthly = parseCsvToMonthly(text);
          saveCustomData({
            ...currentData,
            asOfDate: monthly[monthly.length - 1].month,
            monthly
          });
        }
        fb.textContent = `Loaded "${file.name}" successfully.`;
        fb.className = 'feedback-msg feedback-ok';
        fb.hidden = false;
        setTimeout(closeModal, 600);
      } catch (err) {
        fb.textContent = err.message || 'Could not parse file.';
        fb.className = 'feedback-msg feedback-err';
        fb.hidden = false;
      } finally {
        e.target.value = '';
      }
    });

    // Downloads
    $('btn-dl-csv').addEventListener('click', () => {
      downloadFile('financials-monthly.csv', exportMonthlyCsv(currentData.monthly || []), 'text/csv');
    });
    $('btn-dl-json').addEventListener('click', () => {
      downloadFile('financials-full.json', JSON.stringify(currentData, null, 2), 'application/json');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderGlossary();
    wireEvents();
    loadInitialData();
  });
})();
