(() => {
  'use strict';

  const STORAGE_KEY = 'marketplace_unit_econ_state_v1';
  const MAX_SCENARIOS = 3;
  const DEFAULT_SCENARIO_NAMES = ['Base', 'Scenario 2', 'Scenario 3'];

  // Exact Defaults from plan.md Section 2
  const DEFAULT_INPUTS = {
    sellingPrice: '50.00',
    cogs: '14.00',
    commissionRate: '15',
    forwardLogistics: '3.50',
    returnLogistics: '2.50',
    buyoutRate: '75',
    adSpend: '5.00',
    taxRate: '6',
    fixedCosts: '600.00',
    plannedSales: '120',
  };

  // DOM References: Inputs
  const inputIds = Object.keys(DEFAULT_INPUTS);

  const inputs = {};
  inputIds.forEach((id) => {
    inputs[id] = document.getElementById(id);
  });

  // DOM References: Header Actions, KPIs, Table, Charts & Scenarios
  const dom = {
    resetDefaultsBtn: document.getElementById('resetDefaultsBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),

    buyoutRatioHint: document.getElementById('buyoutRatioHint'),

    cardNetProfitUnit: document.getElementById('cardNetProfitUnit'),
    kpiNetProfitUnit: document.getElementById('kpiNetProfitUnit'),

    cardNetMargin: document.getElementById('cardNetMargin'),
    kpiNetMargin: document.getElementById('kpiNetMargin'),

    cardRoi: document.getElementById('cardRoi'),
    kpiRoi: document.getElementById('kpiRoi'),

    cardMonthlyProfit: document.getElementById('cardMonthlyProfit'),
    kpiMonthlyProfit: document.getElementById('kpiMonthlyProfit'),

    kpiMonthlyRevenue: document.getElementById('kpiMonthlyRevenue'),
    kpiMonthlyRevenueSub: document.getElementById('kpiMonthlyRevenueSub'),

    cardBreakEven: document.getElementById('cardBreakEven'),
    kpiBreakEven: document.getElementById('kpiBreakEven'),
    kpiBreakEvenSub: document.getElementById('kpiBreakEvenSub'),

    // Breakdown Table
    tblSellingPrice: document.getElementById('tblSellingPrice'),
    tblSellingPricePct: document.getElementById('tblSellingPricePct'),
    tblCogs: document.getElementById('tblCogs'),
    tblCogsPct: document.getElementById('tblCogsPct'),
    tblCommissionLabel: document.getElementById('tblCommissionLabel'),
    tblCommission: document.getElementById('tblCommission'),
    tblCommissionPct: document.getElementById('tblCommissionPct'),
    tblLogisticsSub: document.getElementById('tblLogisticsSub'),
    tblLogistics: document.getElementById('tblLogistics'),
    tblLogisticsPct: document.getElementById('tblLogisticsPct'),
    tblAdSpend: document.getElementById('tblAdSpend'),
    tblAdSpendPct: document.getElementById('tblAdSpendPct'),
    tblTaxLabel: document.getElementById('tblTaxLabel'),
    tblTax: document.getElementById('tblTax'),
    tblTaxPct: document.getElementById('tblTaxPct'),
    tblTotalVariable: document.getElementById('tblTotalVariable'),
    tblTotalVariablePct: document.getElementById('tblTotalVariablePct'),
    rowNetProfit: document.getElementById('rowNetProfit'),
    tblNetProfit: document.getElementById('tblNetProfit'),
    tblNetProfitPct: document.getElementById('tblNetProfitPct'),

    // Monthly Reconciliation Strip
    sumContribution: document.getElementById('sumContribution'),
    sumFixedCosts: document.getElementById('sumFixedCosts'),
    sumMonthlyNet: document.getElementById('sumMonthlyNet'),

    // Stage 2: Chart Headers & Canvases
    breakdownChartSub: document.getElementById('breakdownChartSub'),
    breakdownChartPill: document.getElementById('breakdownChartPill'),
    unitBreakdownCanvas: document.getElementById('unitBreakdownChart'),

    profitCurveSub: document.getElementById('profitCurveSub'),
    profitCurvePill: document.getElementById('profitCurvePill'),
    profitCurveCanvas: document.getElementById('profitCurveChart'),

    // Stage 3: Scenario Comparison
    saveScenarioBtn: document.getElementById('saveScenarioBtn'),
    scenarioCountBadge: document.getElementById('scenarioCountBadge'),
    scenarioAlert: document.getElementById('scenarioAlert'),
    scenariosEmptyState: document.getElementById('scenariosEmptyState'),
    scenarioTableWrap: document.getElementById('scenarioTableWrap'),
    scenarioTableHead: document.getElementById('scenarioTableHead'),
    scenarioTableBody: document.getElementById('scenarioTableBody'),
  };

  // Runtime State
  let breakdownChart = null;
  let profitCurveChart = null;
  let latestCalcContext = { p: null, r: null };
  let scenarios = [];
  let nextScenarioId = 1;

  // Formatting Helpers
  function normalizeZero(value, epsilon = 1e-9) {
    return Math.abs(value) < epsilon ? 0 : value;
  }

  function formatCurrency(value) {
    const clean = normalizeZero(value, 0.005);
    const isNegative = clean < 0;
    const formatted = Math.abs(clean).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return isNegative ? `-$${formatted}` : `$${formatted}`;
  }

  function formatCompactCurrency(value) {
    const clean = normalizeZero(value, 0.005);
    const isNegative = clean < 0;
    const abs = Math.abs(clean);
    let formatted;

    if (abs >= 1_000_000) {
      formatted = `${(abs / 1_000_000).toFixed(1)}M`;
    } else if (abs >= 10_000) {
      formatted = `${(abs / 1_000).toFixed(1)}k`;
    } else {
      formatted = abs.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: abs < 100 && abs % 1 !== 0 ? 1 : 0,
      });
    }
    return isNegative ? `-$${formatted}` : `$${formatted}`;
  }

  function formatCostCurrency(value) {
    const clean = normalizeZero(value, 0.005);
    if (clean === 0) return '$0.00';
    return `-${formatCurrency(Math.abs(clean))}`;
  }

  function formatPercent(value) {
    const clean = normalizeZero(value, 0.05);
    return `${clean.toLocaleString('en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}%`;
  }

  function formatNumber(value, decimals = 0) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function formatPlainNumber(value, decimals = 2) {
    const clean = normalizeZero(value, 1e-9);
    return clean.toFixed(decimals);
  }

  function setStatusClass(element, value) {
    element.classList.remove('is-positive', 'is-negative');
    const clean = normalizeZero(value, 0.005);
    if (clean > 0) {
      element.classList.add('is-positive');
    } else if (clean < 0) {
      element.classList.add('is-negative');
    }
  }

  function setFieldFeedback(fieldKey, type, message) {
    const fieldEl = document.querySelector(`.field[data-field="${fieldKey}"]`);
    if (!fieldEl) return;
    const errorEl = fieldEl.querySelector('.field-error');

    fieldEl.classList.remove('has-error', 'has-warning');
    if (type && message) {
      fieldEl.classList.add(type === 'error' ? 'has-error' : 'has-warning');
      errorEl.textContent = message;
    } else {
      errorEl.textContent = '';
    }
  }

  function flashButtonLabel(button, tempText, durationMs = 1400) {
    if (!button) return;
    const originalText = button.dataset.originalLabel || button.textContent;
    button.dataset.originalLabel = originalText;

    if (button._flashTimer) {
      clearTimeout(button._flashTimer);
    }

    button.textContent = tempText;
    button._flashTimer = setTimeout(() => {
      button.textContent = originalText;
      button._flashTimer = null;
    }, durationMs);
  }

  // Sanitize an arbitrary inputs object (used when restoring saved scenarios)
  function sanitizeParamsObject(rawObj) {
    const clean = {};

    inputIds.forEach((id) => {
      const fallback = parseFloat(DEFAULT_INPUTS[id]);
      const parsed = rawObj && rawObj[id] !== undefined ? Number(rawObj[id]) : fallback;

      if (!Number.isFinite(parsed)) {
        clean[id] = id === 'buyoutRate' ? 1 : 0;
        return;
      }

      if (id === 'buyoutRate') {
        clean[id] = Math.min(100, Math.max(1, parsed));
      } else if (id === 'commissionRate' || id === 'taxRate') {
        clean[id] = Math.min(100, Math.max(0, parsed));
      } else if (id === 'plannedSales') {
        clean[id] = Math.max(0, Math.floor(parsed));
      } else {
        clean[id] = Math.max(0, parsed);
      }
    });

    return clean;
  }

  // Read & Validate Inputs (prevents NaN, negative values, division by zero)
  function readSanitizedInputs() {
    const values = {};

    inputIds.forEach((id) => {
      const rawStr = inputs[id].value.trim();
      const parsed = parseFloat(rawStr);

      if (id === 'buyoutRate') {
        if (rawStr === '' || Number.isNaN(parsed)) {
          values[id] = 1;
          setFieldFeedback(id, 'warning', 'Empty buyout rate treated as 1% to avoid division by zero.');
        } else if (parsed < 1) {
          values[id] = 1;
          setFieldFeedback(id, 'warning', 'Clamped to minimum 1% for calculation.');
        } else if (parsed > 100) {
          values[id] = 100;
          setFieldFeedback(id, 'warning', 'Clamped to maximum 100% for calculation.');
        } else {
          values[id] = parsed;
          setFieldFeedback(id, null, '');
        }
        return;
      }

      if (rawStr === '' || Number.isNaN(parsed)) {
        values[id] = 0;
        setFieldFeedback(id, null, '');
      } else if (parsed < 0) {
        values[id] = 0;
        setFieldFeedback(id, 'error', 'Negative values are not allowed (treated as 0).');
      } else if ((id === 'commissionRate' || id === 'taxRate') && parsed > 100) {
        values[id] = 100;
        setFieldFeedback(id, 'warning', 'Clamped to 100% maximum.');
      } else {
        values[id] = id === 'plannedSales' ? Math.floor(parsed) : parsed;
        setFieldFeedback(id, null, '');
      }
    });

    return values;
  }

  // Pure Financial Engine (Exact Formulas from Section 2)
  function calculateUnitEconomics(p) {
    const commissionCost = p.sellingPrice * (p.commissionRate / 100);
    const taxCost = p.sellingPrice * (p.taxRate / 100);

    const shippedUnitsPerSale = 100 / p.buyoutRate;
    const returnedUnitsPerSale = shippedUnitsPerSale - 1;
    const effectiveLogistics =
      shippedUnitsPerSale * p.forwardLogistics +
      returnedUnitsPerSale * p.returnLogistics;

    const totalVariableCost =
      p.cogs + commissionCost + effectiveLogistics + p.adSpend + taxCost;

    const netProfitPerUnit = p.sellingPrice - totalVariableCost;
    const netMargin = p.sellingPrice > 0 ? (netProfitPerUnit / p.sellingPrice) * 100 : 0;
    const roi = p.cogs > 0 ? (netProfitPerUnit / p.cogs) * 100 : 0;

    const monthlyRevenue = p.sellingPrice * p.plannedSales;
    const monthlyContribution = netProfitPerUnit * p.plannedSales;
    const monthlyNetProfit = monthlyContribution - p.fixedCosts;

    const breakEvenVolume =
      netProfitPerUnit > 0 ? Math.ceil(p.fixedCosts / netProfitPerUnit) : null;

    return {
      commissionCost,
      taxCost,
      shippedUnitsPerSale,
      returnedUnitsPerSale,
      effectiveLogistics,
      totalVariableCost,
      netProfitPerUnit,
      netMargin,
      roi,
      monthlyRevenue,
      monthlyContribution,
      monthlyNetProfit,
      breakEvenVolume,
    };
  }

  function shareOfPrice(amount, sellingPrice) {
    return sellingPrice > 0 ? (amount / sellingPrice) * 100 : 0;
  }

  // Stage 4: Persistence (localStorage)
  function saveStateToStorage() {
    try {
      const rawInputs = {};
      inputIds.forEach((id) => {
        rawInputs[id] = inputs[id].value;
      });

      const payload = {
        inputs: rawInputs,
        scenarios: scenarios.map((s) => ({
          id: s.id,
          name: s.name,
          inputs: s.inputs,
        })),
      };

      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors (e.g., private browsing or quota limits)
    }
  }

  function loadStateFromStorage() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;

      // Restore input values
      if (parsed.inputs && typeof parsed.inputs === 'object') {
        inputIds.forEach((id) => {
          const val = parsed.inputs[id];
          if (typeof val === 'string' || typeof val === 'number') {
            inputs[id].value = String(val);
          }
        });
      }

      // Restore saved scenarios (recalculate metrics for guaranteed consistency)
      if (Array.isArray(parsed.scenarios)) {
        const restored = [];
        parsed.scenarios.slice(0, MAX_SCENARIOS).forEach((item, index) => {
          if (!item || typeof item !== 'object' || !item.inputs) return;
          const cleanInputs = sanitizeParamsObject(item.inputs);
          const metrics = calculateUnitEconomics(cleanInputs);
          const rawName = typeof item.name === 'string' ? item.name.trim() : '';
          const safeName = (rawName || DEFAULT_SCENARIO_NAMES[index] || `Scenario ${index + 1}`).slice(0, 40);

          restored.push({
            id: index + 1,
            name: safeName,
            inputs: cleanInputs,
            metrics,
          });
        });

        scenarios = restored;
        nextScenarioId = scenarios.length + 1;
      }
    } catch {
      // Ignore corrupted localStorage payloads and fall back to defaults
    }
  }

  // Stage 4: Reset Defaults
  function resetToDefaults() {
    inputIds.forEach((id) => {
      inputs[id].value = DEFAULT_INPUTS[id];
      setFieldFeedback(id, null, '');
    });

    render(false);
    saveStateToStorage();
    flashButtonLabel(dom.resetDefaultsBtn, 'Defaults Restored');
  }

  // Stage 4: CSV Export
  function escapeCsvCell(value) {
    const str = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportReportCsv() {
    const p = readSanitizedInputs();
    const r = calculateUnitEconomics(p);
    const now = new Date();
    const dateStamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');

    const rows = [];

    // Header Metadata
    rows.push(['Marketplace Unit Economics Report']);
    rows.push(['Generated On', now.toISOString().replace('T', ' ').slice(0, 19) + ' UTC']);
    rows.push([]);

    // Section 1: Current Input Parameters
    rows.push(['CURRENT INPUT PARAMETERS', 'Value', 'Unit']);
    rows.push(['Selling Price', formatPlainNumber(p.sellingPrice, 2), 'USD']);
    rows.push(['COGS / Unit Cost', formatPlainNumber(p.cogs, 2), 'USD']);
    rows.push(['Marketplace Commission', formatPlainNumber(p.commissionRate, 2), '%']);
    rows.push(['Forward Logistics', formatPlainNumber(p.forwardLogistics, 2), 'USD']);
    rows.push(['Return Logistics', formatPlainNumber(p.returnLogistics, 2), 'USD']);
    rows.push(['Buyout Rate', formatPlainNumber(p.buyoutRate, 2), '%']);
    rows.push(['Ad Spend / Marketing per Sale', formatPlainNumber(p.adSpend, 2), 'USD']);
    rows.push(['Tax Rate', formatPlainNumber(p.taxRate, 2), '%']);
    rows.push(['Fixed Monthly Costs', formatPlainNumber(p.fixedCosts, 2), 'USD']);
    rows.push(['Planned Monthly Sales', String(p.plannedSales), 'units']);
    rows.push([]);

    // Section 2: Current Unit Breakdown & KPIs
    rows.push(['CURRENT UNIT ECONOMICS & MONTHLY KPIS', 'Amount / Value', '% of Price / Notes']);
    rows.push(['Selling Price', formatCurrency(p.sellingPrice), p.sellingPrice > 0 ? '100.0%' : '0.0%']);
    rows.push(['COGS / Unit Cost', formatCurrency(p.cogs), formatPercent(shareOfPrice(p.cogs, p.sellingPrice))]);
    rows.push([
      `Marketplace Commission (${formatPlainNumber(p.commissionRate, 1)}%)`,
      formatCurrency(r.commissionCost),
      formatPercent(shareOfPrice(r.commissionCost, p.sellingPrice)),
    ]);
    rows.push([
      'Effective Logistics',
      formatCurrency(r.effectiveLogistics),
      `${formatPercent(shareOfPrice(r.effectiveLogistics, p.sellingPrice))} (${formatNumber(r.shippedUnitsPerSale, 2)} shipped/sale)`,
    ]);
    rows.push(['Ad Spend / Marketing', formatCurrency(p.adSpend), formatPercent(shareOfPrice(p.adSpend, p.sellingPrice))]);
    rows.push([
      `Tax (${formatPlainNumber(p.taxRate, 1)}%)`,
      formatCurrency(r.taxCost),
      formatPercent(shareOfPrice(r.taxCost, p.sellingPrice)),
    ]);
    rows.push([
      'Total Variable Cost per Unit',
      formatCurrency(r.totalVariableCost),
      formatPercent(shareOfPrice(r.totalVariableCost, p.sellingPrice)),
    ]);
    rows.push(['Net Profit per Unit', formatCurrency(r.netProfitPerUnit), formatPercent(r.netMargin)]);
    rows.push(['Net Margin (%)', formatPercent(r.netMargin), 'Share of selling price']);
    rows.push(['ROI (on COGS %)', formatPercent(r.roi), 'Return on product cost']);
    rows.push(['Monthly Revenue', formatCurrency(r.monthlyRevenue), `${p.plannedSales} planned units`]);
    rows.push(['Monthly Contribution', formatCurrency(r.monthlyContribution), 'Before fixed costs']);
    rows.push(['Fixed Monthly Costs', formatCurrency(p.fixedCosts), 'Monthly overhead']);
    rows.push(['Monthly Net Profit', formatCurrency(r.monthlyNetProfit), 'After fixed costs']);
    rows.push([
      'Break-Even Volume',
      r.breakEvenVolume === null ? 'Unprofitable unit' : `${r.breakEvenVolume} units`,
      r.breakEvenVolume === null ? 'Unit profit <= $0' : 'Units to cover fixed costs',
    ]);

    // Section 3: Saved Scenarios Comparison (if any)
    if (scenarios.length > 0) {
      rows.push([]);
      rows.push(['SAVED SCENARIOS COMPARISON', ...scenarios.map((s) => s.name)]);
      rows.push(['Selling Price', ...scenarios.map((s) => formatCurrency(s.inputs.sellingPrice))]);
      rows.push(['COGS / Unit Cost', ...scenarios.map((s) => formatCurrency(s.inputs.cogs))]);
      rows.push(['Marketplace Commission (%)', ...scenarios.map((s) => formatPercent(s.inputs.commissionRate))]);
      rows.push(['Buyout Rate (%)', ...scenarios.map((s) => formatPercent(s.inputs.buyoutRate))]);
      rows.push(['Effective Logistics', ...scenarios.map((s) => formatCurrency(s.metrics.effectiveLogistics))]);
      rows.push(['Ad Spend per Sale', ...scenarios.map((s) => formatCurrency(s.inputs.adSpend))]);
      rows.push(['Fixed Monthly Costs', ...scenarios.map((s) => formatCurrency(s.inputs.fixedCosts))]);
      rows.push(['Planned Monthly Sales', ...scenarios.map((s) => `${s.inputs.plannedSales} units`)]);
      rows.push(['Net Profit / Unit', ...scenarios.map((s) => formatCurrency(s.metrics.netProfitPerUnit))]);
      rows.push(['Net Margin (%)', ...scenarios.map((s) => formatPercent(s.metrics.netMargin))]);
      rows.push(['ROI (%)', ...scenarios.map((s) => formatPercent(s.metrics.roi))]);
      rows.push(['Monthly Revenue', ...scenarios.map((s) => formatCurrency(s.metrics.monthlyRevenue))]);
      rows.push(['Monthly Net Profit', ...scenarios.map((s) => formatCurrency(s.metrics.monthlyNetProfit))]);
      rows.push([
        'Break-Even Units',
        ...scenarios.map((s) =>
          s.metrics.breakEvenVolume === null
            ? 'Unprofitable unit'
            : `${s.metrics.breakEvenVolume} units`
        ),
      ]);
    }

    const csvString = '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `unit-economics-report-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    flashButtonLabel(dom.exportCsvBtn, 'CSV Exported!');
  }

  // Build Profit Curve Data (0 to 2x Planned Sales)
  function buildProfitCurveData(p, r) {
    const hasPlannedVolume = p.plannedSales > 0;
    let maxVolume;

    if (hasPlannedVolume) {
      maxVolume = p.plannedSales * 2;
    } else if (r.breakEvenVolume !== null && r.breakEvenVolume > 0) {
      maxVolume = Math.max(20, r.breakEvenVolume * 2);
    } else {
      maxVolume = 100;
    }

    const exactBreakEven =
      r.netProfitPerUnit > 0 ? p.fixedCosts / r.netProfitPerUnit : null;

    const steps = 24;
    const rawX = [];
    for (let i = 0; i <= steps; i += 1) {
      rawX.push((maxVolume * i) / steps);
    }

    if (exactBreakEven !== null && exactBreakEven >= 0 && exactBreakEven <= maxVolume) {
      rawX.push(exactBreakEven);
    }
    if (p.plannedSales >= 0 && p.plannedSales <= maxVolume) {
      rawX.push(p.plannedSales);
    }

    rawX.sort((a, b) => a - b);

    const uniqueX = [];
    rawX.forEach((x) => {
      const last = uniqueX[uniqueX.length - 1];
      if (last === undefined || Math.abs(x - last) > 1e-6) {
        uniqueX.push(x);
      }
    });

    const curvePoints = uniqueX.map((units) => {
      const profit = r.netProfitPerUnit * units - p.fixedCosts;
      return { x: units, y: normalizeZero(profit, 1e-6) };
    });

    const breakEvenPoint =
      exactBreakEven !== null && exactBreakEven >= 0 && exactBreakEven <= maxVolume
        ? [{ x: exactBreakEven, y: 0 }]
        : [];

    const plannedPoint =
      p.plannedSales >= 0 && p.plannedSales <= maxVolume
        ? [{ x: p.plannedSales, y: normalizeZero(r.monthlyNetProfit, 1e-6) }]
        : [];

    return {
      maxVolume,
      hasPlannedVolume,
      exactBreakEven,
      curvePoints,
      breakEvenPoint,
      plannedPoint,
    };
  }

  // Initialize Chart.js Instances (Stage 2)
  function initCharts() {
    if (typeof Chart === 'undefined') return;

    Chart.defaults.font.family =
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif';
    Chart.defaults.color = '#64748b';

    // 1. Unit Price Breakdown (Horizontal Bar)
    if (dom.unitBreakdownCanvas) {
      breakdownChart = new Chart(dom.unitBreakdownCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: [
            'COGS',
            'Commission',
            'Eff. Logistics',
            'Ad Spend',
            'Tax',
            'Net Profit',
          ],
          datasets: [
            {
              label: 'Amount per Unit',
              data: [0, 0, 0, 0, 0, 0],
              backgroundColor: [
                '#64748b',
                '#3b82f6',
                '#f59e0b',
                '#8b5cf6',
                '#06b6d4',
                '#10b981',
              ],
              borderRadius: 6,
              barThickness: 24,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 220 },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              displayColors: true,
              callbacks: {
                label: (ctx) => {
                  const val = ctx.parsed.x;
                  const sellingPrice = latestCalcContext.p ? latestCalcContext.p.sellingPrice : 0;
                  const pct = shareOfPrice(val, sellingPrice);
                  return ` ${formatCurrency(val)} (${formatPercent(pct)} of price)`;
                },
              },
            },
          },
          scales: {
            x: {
              grid: {
                color: (ctx) => (ctx.tick && ctx.tick.value === 0 ? '#94a3b8' : '#f1f5f9'),
                lineWidth: (ctx) => (ctx.tick && ctx.tick.value === 0 ? 1.5 : 1),
              },
              border: { display: false },
              ticks: {
                callback: (value) => formatCompactCurrency(value),
              },
            },
            y: {
              grid: { display: false },
              border: { display: false },
              ticks: {
                color: '#0f172a',
                font: { weight: 600, size: 12 },
              },
            },
          },
        },
      });
    }

    // 2. Break-Even & Profit Curve (Line Chart)
    if (dom.profitCurveCanvas) {
      profitCurveChart = new Chart(dom.profitCurveCanvas.getContext('2d'), {
        type: 'line',
        data: {
          datasets: [
            {
              label: 'Monthly Net Profit',
              data: [],
              borderWidth: 2.5,
              pointRadius: 0,
              pointHoverRadius: 5,
              pointHoverBackgroundColor: '#0f172a',
              pointHoverBorderColor: '#ffffff',
              pointHoverBorderWidth: 2,
              tension: 0,
              order: 2,
              fill: {
                target: 'origin',
                above: 'rgba(16, 185, 129, 0.14)',
                below: 'rgba(239, 68, 68, 0.14)',
              },
              segment: {
                borderColor: (ctx) => {
                  const y0 = ctx.p0.parsed.y;
                  const y1 = ctx.p1.parsed.y;
                  if (y0 < -1e-6 || y1 < -1e-6) return '#ef4444';
                  if (y0 > 1e-6 || y1 > 1e-6) return '#10b981';
                  return '#64748b';
                },
              },
            },
            {
              label: 'Break-Even',
              data: [],
              showLine: false,
              pointRadius: 6,
              pointHoverRadius: 8,
              pointBackgroundColor: '#f59e0b',
              pointBorderColor: '#ffffff',
              pointBorderWidth: 2,
              order: 1,
            },
            {
              label: 'Planned Sales',
              data: [],
              showLine: false,
              pointRadius: 6,
              pointHoverRadius: 8,
              pointBackgroundColor: '#2563eb',
              pointBorderColor: '#ffffff',
              pointBorderWidth: 2,
              order: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 220 },
          interaction: {
            mode: 'nearest',
            intersect: false,
          },
          plugins: {
            legend: {
              display: true,
              position: 'bottom',
              labels: {
                usePointStyle: true,
                boxWidth: 8,
                boxHeight: 8,
                padding: 16,
                font: { size: 12, weight: 500 },
              },
            },
            tooltip: {
              backgroundColor: '#0f172a',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                title: (items) => {
                  if (!items.length) return '';
                  const units = items[0].parsed.x;
                  const decimals = Math.abs(units - Math.round(units)) > 0.05 ? 1 : 0;
                  return `Volume: ${formatNumber(units, decimals)} units/mo`;
                },
                label: (ctx) => {
                  const { r } = latestCalcContext;
                  if (ctx.datasetIndex === 1 && r && r.breakEvenVolume !== null) {
                    return ` Break-Even: ${formatNumber(r.breakEvenVolume)} units ($0.00)`;
                  }
                  if (ctx.datasetIndex === 2) {
                    return ` Planned Sales: ${formatCurrency(ctx.parsed.y)}`;
                  }
                  return ` Monthly Net Profit: ${formatCurrency(ctx.parsed.y)}`;
                },
              },
            },
          },
          scales: {
            x: {
              type: 'linear',
              min: 0,
              grid: { color: '#f1f5f9' },
              border: { display: false },
              title: {
                display: true,
                text: 'Monthly Sales Volume (units)',
                font: { size: 11, weight: 600 },
                color: '#64748b',
              },
              ticks: {
                precision: 0,
                callback: (value) => formatNumber(value),
              },
            },
            y: {
              grid: {
                color: (ctx) => (ctx.tick && ctx.tick.value === 0 ? '#64748b' : '#f1f5f9'),
                lineWidth: (ctx) => (ctx.tick && ctx.tick.value === 0 ? 1.5 : 1),
              },
              border: { display: false },
              ticks: {
                callback: (value) => formatCompactCurrency(value),
              },
            },
          },
        },
      });
    }
  }

  // Update Charts on Every Calculation
  function updateCharts(p, r, animate = false) {
    const mode = animate ? undefined : 'none';

    dom.breakdownChartSub.textContent = `Selling Price: ${formatCurrency(p.sellingPrice)} • Total Variable Cost: ${formatCurrency(r.totalVariableCost)}`;
    dom.breakdownChartPill.textContent =
      r.netProfitPerUnit >= 0
        ? `Net Margin ${formatPercent(r.netMargin)}`
        : `Unit Loss ${formatCurrency(r.netProfitPerUnit)}`;
    setStatusClass(dom.breakdownChartPill, r.netProfitPerUnit);

    if (breakdownChart) {
      const ds = breakdownChart.data.datasets[0];
      ds.data = [
        p.cogs,
        r.commissionCost,
        r.effectiveLogistics,
        p.adSpend,
        r.taxCost,
        normalizeZero(r.netProfitPerUnit, 1e-6),
      ];
      ds.backgroundColor[5] = r.netProfitPerUnit < -0.005 ? '#ef4444' : '#10b981';
      breakdownChart.update(mode);
    }

    const curve = buildProfitCurveData(p, r);

    dom.profitCurvePill.classList.remove('is-positive', 'is-negative');
    if (r.breakEvenVolume === null) {
      dom.profitCurvePill.textContent = 'Unprofitable unit';
      dom.profitCurvePill.classList.add('is-negative');
      dom.profitCurveSub.textContent =
        `Unit profit is ${formatCurrency(r.netProfitPerUnit)} — break-even cannot be reached.`;
    } else {
      dom.profitCurvePill.textContent = `Break-even: ${formatNumber(r.breakEvenVolume)} units`;
      if (p.plannedSales >= r.breakEvenVolume) {
        dom.profitCurvePill.classList.add('is-positive');
      }

      if (!curve.hasPlannedVolume) {
        dom.profitCurveSub.textContent =
          `Previewing 0 to ${formatNumber(curve.maxVolume)} units (planned volume is 0).`;
      } else if (curve.exactBreakEven > curve.maxVolume) {
        dom.profitCurveSub.textContent =
          `0 to ${formatNumber(curve.maxVolume)} units (break-even at ${formatNumber(r.breakEvenVolume)} exceeds 2× planned volume).`;
      } else {
        dom.profitCurveSub.textContent =
          `Monthly Net Profit from 0 to ${formatNumber(curve.maxVolume)} units (2× planned).`;
      }
    }

    if (profitCurveChart) {
      profitCurveChart.data.datasets[0].data = curve.curvePoints;
      profitCurveChart.data.datasets[1].data = curve.breakEvenPoint;
      profitCurveChart.data.datasets[2].data = curve.plannedPoint;
      profitCurveChart.options.scales.x.max = curve.maxVolume;
      profitCurveChart.update(mode);
    }
  }

  // Stage 3: Scenario Comparison Logic
  function showScenarioAlert(message) {
    if (!message) {
      dom.scenarioAlert.hidden = true;
      dom.scenarioAlert.textContent = '';
      return;
    }
    dom.scenarioAlert.textContent = message;
    dom.scenarioAlert.hidden = false;
  }

  function getDefaultScenarioName() {
    const usedNames = new Set(scenarios.map((s) => s.name.trim().toLowerCase()));
    for (const candidate of DEFAULT_SCENARIO_NAMES) {
      if (!usedNames.has(candidate.toLowerCase())) {
        return candidate;
      }
    }
    return `Scenario ${scenarios.length + 1}`;
  }

  function saveCurrentScenario() {
    if (scenarios.length >= MAX_SCENARIOS) {
      showScenarioAlert(
        `Maximum of ${MAX_SCENARIOS} scenarios reached. Delete one of the saved scenarios below before adding another.`
      );
      return;
    }

    const p = readSanitizedInputs();
    const r = calculateUnitEconomics(p);

    scenarios.push({
      id: nextScenarioId,
      name: getDefaultScenarioName(),
      inputs: { ...p },
      metrics: { ...r },
    });
    nextScenarioId += 1;

    showScenarioAlert('');
    renderScenarios();
    saveStateToStorage();
  }

  function deleteScenario(id) {
    scenarios = scenarios.filter((scenario) => scenario.id !== id);
    showScenarioAlert('');
    renderScenarios();
    saveStateToStorage();
  }

  function renderScenarios() {
    dom.scenarioCountBadge.textContent = `${scenarios.length} / ${MAX_SCENARIOS} saved`;

    if (scenarios.length === 0) {
      dom.scenariosEmptyState.hidden = false;
      dom.scenarioTableWrap.hidden = true;
      dom.scenarioTableHead.innerHTML = '';
      dom.scenarioTableBody.innerHTML = '';
      return;
    }

    dom.scenariosEmptyState.hidden = true;
    dom.scenarioTableWrap.hidden = false;

    // Build Table Head
    dom.scenarioTableHead.innerHTML = '';
    const headRow = document.createElement('tr');

    const metricTh = document.createElement('th');
    metricTh.scope = 'col';
    metricTh.className = 'metric-col-head';
    metricTh.textContent = 'Metric';
    headRow.appendChild(metricTh);

    scenarios.forEach((scenario, index) => {
      const th = document.createElement('th');
      th.scope = 'col';

      const headerWrap = document.createElement('div');
      headerWrap.className = 'scenario-col-header';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'scenario-name-input';
      nameInput.value = scenario.name;
      nameInput.maxLength = 40;
      nameInput.setAttribute('aria-label', `Scenario ${index + 1} name`);
      nameInput.placeholder = DEFAULT_SCENARIO_NAMES[index] || `Scenario ${index + 1}`;

      nameInput.addEventListener('input', (event) => {
        scenario.name = event.target.value;
        saveStateToStorage();
      });

      nameInput.addEventListener('blur', (event) => {
        const trimmed = event.target.value.trim();
        if (!trimmed) {
          const fallback = DEFAULT_SCENARIO_NAMES[index] || `Scenario ${index + 1}`;
          scenario.name = fallback;
          event.target.value = fallback;
        } else {
          scenario.name = trimmed;
          event.target.value = trimmed;
        }
        saveStateToStorage();
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-delete-scenario';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute('aria-label', `Delete ${scenario.name}`);
      deleteBtn.addEventListener('click', () => deleteScenario(scenario.id));

      headerWrap.appendChild(nameInput);
      headerWrap.appendChild(deleteBtn);
      th.appendChild(headerWrap);
      headRow.appendChild(th);
    });

    dom.scenarioTableHead.appendChild(headRow);

    // Build Table Body
    dom.scenarioTableBody.innerHTML = '';
    const totalCols = scenarios.length + 1;

    function appendSectionRow(title) {
      const tr = document.createElement('tr');
      tr.className = 'comparison-section-row';
      const td = document.createElement('td');
      td.colSpan = totalCols;
      td.textContent = title;
      tr.appendChild(td);
      dom.scenarioTableBody.appendChild(tr);
    }

    function appendMetricRow(label, valueGetter, options = {}) {
      const tr = document.createElement('tr');
      if (options.highlight) {
        tr.className = 'comparison-row-highlight';
      }

      const labelTd = document.createElement('td');
      labelTd.className = 'comparison-metric-label';
      labelTd.textContent = label;
      tr.appendChild(labelTd);

      scenarios.forEach((scenario) => {
        const td = document.createElement('td');
        td.className = 'comparison-val';
        const result = valueGetter(scenario);

        if (typeof result === 'object' && result !== null) {
          td.textContent = result.text;
          if (result.status === 'positive') td.classList.add('is-positive');
          if (result.status === 'negative') td.classList.add('is-negative');
        } else {
          td.textContent = result;
        }
        tr.appendChild(td);
      });

      dom.scenarioTableBody.appendChild(tr);
    }

    function numericStatus(val) {
      const clean = normalizeZero(val, 0.005);
      if (clean > 0) return 'positive';
      if (clean < 0) return 'negative';
      return null;
    }

    // Section 1: Key Inputs
    appendSectionRow('Key Inputs');

    appendMetricRow('Selling Price', (s) => formatCurrency(s.inputs.sellingPrice));
    appendMetricRow('COGS / Unit Cost', (s) => formatCurrency(s.inputs.cogs));
    appendMetricRow('Buyout Rate', (s) => {
      const decimals = s.inputs.buyoutRate % 1 ? 1 : 0;
      return `${formatNumber(s.inputs.buyoutRate, decimals)}%`;
    });
    appendMetricRow('Planned Monthly Sales', (s) => `${formatNumber(s.inputs.plannedSales)} units`);

    // Section 2: Resulting KPIs
    appendSectionRow('Resulting KPIs');

    appendMetricRow('Net Profit / Unit', (s) => ({
      text: formatCurrency(s.metrics.netProfitPerUnit),
      status: numericStatus(s.metrics.netProfitPerUnit),
    }));

    appendMetricRow('Net Margin (%)', (s) => ({
      text: formatPercent(s.metrics.netMargin),
      status: numericStatus(s.metrics.netMargin),
    }));

    appendMetricRow('ROI (%)', (s) => ({
      text: formatPercent(s.metrics.roi),
      status: numericStatus(s.metrics.roi),
    }));

    appendMetricRow(
      'Monthly Net Profit',
      (s) => ({
        text: formatCurrency(s.metrics.monthlyNetProfit),
        status: numericStatus(s.metrics.monthlyNetProfit),
      }),
      { highlight: true }
    );

    appendMetricRow('Break-Even Units', (s) => {
      if (s.metrics.breakEvenVolume === null) {
        return { text: 'Unprofitable unit', status: 'negative' };
      }
      const covered = s.inputs.plannedSales >= s.metrics.breakEvenVolume;
      return {
        text: `${formatNumber(s.metrics.breakEvenVolume)} units`,
        status: covered ? 'positive' : null,
      };
    });
  }

  // Render Results to DOM
  function render(isInitial = false) {
    const p = readSanitizedInputs();
    const r = calculateUnitEconomics(p);
    latestCalcContext = { p, r };

    // Dynamic buyout hint
    dom.buyoutRatioHint.textContent = `${formatNumber(r.shippedUnitsPerSale, 2)} shipped orders per 1 sale (1%–100%).`;

    // KPI Cards
    dom.kpiNetProfitUnit.textContent = formatCurrency(r.netProfitPerUnit);
    setStatusClass(dom.cardNetProfitUnit, r.netProfitPerUnit);

    dom.kpiNetMargin.textContent = formatPercent(r.netMargin);
    setStatusClass(dom.cardNetMargin, r.netMargin);

    dom.kpiRoi.textContent = formatPercent(r.roi);
    setStatusClass(dom.cardRoi, r.roi);

    dom.kpiMonthlyProfit.textContent = formatCurrency(r.monthlyNetProfit);
    setStatusClass(dom.cardMonthlyProfit, r.monthlyNetProfit);

    dom.kpiMonthlyRevenue.textContent = formatCurrency(r.monthlyRevenue);
    dom.kpiMonthlyRevenueSub.textContent = `${formatNumber(p.plannedSales)} planned units sold`;

    // Break-Even KPI
    dom.cardBreakEven.classList.remove('is-positive', 'is-negative');
    dom.kpiBreakEven.classList.remove('is-text-alert');

    if (r.breakEvenVolume === null) {
      dom.kpiBreakEven.textContent = 'Unprofitable unit';
      dom.kpiBreakEven.classList.add('is-text-alert');
      dom.cardBreakEven.classList.add('is-negative');
      dom.kpiBreakEvenSub.textContent = 'Unit profit must exceed $0';
    } else {
      dom.kpiBreakEven.textContent = `${formatNumber(r.breakEvenVolume)} units`;
      if (p.plannedSales >= r.breakEvenVolume) {
        dom.cardBreakEven.classList.add('is-positive');
        dom.kpiBreakEvenSub.textContent = `Covered by ${formatNumber(p.plannedSales)} planned sales`;
      } else {
        dom.kpiBreakEvenSub.textContent = `Need +${formatNumber(r.breakEvenVolume - p.plannedSales)} more units/mo`;
      }
    }

    // Per-Unit Breakdown Table
    dom.tblSellingPrice.textContent = formatCurrency(p.sellingPrice);
    dom.tblSellingPricePct.textContent = p.sellingPrice > 0 ? '100.0%' : '0.0%';

    dom.tblCogs.textContent = formatCostCurrency(p.cogs);
    dom.tblCogsPct.textContent = formatPercent(shareOfPrice(p.cogs, p.sellingPrice));

    dom.tblCommissionLabel.textContent = `Marketplace Commission (${formatNumber(p.commissionRate, p.commissionRate % 1 ? 1 : 0)}%)`;
    dom.tblCommission.textContent = formatCostCurrency(r.commissionCost);
    dom.tblCommissionPct.textContent = formatPercent(shareOfPrice(r.commissionCost, p.sellingPrice));

    dom.tblLogisticsSub.textContent =
      `${formatNumber(r.shippedUnitsPerSale, 2)}× ${formatCurrency(p.forwardLogistics)} fwd + ` +
      `${formatNumber(r.returnedUnitsPerSale, 2)}× ${formatCurrency(p.returnLogistics)} ret`;
    dom.tblLogistics.textContent = formatCostCurrency(r.effectiveLogistics);
    dom.tblLogisticsPct.textContent = formatPercent(shareOfPrice(r.effectiveLogistics, p.sellingPrice));

    dom.tblAdSpend.textContent = formatCostCurrency(p.adSpend);
    dom.tblAdSpendPct.textContent = formatPercent(shareOfPrice(p.adSpend, p.sellingPrice));

    dom.tblTaxLabel.textContent = `Tax (${formatNumber(p.taxRate, p.taxRate % 1 ? 1 : 0)}%)`;
    dom.tblTax.textContent = formatCostCurrency(r.taxCost);
    dom.tblTaxPct.textContent = formatPercent(shareOfPrice(r.taxCost, p.sellingPrice));

    dom.tblTotalVariable.textContent = formatCostCurrency(r.totalVariableCost);
    dom.tblTotalVariablePct.textContent = formatPercent(shareOfPrice(r.totalVariableCost, p.sellingPrice));

    dom.tblNetProfit.textContent = formatCurrency(r.netProfitPerUnit);
    dom.tblNetProfitPct.textContent = formatPercent(r.netMargin);
    setStatusClass(dom.rowNetProfit, r.netProfitPerUnit);

    // Monthly Reconciliation Strip
    dom.sumContribution.textContent = formatCurrency(r.monthlyContribution);
    dom.sumFixedCosts.textContent = formatCurrency(p.fixedCosts);
    dom.sumMonthlyNet.textContent = formatCurrency(r.monthlyNetProfit);
    setStatusClass(dom.sumMonthlyNet, r.monthlyNetProfit);

    // Stage 2: Update Charts
    updateCharts(p, r, isInitial === true);
  }

  // Clamp out-of-range inputs cleanly on blur without interrupting typing
  function handleBlurClamp(event) {
    const el = event.target;
    const id = el.id;
    const parsed = parseFloat(el.value);

    if (id === 'buyoutRate') {
      if (Number.isNaN(parsed) || parsed < 1) el.value = '1';
      else if (parsed > 100) el.value = '100';
      render(false);
      saveStateToStorage();
      return;
    }

    if (Number.isNaN(parsed) || parsed < 0) {
      el.value = '0';
      render(false);
    } else if ((id === 'commissionRate' || id === 'taxRate') && parsed > 100) {
      el.value = '100';
      render(false);
    } else if (id === 'plannedSales') {
      el.value = String(Math.floor(parsed));
      render(false);
    }

    saveStateToStorage();
  }

  // Bind Events
  inputIds.forEach((id) => {
    inputs[id].addEventListener('input', () => {
      render(false);
      saveStateToStorage();
    });
    inputs[id].addEventListener('blur', handleBlurClamp);
  });

  if (dom.saveScenarioBtn) {
    dom.saveScenarioBtn.addEventListener('click', saveCurrentScenario);
  }

  if (dom.resetDefaultsBtn) {
    dom.resetDefaultsBtn.addEventListener('click', resetToDefaults);
  }

  if (dom.exportCsvBtn) {
    dom.exportCsvBtn.addEventListener('click', exportReportCsv);
  }

  // Restore Saved State, Initialize Charts & Perform Initial Render
  loadStateFromStorage();
  initCharts();
  render(true);
  renderScenarios();
})();
