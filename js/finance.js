/**
 * SmallBiz Pulse — Financial Calculation Engine & Data Parsers
 * Pure functions, zero dependencies.
 */
(function (global) {
  'use strict';

  function num(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function computeMonthMetrics(m) {
    const revenue = Math.max(0, num(m.revenue));
    const cogs = Math.max(0, num(m.cogs));
    const payroll = Math.max(0, num(m.payroll));
    const rentAndUtilities = Math.max(0, num(m.rentAndUtilities));
    const marketing = Math.max(0, num(m.marketing));
    const otherOpex = Math.max(0, num(m.otherOpex));

    const grossProfit = revenue - cogs;
    const totalOpex = payroll + rentAndUtilities + marketing + otherOpex;
    const totalExpenses = cogs + totalOpex;
    const netProfit = revenue - totalExpenses;

    const grossMargin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
    const netMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    return {
      month: String(m.month || ''),
      revenue,
      cogs,
      payroll,
      rentAndUtilities,
      marketing,
      otherOpex,
      grossProfit,
      totalOpex,
      totalExpenses,
      netProfit,
      grossMargin,
      netMargin
    };
  }

  /**
   * Computes full financial summary from dataset.
   * Uses the trailing 3 months (or all available if < 3) for "current monthly run-rate"
   * and full period for annual/period totals.
   */
  function analyzeFinancials(data) {
    const monthlyRaw = Array.isArray(data.monthly) ? data.monthly : [];
    const monthly = monthlyRaw.map(computeMonthMetrics);
    const count = monthly.length;

    const latest = count > 0 ? monthly[count - 1] : computeMonthMetrics({});
    const prev = count > 1 ? monthly[count - 2] : latest;

    const sumField = (arr, key) => arr.reduce((acc, item) => acc + item[key], 0);
    const totalRevenue = sumField(monthly, 'revenue');
    const totalCogs = sumField(monthly, 'cogs');
    const totalPayroll = sumField(monthly, 'payroll');
    const totalRent = sumField(monthly, 'rentAndUtilities');
    const totalMarketing = sumField(monthly, 'marketing');
    const totalOtherOpex = sumField(monthly, 'otherOpex');
    const totalOpex = sumField(monthly, 'totalOpex');
    const totalGrossProfit = totalRevenue - totalCogs;
    const totalNetProfit = totalRevenue - totalCogs - totalOpex;

    const avgWindow = monthly.slice(-Math.min(3, Math.max(1, count)));
    const avgRevenue = sumField(avgWindow, 'revenue') / (avgWindow.length || 1);
    const avgCogs = sumField(avgWindow, 'cogs') / (avgWindow.length || 1);
    const avgOpex = sumField(avgWindow, 'totalOpex') / (avgWindow.length || 1);
    const avgNetProfit = sumField(avgWindow, 'netProfit') / (avgWindow.length || 1);

    const grossMarginPct = totalRevenue > 0 ? (totalGrossProfit / totalRevenue) * 100 : 0;
    const netMarginPct = totalRevenue > 0 ? (totalNetProfit / totalRevenue) * 100 : 0;
    const latestNetMarginPct = latest.netMargin;

    // Break-even monthly revenue = Fixed OpEx / Gross Margin Ratio
    const gmRatio = avgRevenue > 0 ? (avgRevenue - avgCogs) / avgRevenue : 0;
    const breakEvenMonthly = gmRatio > 0.01 ? avgOpex / gmRatio : avgOpex;
    const breakEvenCushionPct = breakEvenMonthly > 0
      ? ((avgRevenue - breakEvenMonthly) / breakEvenMonthly) * 100
      : 0;

    // Revenue growth (latest vs prior month, and first half vs second half)
    const momRevenueGrowth = prev.revenue > 0
      ? ((latest.revenue - prev.revenue) / prev.revenue) * 100
      : 0;

    // Balance sheet & liquidity
    const bs = data.balanceSheet || {};
    const cashOnHand = Math.max(0, num(bs.cashOnHand));
    const accountsReceivable = Math.max(0, num(bs.accountsReceivable));
    const inventoryAndOther = Math.max(0, num(bs.inventoryAndOtherCurrentAssets));
    const accountsPayable = Math.max(0, num(bs.accountsPayable));
    const shortTermDebt = Math.max(0, num(bs.shortTermDebt));

    const currentAssets = cashOnHand + accountsReceivable + inventoryAndOther;
    const quickAssets = cashOnHand + accountsReceivable;
    const currentLiabilities = accountsPayable + shortTermDebt;

    const currentRatio = currentLiabilities > 0 ? currentAssets / currentLiabilities : (currentAssets > 0 ? 5.0 : 0);
    const quickRatio = currentLiabilities > 0 ? quickAssets / currentLiabilities : (quickAssets > 0 ? 5.0 : 0);
    const workingCapital = currentAssets - currentLiabilities;

    // Cash runway
    // If net profit >= 0, business is cash-flow positive (runway is self-sustaining; also show "expense buffer" months if revenue stopped)
    const monthlyBurn = avgNetProfit < 0 ? Math.abs(avgNetProfit) : 0;
    const runwayMonths = monthlyBurn > 0 ? cashOnHand / monthlyBurn : Infinity;
    const zeroRevBufferMonths = (avgCogs + avgOpex) > 0 ? cashOnHand / (avgCogs + avgOpex) : Infinity;

    // Health Score (0 - 100) across 4 equal pillars (25 pts each)
    // 1. Profitability (Net Margin)
    let profitScore = 0;
    if (netMarginPct >= 15) profitScore = 25;
    else if (netMarginPct >= 8) profitScore = 20 + ((netMarginPct - 8) / 7) * 5;
    else if (netMarginPct >= 0) profitScore = 10 + (netMarginPct / 8) * 10;
    else profitScore = Math.max(0, 10 + netMarginPct * 0.5);

    // 2. Liquidity (Current Ratio)
    let liquidityScore = 0;
    if (currentRatio >= 2.0) liquidityScore = 25;
    else if (currentRatio >= 1.2) liquidityScore = 16 + ((currentRatio - 1.2) / 0.8) * 9;
    else if (currentRatio >= 0.8) liquidityScore = 8 + ((currentRatio - 0.8) / 0.4) * 8;
    else liquidityScore = Math.max(0, (currentRatio / 0.8) * 8);

    // 3. Cash Runway / Buffer
    let runwayScore = 0;
    if (runwayMonths === Infinity) {
      runwayScore = zeroRevBufferMonths >= 2 ? 25 : 20 + (zeroRevBufferMonths / 2) * 5;
    } else if (runwayMonths >= 12) runwayScore = 22;
    else if (runwayMonths >= 6) runwayScore = 14 + ((runwayMonths - 6) / 6) * 8;
    else runwayScore = Math.max(0, (runwayMonths / 6) * 14);

    // 4. Break-even cushion
    let cushionScore = 0;
    if (breakEvenCushionPct >= 25) cushionScore = 25;
    else if (breakEvenCushionPct >= 10) cushionScore = 18 + ((breakEvenCushionPct - 10) / 15) * 7;
    else if (breakEvenCushionPct >= 0) cushionScore = 10 + (breakEvenCushionPct / 10) * 8;
    else cushionScore = Math.max(0, 10 + breakEvenCushionPct * 0.3);

    const healthScore = Math.round(
      Math.min(100, Math.max(0, profitScore + liquidityScore + runwayScore + cushionScore))
    );

    let healthStatus = 'healthy';
    let healthLabel = 'Healthy';
    if (healthScore < 50) {
      healthStatus = 'risk';
      healthLabel = 'Needs Attention';
    } else if (healthScore < 75) {
      healthStatus = 'caution';
      healthLabel = 'Watch Closely';
    }

    const insights = buildInsights({
      avgRevenue,
      breakEvenMonthly,
      breakEvenCushionPct,
      grossMarginPct,
      netMarginPct,
      currentRatio,
      runwayMonths,
      zeroRevBufferMonths,
      accountsReceivable,
      accountsPayable,
      cashOnHand,
      totalPayroll,
      totalRevenue
    });

    return {
      businessName: data.businessName || 'My Small Business',
      industry: data.industry || 'General Small Business',
      currency: data.currency || 'USD',
      asOfDate: data.asOfDate || (latest.month || ''),
      monthly,
      count,
      latest,
      prev,
      totals: {
        revenue: totalRevenue,
        cogs: totalCogs,
        grossProfit: totalGrossProfit,
        payroll: totalPayroll,
        rentAndUtilities: totalRent,
        marketing: totalMarketing,
        otherOpex: totalOtherOpex,
        opex: totalOpex,
        netProfit: totalNetProfit
      },
      averages: {
        revenue: avgRevenue,
        cogs: avgCogs,
        opex: avgOpex,
        netProfit: avgNetProfit
      },
      ratios: {
        grossMarginPct,
        netMarginPct,
        latestNetMarginPct,
        momRevenueGrowth,
        breakEvenMonthly,
        breakEvenCushionPct,
        currentRatio,
        quickRatio,
        workingCapital,
        runwayMonths,
        zeroRevBufferMonths,
        monthlyBurn
      },
      balanceSheet: {
        cashOnHand,
        accountsReceivable,
        inventoryAndOther,
        accountsPayable,
        shortTermDebt,
        currentAssets,
        currentLiabilities
      },
      health: {
        score: healthScore,
        status: healthStatus,
        label: healthLabel,
        pillars: {
          profitability: Math.round(profitScore),
          liquidity: Math.round(liquidityScore),
          runway: Math.round(runwayScore),
          cushion: Math.round(cushionScore)
        }
      },
      insights
    };
  }

  function buildInsights(ctx) {
    const items = [];

    if (ctx.avgRevenue >= ctx.breakEvenMonthly) {
      items.push({
        tone: 'good',
        title: 'Operating above break-even',
        detail: `Recent monthly sales average ${fmtCurrency(ctx.avgRevenue)}, clearing your ${fmtCurrency(ctx.breakEvenMonthly)} break-even point by ${ctx.breakEvenCushionPct.toFixed(1)}%.`
      });
    } else {
      items.push({
        tone: 'risk',
        title: 'Below monthly break-even',
        detail: `Recent monthly sales (${fmtCurrency(ctx.avgRevenue)}) are ${fmtCurrency(ctx.breakEvenMonthly - ctx.avgRevenue)} shy of your ${fmtCurrency(ctx.breakEvenMonthly)} break-even target.`
      });
    }

    if (ctx.runwayMonths === Infinity) {
      items.push({
        tone: 'good',
        title: 'Cash-flow positive',
        detail: `You are generating cash each month. Your ${fmtCurrency(ctx.cashOnHand)} cash reserve also covers ${ctx.zeroRevBufferMonths.toFixed(1)} months of expenses even if revenue dropped to zero.`
      });
    } else if (ctx.runwayMonths < 6) {
      items.push({
        tone: 'risk',
        title: `Short cash runway (${ctx.runwayMonths.toFixed(1)} months)`,
        detail: `At your recent burn rate, cash on hand will last ~${ctx.runwayMonths.toFixed(1)} months. Focus on collections or trimming variable spend.`
      });
    } else {
      items.push({
        tone: 'caution',
        title: `${ctx.runwayMonths.toFixed(1)} months of cash runway`,
        detail: `You have a moderate buffer at your current burn rate. Aim for positive monthly net cash flow or 9+ months of runway.`
      });
    }

    if (ctx.currentRatio >= 1.5) {
      items.push({
        tone: 'good',
        title: `Strong short-term liquidity (${ctx.currentRatio.toFixed(2)}x)`,
        detail: `Current assets comfortably cover short-term bills and debt due within 12 months.`
      });
    } else if (ctx.currentRatio >= 1.0) {
      items.push({
        tone: 'caution',
        title: `Tight liquidity (${ctx.currentRatio.toFixed(2)}x)`,
        detail: `Current assets barely cover near-term liabilities. Collecting ${fmtCurrency(ctx.accountsReceivable)} in receivables will strengthen your buffer.`
      });
    } else {
      items.push({
        tone: 'risk',
        title: `Liquidity crunch risk (${ctx.currentRatio.toFixed(2)}x)`,
        detail: `Near-term bills exceed current assets. Prioritize accelerating receivables and negotiating vendor terms.`
      });
    }

    if (ctx.totalRevenue > 0) {
      const payrollShare = (ctx.totalPayroll / ctx.totalRevenue) * 100;
      items.push({
        tone: payrollShare > 45 ? 'caution' : 'neutral',
        title: `Payroll is ${payrollShare.toFixed(1)}% of revenue`,
        detail: `Gross margin is ${ctx.grossMarginPct.toFixed(1)}% and net profit margin is ${ctx.netMarginPct.toFixed(1)}% across the period.`
      });
    }

    return items;
  }

  /**
   * Simulates What-If changes on top of the recent 3-month average run-rate.
   */
  function simulateWhatIf(analysis, sliders) {
    const revDeltaPct = num(sliders.revenuePct, 0);
    const cogsDeltaPct = num(sliders.cogsPct, 0);
    const opexDeltaPct = num(sliders.opexPct, 0);
    const newMonthlyCost = Math.max(0, num(sliders.newMonthlyCost, 0));

    const baseRev = analysis.averages.revenue;
    const baseCogs = analysis.averages.cogs;
    const baseOpex = analysis.averages.opex;
    const cash = analysis.balanceSheet.cashOnHand;

    const simRev = baseRev * (1 + revDeltaPct / 100);
    // COGS scales with revenue volume (unless price-only, this is a blended cost adjustment)
    const simCogs = baseCogs * (1 + cogsDeltaPct / 100);
    const simOpex = baseOpex * (1 + opexDeltaPct / 100) + newMonthlyCost;

    const simGrossProfit = simRev - simCogs;
    const simNetProfit = simGrossProfit - simOpex;
    const simNetMargin = simRev > 0 ? (simNetProfit / simRev) * 100 : 0;

    const simGmRatio = simRev > 0 ? simGrossProfit / simRev : 0;
    const simBreakEven = simGmRatio > 0.01 ? simOpex / simGmRatio : simOpex;

    const simRunway = simNetProfit < 0 ? cash / Math.abs(simNetProfit) : Infinity;

    return {
      revenue: simRev,
      cogs: simCogs,
      opex: simOpex,
      netProfit: simNetProfit,
      netMargin: simNetMargin,
      breakEvenMonthly: simBreakEven,
      runwayMonths: simRunway,
      profitDelta: simNetProfit - analysis.averages.netProfit
    };
  }

  function parseCsvToMonthly(csvText) {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      throw new Error('CSV must include a header row and at least one data row.');
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const idx = (names) => {
      for (const n of names) {
        const i = headers.indexOf(n.toLowerCase());
        if (i !== -1) return i;
      }
      return -1;
    };

    const iMonth = idx(['month', 'date', 'period']);
    const iRev = idx(['revenue', 'sales', 'income']);
    const iCogs = idx(['cogs', 'cost_of_goods', 'direct_costs']);
    const iPayroll = idx(['payroll', 'wages', 'salaries']);
    const iRent = idx(['rentandutilities', 'rent', 'rent_utilities', 'facilities']);
    const iMkt = idx(['marketing', 'ads', 'advertising']);
    const iOther = idx(['otheropex', 'other', 'other_expenses', 'opex']);

    if (iMonth === -1 || iRev === -1) {
      throw new Error('CSV must have at least "month" and "revenue" columns.');
    }

    const rows = [];
    for (let r = 1; r < lines.length; r++) {
      const cols = lines[r].split(',').map((c) => c.trim());
      if (!cols[iMonth]) continue;
      rows.push({
        month: cols[iMonth],
        revenue: num(cols[iRev], 0),
        cogs: iCogs !== -1 ? num(cols[iCogs], 0) : 0,
        payroll: iPayroll !== -1 ? num(cols[iPayroll], 0) : 0,
        rentAndUtilities: iRent !== -1 ? num(cols[iRent], 0) : 0,
        marketing: iMkt !== -1 ? num(cols[iMkt], 0) : 0,
        otherOpex: iOther !== -1 ? num(cols[iOther], 0) : 0
      });
    }

    if (rows.length === 0) {
      throw new Error('No valid monthly rows found in CSV.');
    }
    return rows;
  }

  function exportMonthlyCsv(monthly) {
    const header = 'month,revenue,cogs,payroll,rentAndUtilities,marketing,otherOpex';
    const rows = monthly.map((m) =>
      [m.month, m.revenue, m.cogs, m.payroll, m.rentAndUtilities, m.marketing, m.otherOpex].join(',')
    );
    return [header, ...rows].join('\n');
  }

  function fmtCurrency(amount, currency = 'USD', compact = false) {
    const val = num(amount, 0);
    if (compact && Math.abs(val) >= 1000) {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        notation: 'compact',
        maximumFractionDigits: 1
      }).format(val);
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0
    }).format(val);
  }

  global.SmallBizFinance = {
    analyzeFinancials,
    simulateWhatIf,
    parseCsvToMonthly,
    exportMonthlyCsv,
    fmtCurrency
  };
})(window);
