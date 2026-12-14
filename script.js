(() => {
  'use strict';

  // DOM References: Inputs
  const inputIds = [
    'sellingPrice',
    'cogs',
    'commissionRate',
    'forwardLogistics',
    'returnLogistics',
    'buyoutRate',
    'adSpend',
    'taxRate',
    'fixedCosts',
    'plannedSales',
  ];

  const inputs = {};
  inputIds.forEach((id) => {
    inputs[id] = document.getElementById(id);
  });

  // DOM References: KPI Outputs
  const dom = {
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
  };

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

  // Render Results to DOM
  function render() {
    const p = readSanitizedInputs();
    const r = calculateUnitEconomics(p);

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
  }

  // Clamp out-of-range inputs cleanly on blur without interrupting typing
  function handleBlurClamp(event) {
    const el = event.target;
    const id = el.id;
    const parsed = parseFloat(el.value);

    if (id === 'buyoutRate') {
      if (Number.isNaN(parsed) || parsed < 1) el.value = '1';
      else if (parsed > 100) el.value = '100';
      render();
      return;
    }

    if (Number.isNaN(parsed) || parsed < 0) {
      el.value = '0';
      render();
    } else if ((id === 'commissionRate' || id === 'taxRate') && parsed > 100) {
      el.value = '100';
      render();
    } else if (id === 'plannedSales') {
      el.value = String(Math.floor(parsed));
      render();
    }
  }

  // Bind Events
  inputIds.forEach((id) => {
    inputs[id].addEventListener('input', render);
    inputs[id].addEventListener('blur', handleBlurClamp);
  });

  // Initial Calculation on Page Load
  render();
})();
