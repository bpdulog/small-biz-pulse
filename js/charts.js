/**
 * SmallBiz Pulse — Zero-Dependency Responsive SVG Charts
 */
(function (global) {
  'use strict';

  const { fmtCurrency } = global.SmallBizFinance;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderMonthlyTrendChart(container, monthly, currency) {
    if (!container) return;
    if (!monthly || monthly.length === 0) {
      container.innerHTML = '<div class="empty-chart">No monthly data available.</div>';
      return;
    }

    const W = 720;
    const H = 280;
    const pad = { top: 24, right: 20, bottom: 42, left: 60 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const maxVal = Math.max(
      100,
      ...monthly.map((m) => Math.max(m.revenue, m.totalExpenses))
    );
    const minVal = Math.min(0, ...monthly.map((m) => m.netProfit));
    const range = maxVal - minVal || 1;

    const yFor = (val) => pad.top + ((maxVal - val) / range) * plotH;
    const zeroY = yFor(0);

    // Gridlines (4 ticks)
    const ticks = 4;
    let gridSvg = '';
    for (let i = 0; i <= ticks; i++) {
      const val = minVal + (range * i) / ticks;
      const y = yFor(val);
      gridSvg += `
        <line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" class="chart-grid" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" class="chart-axis-text">${escapeHtml(fmtCurrency(val, currency, true))}</text>
      `;
    }

    const slotW = plotW / monthly.length;
    const barW = Math.max(6, Math.min(20, slotW * 0.3));
    let barsSvg = '';
    const linePoints = [];

    monthly.forEach((m, i) => {
      const cx = pad.left + slotW * i + slotW / 2;
      const revY = yFor(m.revenue);
      const revH = Math.max(1, zeroY - revY);
      const expY = yFor(m.totalExpenses);
      const expH = Math.max(1, zeroY - expY);
      const netY = yFor(m.netProfit);

      linePoints.push(`${cx.toFixed(1)},${netY.toFixed(1)}`);

      const shortMonth = m.month.length >= 7 ? m.month.slice(2) : m.month;

      barsSvg += `
        <g class="chart-col" data-idx="${i}">
          <rect x="${cx - barW - 1.5}" y="${revY}" width="${barW}" height="${revH}" rx="3" class="bar-revenue" />
          <rect x="${cx + 1.5}" y="${expY}" width="${barW}" height="${expH}" rx="3" class="bar-expense" />
          <circle cx="${cx}" cy="${netY}" r="4" class="dot-net" />
          <rect x="${pad.left + slotW * i}" y="${pad.top}" width="${slotW}" height="${plotH}" fill="transparent" class="chart-hover-target" data-idx="${i}" />
          <text x="${cx}" y="${H - 14}" text-anchor="middle" class="chart-axis-text">${escapeHtml(shortMonth)}</text>
        </g>
      `;
    });

    const lineSvg = `<polyline fill="none" points="${linePoints.join(' ')}" class="line-net" />`;

    container.innerHTML = `
      <div class="svg-chart-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="svg-chart" role="img" aria-label="Monthly revenue, expenses, and net profit chart">
          ${gridSvg}
          <line x1="${pad.left}" y1="${zeroY}" x2="${W - pad.right}" y2="${zeroY}" class="chart-zero" />
          ${barsSvg}
          ${lineSvg}
        </svg>
        <div class="chart-tooltip" hidden></div>
      </div>
    `;

    const tooltip = container.querySelector('.chart-tooltip');
    const targets = container.querySelectorAll('.chart-hover-target');
    const wrap = container.querySelector('.svg-chart-wrap');

    targets.forEach((el) => {
      el.addEventListener('mouseenter', (e) => {
        const idx = Number(el.getAttribute('data-idx'));
        const m = monthly[idx];
        if (!m) return;
        tooltip.innerHTML = `
          <div class="tt-title">${escapeHtml(m.month)}</div>
          <div class="tt-row"><span class="dot dot-rev"></span>Revenue: <strong>${escapeHtml(fmtCurrency(m.revenue, currency))}</strong></div>
          <div class="tt-row"><span class="dot dot-exp"></span>Expenses: <strong>${escapeHtml(fmtCurrency(m.totalExpenses, currency))}</strong></div>
          <div class="tt-row"><span class="dot dot-net-bg"></span>Net Profit: <strong>${escapeHtml(fmtCurrency(m.netProfit, currency))}</strong> (${m.netMargin.toFixed(1)}%)</div>
        `;
        tooltip.hidden = false;
        positionTooltip(e, wrap, tooltip);
      });
      el.addEventListener('mousemove', (e) => positionTooltip(e, wrap, tooltip));
      el.addEventListener('mouseleave', () => {
        tooltip.hidden = true;
      });
    });
  }

  function positionTooltip(e, wrap, tooltip) {
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left + 12;
    const y = e.clientY - rect.top - 10;
    const maxLeft = Math.max(8, rect.width - 195);
    tooltip.style.left = `${Math.min(maxLeft, Math.max(8, x))}px`;
    tooltip.style.top = `${Math.max(8, y)}px`;
  }

  function renderDollarBreakdown(container, totals, currency) {
    if (!container) return;
    const rev = totals.revenue || 0;
    if (rev <= 0) {
      container.innerHTML = '<div class="empty-chart">Enter revenue to see where every dollar goes.</div>';
      return;
    }

    const segments = [
      { label: 'COGS (Direct Costs)', value: totals.cogs, color: '#64748b' },
      { label: 'Payroll & Wages', value: totals.payroll, color: '#3b82f6' },
      { label: 'Rent & Utilities', value: totals.rentAndUtilities, color: '#8b5cf6' },
      { label: 'Marketing', value: totals.marketing, color: '#f59e0b' },
      { label: 'Other OpEx', value: totals.otherOpex, color: '#94a3b8' },
      {
        label: totals.netProfit >= 0 ? 'Net Profit Kept' : 'Net Loss',
        value: Math.max(0, totals.netProfit),
        raw: totals.netProfit,
        color: totals.netProfit >= 0 ? '#10b981' : '#ef4444'
      }
    ];

    const totalStack = segments.reduce((s, seg) => s + seg.value, 0) || 1;

    const barHtml = segments
      .filter((s) => s.value > 0)
      .map((s) => {
        const pct = (s.value / totalStack) * 100;
        return `<div class="stacked-seg" style="width:${pct.toFixed(2)}%;background:${s.color}" title="${escapeHtml(s.label)}: ${pct.toFixed(1)}%"></div>`;
      })
      .join('');

    const rowsHtml = segments
      .map((s) => {
        const displayVal = s.raw !== undefined ? s.raw : s.value;
        const pctOfRev = (displayVal / rev) * 100;
        return `
          <div class="breakdown-row">
            <div class="breakdown-label">
              <span class="swatch" style="background:${s.color}"></span>
              <span>${escapeHtml(s.label)}</span>
            </div>
            <div class="breakdown-vals">
              <span class="breakdown-pct">${pctOfRev.toFixed(1)}%</span>
              <span class="breakdown-amt">${escapeHtml(fmtCurrency(displayVal, currency))}</span>
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="stacked-bar">${barHtml}</div>
      <div class="breakdown-list">${rowsHtml}</div>
    `;
  }

  function renderWorkingCapitalChart(container, bs, currency) {
    if (!container) return;
    const maxSide = Math.max(100, bs.currentAssets, bs.currentLiabilities);

    const assets = [
      { label: 'Cash on Hand', val: bs.cashOnHand, color: '#10b981' },
      { label: 'Accounts Receivable', val: bs.accountsReceivable, color: '#3b82f6' },
      { label: 'Inventory & Other', val: bs.inventoryAndOther, color: '#93c5fd' }
    ];
    const liabilities = [
      { label: 'Accounts Payable', val: bs.accountsPayable, color: '#f59e0b' },
      { label: 'Short-Term Debt', val: bs.shortTermDebt, color: '#ef4444' }
    ];

    const renderGroup = (title, total, items) => {
      const segs = items
        .filter((i) => i.val > 0)
        .map((i) => {
          const w = (i.val / maxSide) * 100;
          return `<div class="wc-seg" style="width:${w.toFixed(2)}%;background:${i.color}" title="${escapeHtml(i.label)}: ${escapeHtml(fmtCurrency(i.val, currency))}"></div>`;
        })
        .join('');

      const legend = items
        .map(
          (i) => `
          <span class="wc-item">
            <span class="swatch" style="background:${i.color}"></span>
            ${escapeHtml(i.label)}: <strong>${escapeHtml(fmtCurrency(i.val, currency))}</strong>
          </span>
        `
        )
        .join('');

      return `
        <div class="wc-group">
          <div class="wc-head">
            <span>${escapeHtml(title)}</span>
            <strong>${escapeHtml(fmtCurrency(total, currency))}</strong>
          </div>
          <div class="wc-track">${segs || '<div class="wc-empty"></div>'}</div>
          <div class="wc-legend">${legend}</div>
        </div>
      `;
    };

    container.innerHTML =
      renderGroup('Current Assets (What you have / are owed)', bs.currentAssets, assets) +
      renderGroup('Current Liabilities (Due within 12 months)', bs.currentLiabilities, liabilities);
  }

  global.SmallBizCharts = {
    renderMonthlyTrendChart,
    renderDollarBreakdown,
    renderWorkingCapitalChart
  };
})(window);
