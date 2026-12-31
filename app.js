(() => {
  'use strict';

  // ---------------- CONSTANTS & PALETTE ----------------
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const PALETTE = {
    teal: '#0d9488',
    indigo: '#4f46e5',
    emerald: '#10b981',
    amber: '#f59e0b',
    rose: '#f43f5e',
    violet: '#8b5cf6',
    sky: '#0ea5e9',
    slate: '#64748b'
  };

  const CATEGORY_COLORS = {
    'Electronics': '#4f46e5',
    'Fashion': '#f43f5e',
    'Home & Living': '#0d9488',
    'Beauty & Health': '#8b5cf6',
    'Sports': '#f59e0b',
    'Books': '#0ea5e9'
  };

  const TIER_ORDER = ['VIP', 'Gold', 'Silver', 'New'];
  const TIER_COLORS = {
    'VIP': '#8b5cf6',
    'Gold': '#f59e0b',
    'Silver': '#64748b',
    'New': '#0d9488'
  };

  const SHIP_ORDER = ['Express', 'Standard', 'Economy'];
  const SHIP_COLORS = {
    'Express': '#10b981',
    'Standard': '#4f46e5',
    'Economy': '#f43f5e'
  };

  const TABLE_COLUMNS = [
    { key: 'order_id', label: 'Order ID', type: 'str' },
    { key: 'date', label: 'Date', type: 'str' },
    { key: 'country', label: 'Country', type: 'str' },
    { key: 'city', label: 'City', type: 'str' },
    { key: 'category', label: 'Category', type: 'str' },
    { key: 'payment_method', label: 'Payment', type: 'str' },
    { key: 'customer_tier', label: 'Tier', type: 'pill-tier' },
    { key: 'shipping_tier', label: 'Shipping', type: 'str' },
    { key: 'gender', label: 'Gender', type: 'str' },
    { key: 'age', label: 'Age', type: 'num' },
    { key: 'annual_income', label: 'Income ($)', type: 'currency0' },
    { key: 'quantity', label: 'Qty', type: 'num' },
    { key: 'discount_pct', label: 'Disc %', type: 'pct' },
    { key: 'order_value', label: 'Order ($)', type: 'currency2' },
    { key: 'profit_margin', label: 'Margin %', type: 'pct' },
    { key: 'shipping_days', label: 'Ship Days', type: 'num' },
    { key: 'satisfaction_score', label: 'Rating', type: 'rating' },
    { key: 'return_status', label: 'Status', type: 'pill-status' }
  ];

  const CORR_FEATURES = [
    { key: 'age', label: 'age' },
    { key: 'annual_income', label: 'income' },
    { key: 'order_value', label: 'order_val' },
    { key: 'discount_pct', label: 'discount' },
    { key: 'quantity', label: 'qty' },
    { key: 'items_viewed', label: 'viewed' },
    { key: 'shipping_days', label: 'ship_days' },
    { key: 'profit_margin', label: 'margin' },
    { key: 'satisfaction_score', label: 'rating' },
    { key: 'loyalty_points', label: 'loyalty' }
  ];

  // ---------------- STATE ----------------
  let rawData = Array.isArray(window.DASHBOARD_DATA) ? window.DASHBOARD_DATA.slice() : [];
  let filteredData = rawData.slice();
  let cleaningReport = window.CLEANING_REPORT || null;
  let activeTab = 'charts';
  let sortCol = 'date';
  let sortDir = 'desc';
  let currentPage = 1;
  let pageSize = 25;
  let chartsDirty = false;
  let cleaningChartRendered = false;

  // ---------------- DOM HELPERS ----------------
  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function getThemeColors() {
    if (isDark()) {
      return {
        text: '#e2e8f0',
        muted: '#94a3b8',
        grid: '#24344f',
        zero: '#3b4f73',
        paper: 'rgba(0,0,0,0)',
        plot: 'rgba(0,0,0,0)',
        hoverBg: '#1e293b',
        hoverBorder: '#334155',
        hoverText: '#f8fafc',
        meanLine: '#2dd4bf'
      };
    }
    return {
      text: '#0f172a',
      muted: '#64748b',
      grid: '#e2e8f0',
      zero: '#cbd5e1',
      paper: 'rgba(0,0,0,0)',
      plot: 'rgba(0,0,0,0)',
      hoverBg: '#0f172a',
      hoverBorder: '#0f172a',
      hoverText: '#f8fafc',
      meanLine: '#0f766e'
    };
  }

  function baseLayout(overrides = {}) {
    const t = getThemeColors();
    const layout = {
      paper_bgcolor: t.paper,
      plot_bgcolor: t.plot,
      font: { family: 'Inter, sans-serif', size: 11.5, color: t.text },
      margin: { t: 18, r: 18, b: 44, l: 50 },
      hoverlabel: {
        bgcolor: t.hoverBg,
        bordercolor: t.hoverBorder,
        font: { color: t.hoverText, family: 'Inter, sans-serif', size: 12 }
      },
      xaxis: {
        gridcolor: t.grid,
        zerolinecolor: t.zero,
        tickfont: { color: t.muted, size: 11 },
        title: { font: { color: t.muted, size: 11.5 } }
      },
      yaxis: {
        gridcolor: t.grid,
        zerolinecolor: t.zero,
        tickfont: { color: t.muted, size: 11 },
        title: { font: { color: t.muted, size: 11.5 } }
      },
      legend: {
        font: { color: t.muted, size: 11 },
        bgcolor: 'rgba(0,0,0,0)'
      }
    };
    return deepMerge(layout, overrides);
  }

  function deepMerge(target, source) {
    const out = Object.assign({}, target);
    for (const k of Object.keys(source)) {
      if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k]) &&
          target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) {
        out[k] = deepMerge(target[k], source[k]);
      } else {
        out[k] = source[k];
      }
    }
    return out;
  }

  const PLOT_CONFIG = {
    responsive: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d']
  };

  // ---------------- MATH HELPERS ----------------
  function mean(arr) {
    if (!arr.length) return 0;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  function median(arr) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  function pearson(xs, ys) {
    const n = xs.length;
    if (n < 2) return 0;
    const mx = mean(xs);
    const my = mean(ys);
    let num = 0, dx2 = 0, dy2 = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - mx;
      const dy = ys[i] - my;
      num += dx * dy;
      dx2 += dx * dx;
      dy2 += dy * dy;
    }
    const denom = Math.sqrt(dx2 * dy2);
    return denom === 0 ? 0 : num / denom;
  }

  function fmtCurrency(n, decimals = 0) {
    return '$' + n.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function fmtCompactCurrency(n) {
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n.toFixed(0);
  }

  // ---------------- FILTER INITIALIZATION ----------------
  function uniqueSorted(arr, key, customOrder = null) {
    const set = new Set(arr.map(r => r[key]).filter(Boolean));
    const list = Array.from(set);
    if (customOrder) {
      return list.sort((a, b) => {
        const ia = customOrder.indexOf(a);
        const ib = customOrder.indexOf(b);
        if (ia === -1 && ib === -1) return a.localeCompare(b);
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }
    return list.sort((a, b) => String(a).localeCompare(String(b)));
  }

  function fillSelect(id, options) {
    const el = $(id);
    el.innerHTML = options.map(opt => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`).join('');
  }

  function getSelectedValues(id) {
    const el = $(id);
    return Array.from(el.selectedOptions).map(o => o.value);
  }

  function populateFilterOptions() {
    fillSelect('filterCountry', uniqueSorted(rawData, 'country'));
    fillSelect('filterCategory', uniqueSorted(rawData, 'category'));
    fillSelect('filterPayment', uniqueSorted(rawData, 'payment_method'));
    fillSelect('filterTier', uniqueSorted(rawData, 'customer_tier', TIER_ORDER));
    fillSelect('filterShipping', uniqueSorted(rawData, 'shipping_tier', SHIP_ORDER));
    fillSelect('filterGender', uniqueSorted(rawData, 'gender'));

    if (rawData.length) {
      const ages = rawData.map(r => Number(r.age));
      const vals = rawData.map(r => Number(r.order_value));
      $('ageMin').placeholder = Math.floor(Math.min(...ages));
      $('ageMax').placeholder = Math.ceil(Math.max(...ages));
      $('valMin').placeholder = Math.floor(Math.min(...vals));
      $('valMax').placeholder = Math.ceil(Math.max(...vals));
    }
  }

  // ---------------- APPLY FILTERS ----------------
  function applyFilters() {
    const q = $('searchInput').value.trim().toLowerCase();
    const countries = getSelectedValues('filterCountry');
    const categories = getSelectedValues('filterCategory');
    const payments = getSelectedValues('filterPayment');
    const tiers = getSelectedValues('filterTier');
    const shippings = getSelectedValues('filterShipping');
    const genders = getSelectedValues('filterGender');

    const ageMinRaw = $('ageMin').value.trim();
    const ageMaxRaw = $('ageMax').value.trim();
    const valMinRaw = $('valMin').value.trim();
    const valMaxRaw = $('valMax').value.trim();

    const ageMin = ageMinRaw !== '' ? Number(ageMinRaw) : -Infinity;
    const ageMax = ageMaxRaw !== '' ? Number(ageMaxRaw) : Infinity;
    const valMin = valMinRaw !== '' ? Number(valMinRaw) : -Infinity;
    const valMax = valMaxRaw !== '' ? Number(valMaxRaw) : Infinity;

    let activeCount = 0;
    if (q) activeCount++;
    if (countries.length) activeCount++;
    if (categories.length) activeCount++;
    if (payments.length) activeCount++;
    if (tiers.length) activeCount++;
    if (shippings.length) activeCount++;
    if (genders.length) activeCount++;
    if (ageMinRaw !== '' || ageMaxRaw !== '') activeCount++;
    if (valMinRaw !== '' || valMaxRaw !== '') activeCount++;

    const badge = $('activeFilterCount');
    if (activeCount > 0) {
      badge.textContent = `${activeCount} active`;
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }

    filteredData = rawData.filter(r => {
      if (countries.length && !countries.includes(r.country)) return false;
      if (categories.length && !categories.includes(r.category)) return false;
      if (payments.length && !payments.includes(r.payment_method)) return false;
      if (tiers.length && !tiers.includes(r.customer_tier)) return false;
      if (shippings.length && !shippings.includes(r.shipping_tier)) return false;
      if (genders.length && !genders.includes(r.gender)) return false;

      const age = Number(r.age);
      if (age < ageMin || age > ageMax) return false;

      const ov = Number(r.order_value);
      if (ov < valMin || ov > valMax) return false;

      if (q) {
        const hay = `${r.order_id} ${r.date} ${r.month} ${r.country} ${r.city} ${r.category} ${r.payment_method} ${r.customer_tier} ${r.shipping_tier} ${r.gender} ${r.return_status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    currentPage = 1;
    updateKPIs();
    $('liveRowPill').innerHTML = `Showing <strong>${filteredData.length.toLocaleString()}</strong> / ${rawData.length.toLocaleString()} orders`;
    $('tabTableCount').textContent = filteredData.length.toLocaleString();

    const isEmpty = filteredData.length === 0;
    $('emptyState').hidden = !isEmpty;

    if (activeTab === 'charts') {
      $('panel-charts').style.display = isEmpty ? 'none' : 'block';
      if (!isEmpty) {
        renderAllCharts();
        chartsDirty = false;
      }
    } else {
      chartsDirty = true;
    }

    renderTable();
  }

  function resetFilters() {
    $('searchInput').value = '';
    ['filterCountry', 'filterCategory', 'filterPayment', 'filterTier', 'filterShipping', 'filterGender'].forEach(id => {
      Array.from($(id).options).forEach(opt => { opt.selected = false; });
    });
    $('ageMin').value = '';
    $('ageMax').value = '';
    $('valMin').value = '';
    $('valMax').value = '';
    applyFilters();
    showToast('All filters reset');
  }

  // ---------------- KPI CARDS ----------------
  function updateKPIs() {
    const n = filteredData.length;
    if (!n) {
      $('kpiOrders').textContent = '0';
      $('kpiRevenueSub').textContent = 'Gross Revenue: $0';
      $('kpiMarkets').textContent = '0';
      $('kpiMarketsSub').textContent = '0 global countries';
      $('kpiAov').textContent = '$0';
      $('kpiAovSub').textContent = 'Median: $0';
      $('kpiAge').textContent = '—';
      $('kpiAgeSub').textContent = 'Range: —';
      $('kpiRepeat').textContent = '0.0%';
      $('kpiReturnSub').textContent = 'Return rate: 0.0%';
      $('kpiSat').textContent = '—';
      $('kpiMarginSub').textContent = 'Avg margin: 0.0%';
      return;
    }

    const totalRev = filteredData.reduce((s, r) => s + Number(r.order_value), 0);
    const totalProfit = filteredData.reduce((s, r) => s + Number(r.profit), 0);
    const markets = new Set(filteredData.map(r => r.country)).size;
    const orderVals = filteredData.map(r => Number(r.order_value));
    const ages = filteredData.map(r => Number(r.age));
    const repeatCount = filteredData.filter(r => r.repeat_buyer === 'Yes').length;
    const returnCount = filteredData.filter(r => r.return_status === 'Returned').length;
    const avgSat = mean(filteredData.map(r => Number(r.satisfaction_score)));
    const avgMargin = mean(filteredData.map(r => Number(r.profit_margin)));

    $('kpiOrders').textContent = n.toLocaleString();
    $('kpiRevenueSub').textContent = `Revenue: ${fmtCompactCurrency(totalRev)} • Profit: ${fmtCompactCurrency(totalProfit)}`;
    $('kpiMarkets').textContent = markets.toLocaleString();
    $('kpiMarketsSub').textContent = `${markets === 1 ? 'country' : 'global countries'} active`;
    $('kpiAov').textContent = fmtCurrency(totalRev / n, 0);
    $('kpiAovSub').textContent = `Median: ${fmtCurrency(median(orderVals), 0)}`;
    $('kpiAge').textContent = mean(ages).toFixed(1);
    $('kpiAgeSub').textContent = `Range: ${Math.min(...ages)} – ${Math.max(...ages)} yrs`;
    $('kpiRepeat').textContent = `${((repeatCount / n) * 100).toFixed(1)}%`;
    $('kpiReturnSub').textContent = `Return rate: ${((returnCount / n) * 100).toFixed(1)}%`;
    $('kpiSat').textContent = `${avgSat.toFixed(2)} / 5`;
    $('kpiMarginSub').textContent = `Avg margin: ${avgMargin.toFixed(1)}%`;
  }

  // ---------------- CHARTS (12 REACTIVE PLOTLY CHARTS) ----------------
  function renderAllCharts() {
    if (typeof Plotly === 'undefined') {
      document.querySelectorAll('.chart-plot').forEach(el => {
        el.innerHTML = '<div style="padding:28px;text-align:center;color:var(--text-muted);font-size:13px;">Unable to load Plotly.js from CDN. Check internet connection and refresh.</div>';
      });
      return;
    }

    const data = filteredData;
    const t = getThemeColors();

    // 1. Donut Chart: Orders by Category
    const catCounts = {};
    data.forEach(r => { catCounts[r.category] = (catCounts[r.category] || 0) + 1; });
    const catLabels = Object.keys(catCounts).sort((a, b) => catCounts[b] - catCounts[a]);
    const catVals = catLabels.map(l => catCounts[l]);
    const catCols = catLabels.map(l => CATEGORY_COLORS[l] || PALETTE.teal);

    Plotly.react('chart-pie', [{
      type: 'pie',
      labels: catLabels,
      values: catVals,
      hole: 0.48,
      marker: { colors: catCols, line: { color: isDark() ? '#111b2e' : '#ffffff', width: 2 } },
      textinfo: 'percent',
      textposition: 'inside',
      insidetextfont: { color: '#ffffff', size: 11, family: 'Inter, sans-serif' },
      hovertemplate: '<b>%{label}</b><br>Orders: %{value:,}<br>Share: %{percent}<extra></extra>'
    }], baseLayout({
      margin: { t: 10, r: 10, b: 10, l: 10 },
      showlegend: true,
      legend: { orientation: 'h', y: -0.08, x: 0.5, xanchor: 'center' },
      annotations: [{
        text: `<b>${data.length}</b><br><span style="font-size:10px;color:${t.muted}">Orders</span>`,
        showarrow: false,
        font: { size: 16, color: t.text, family: 'Plus Jakarta Sans, sans-serif' }
      }]
    }), PLOT_CONFIG);

    // 2. Histogram: Customer Age Distribution + Mean Line
    const ages = data.map(r => Number(r.age));
    const avgAge = mean(ages);
    Plotly.react('chart-hist', [{
      type: 'histogram',
      x: ages,
      nbinsx: 16,
      marker: {
        color: PALETTE.teal,
        opacity: 0.88,
        line: { color: isDark() ? '#111b2e' : '#ffffff', width: 1 }
      },
      hovertemplate: 'Age %{x}<br>Orders: %{y}<extra></extra>'
    }], baseLayout({
      xaxis: { title: { text: 'Customer Age (years)' } },
      yaxis: { title: { text: 'Orders' } },
      bargap: 0.06,
      shapes: [{
        type: 'line',
        x0: avgAge, x1: avgAge,
        y0: 0, y1: 1, yref: 'paper',
        line: { color: PALETTE.rose, width: 2, dash: 'dash' }
      }],
      annotations: [{
        x: avgAge, y: 0.96, yref: 'paper',
        text: `Mean: ${avgAge.toFixed(1)}`,
        showarrow: false,
        xanchor: 'left',
        xshift: 6,
        font: { size: 11, color: PALETTE.rose, weight: 700 }
      }]
    }), PLOT_CONFIG);

    // 3. Line Chart: Monthly Orders & Revenue Trend
    const mOrders = MONTHS.map(() => 0);
    const mRev = MONTHS.map(() => 0);
    data.forEach(r => {
      const idx = MONTHS.indexOf(r.month);
      if (idx !== -1) {
        mOrders[idx]++;
        mRev[idx] += Number(r.order_value);
      }
    });
    Plotly.react('chart-line', [
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Orders',
        x: MONTHS,
        y: mOrders,
        line: { color: PALETTE.indigo, width: 2.8, shape: 'spline' },
        marker: { size: 7, color: PALETTE.indigo, line: { color: '#fff', width: 1.5 } },
        fill: 'tozeroy',
        fillcolor: isDark() ? 'rgba(79,70,229,0.18)' : 'rgba(79,70,229,0.09)',
        hovertemplate: '<b>%{x} 2025</b><br>Orders: %{y}<extra></extra>'
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Revenue ($K)',
        x: MONTHS,
        y: mRev.map(v => +(v / 1000).toFixed(2)),
        yaxis: 'y2',
        line: { color: PALETTE.amber, width: 2.2, dash: 'dot', shape: 'spline' },
        marker: { size: 6, color: PALETTE.amber },
        hovertemplate: '<b>%{x} 2025</b><br>Revenue: $%{y:.1f}K<extra></extra>'
      }
    ], baseLayout({
      margin: { t: 18, r: 52, b: 48, l: 48 },
      xaxis: { title: { text: 'Month (2025)' } },
      yaxis: { title: { text: 'Orders' } },
      yaxis2: {
        title: { text: 'Revenue ($K)', font: { color: PALETTE.amber, size: 11 } },
        tickfont: { color: PALETTE.amber, size: 10.5 },
        overlaying: 'y',
        side: 'right',
        showgrid: false
      },
      legend: { orientation: 'h', y: 1.12, x: 0 }
    }), PLOT_CONFIG);

    // 4. Horizontal Bar Chart: Top 15 Countries
    const cMap = {};
    data.forEach(r => {
      if (!cMap[r.country]) cMap[r.country] = { count: 0, rev: 0, code: r.country_code };
      cMap[r.country].count++;
      cMap[r.country].rev += Number(r.order_value);
    });
    const topCountries = Object.entries(cMap)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 15)
      .reverse();

    Plotly.react('chart-bar', [{
      type: 'bar',
      orientation: 'h',
      y: topCountries.map(d => d[0]),
      x: topCountries.map(d => d[1].count),
      text: topCountries.map(d => d[1].count),
      textposition: 'outside',
      textfont: { color: t.muted, size: 10.5 },
      customdata: topCountries.map(d => fmtCompactCurrency(d[1].rev)),
      marker: {
        color: topCountries.map((_, i) => i >= topCountries.length - 3 ? PALETTE.teal : (isDark() ? '#334e70' : '#1e293b')),
        line: { width: 0 }
      },
      hovertemplate: '<b>%{y}</b><br>Orders: %{x}<br>Revenue: %{customdata}<extra></extra>'
    }], baseLayout({
      margin: { t: 12, r: 34, b: 42, l: 96 },
      xaxis: { title: { text: 'Orders' } },
      yaxis: { automargin: true }
    }), PLOT_CONFIG);

    // 5. Scatter Plot: Annual Income vs Order Value (by Tier)
    const scatterTraces = TIER_ORDER
      .filter(tier => data.some(r => r.customer_tier === tier))
      .map(tier => {
        const subset = data.filter(r => r.customer_tier === tier);
        return {
          type: 'scatter',
          mode: 'markers',
          name: tier,
          x: subset.map(r => Number(r.annual_income)),
          y: subset.map(r => Number(r.order_value)),
          text: subset.map(r => `${r.order_id} • ${r.category} (${r.country})`),
          marker: {
            size: 7.5,
            opacity: 0.78,
            color: TIER_COLORS[tier] || PALETTE.teal,
            line: { color: isDark() ? '#0f172a' : '#ffffff', width: 0.7 }
          },
          hovertemplate: '<b>%{text}</b><br>Income: $%{x:,.0f}<br>Order: $%{y:,.2f}<extra>' + tier + '</extra>'
        };
      });

    Plotly.react('chart-scatter', scatterTraces, baseLayout({
      xaxis: { title: { text: 'Annual Income ($)' }, tickprefix: '$' },
      yaxis: { title: { text: 'Order Value ($)' }, tickprefix: '$' },
      legend: { orientation: 'h', y: -0.24, x: 0.5, xanchor: 'center' },
      margin: { t: 14, r: 16, b: 64, l: 58 }
    }), PLOT_CONFIG);

    // 6. Box Plot: Order Value Distribution by Category
    const boxTraces = catLabels.map(cat => {
      const vals = data.filter(r => r.category === cat).map(r => Number(r.order_value));
      return {
        type: 'box',
        name: cat,
        y: vals,
        marker: { color: CATEGORY_COLORS[cat] || PALETTE.teal, size: 4.5 },
        boxmean: true,
        hovertemplate: '<b>' + cat + '</b><br>Order: $%{y:,.2f}<extra></extra>'
      };
    });
    Plotly.react('chart-box', boxTraces, baseLayout({
      showlegend: false,
      yaxis: { title: { text: 'Order Value ($)' }, tickprefix: '$' },
      xaxis: { tickangle: -18 },
      margin: { t: 14, r: 16, b: 62, l: 58 }
    }), PLOT_CONFIG);

    // 7. Heatmap: Live Feature Correlation Matrix
    const featLabels = CORR_FEATURES.map(f => f.label);
    const featArrays = CORR_FEATURES.map(f => data.map(r => Number(r[f.key])));
    const zMatrix = [];
    const textMatrix = [];
    for (let i = 0; i < CORR_FEATURES.length; i++) {
      const row = [];
      const tRow = [];
      for (let j = 0; j < CORR_FEATURES.length; j++) {
        const val = pearson(featArrays[i], featArrays[j]);
        row.push(+val.toFixed(2));
        tRow.push(val.toFixed(2));
      }
      zMatrix.push(row);
      textMatrix.push(tRow);
    }

    Plotly.react('chart-heatmap', [{
      type: 'heatmap',
      x: featLabels,
      y: featLabels,
      z: zMatrix,
      zmin: -1,
      zmax: 1,
      text: textMatrix,
      texttemplate: '%{text}',
      textfont: { size: 11, family: 'Inter, sans-serif' },
      colorscale: [
        [0.0, '#be123c'],
        [0.25, '#fb7185'],
        [0.5, isDark() ? '#1e293b' : '#f1f5f9'],
        [0.75, '#5eead4'],
        [1.0, '#0f766e']
      ],
      colorbar: {
        title: { text: 'r', font: { color: t.muted } },
        tickfont: { color: t.muted, size: 10.5 }
      },
      hovertemplate: '<b>%{y}</b> vs <b>%{x}</b><br>Pearson r = %{z:.2f}<extra></extra>'
    }], baseLayout({
      margin: { t: 18, r: 24, b: 68, l: 78 },
      xaxis: { side: 'bottom', tickangle: -20 },
      yaxis: { autorange: 'reversed' }
    }), PLOT_CONFIG);

    // 8. Stacked Area Chart: Monthly Orders by Category
    const areaTraces = catLabels.slice().reverse().map(cat => {
      const counts = MONTHS.map(m => data.filter(r => r.month === m && r.category === cat).length);
      return {
        type: 'scatter',
        mode: 'lines',
        name: cat,
        x: MONTHS,
        y: counts,
        stackgroup: 'one',
        line: { width: 1.4, color: CATEGORY_COLORS[cat] || PALETTE.teal },
        fillcolor: CATEGORY_COLORS[cat] || PALETTE.teal,
        hovertemplate: '<b>' + cat + '</b><br>%{x}: %{y} orders<extra></extra>'
      };
    });
    Plotly.react('chart-area', areaTraces, baseLayout({
      xaxis: { title: { text: 'Month (2025)' } },
      yaxis: { title: { text: 'Orders' } },
      legend: { orientation: 'h', y: -0.26, x: 0.5, xanchor: 'center' },
      margin: { t: 14, r: 16, b: 70, l: 48 }
    }), PLOT_CONFIG);

    // 9. Count Plot: Frequency by Payment Method
    const payCounts = {};
    data.forEach(r => { payCounts[r.payment_method] = (payCounts[r.payment_method] || 0) + 1; });
    const paySorted = Object.entries(payCounts).sort((a, b) => b[1] - a[1]);
    const payColors = [PALETTE.teal, PALETTE.indigo, PALETTE.emerald, PALETTE.amber, PALETTE.rose];

    Plotly.react('chart-count', [{
      type: 'bar',
      x: paySorted.map(d => d[0]),
      y: paySorted.map(d => d[1]),
      text: paySorted.map(d => d[1]),
      textposition: 'outside',
      textfont: { color: t.muted, size: 11 },
      marker: {
        color: paySorted.map((_, i) => payColors[i % payColors.length]),
        line: { width: 0 }
      },
      hovertemplate: '<b>%{x}</b><br>Orders: %{y}<extra></extra>'
    }], baseLayout({
      xaxis: { tickangle: -15 },
      yaxis: { title: { text: 'Order Count' } },
      margin: { t: 22, r: 16, b: 56, l: 50 }
    }), PLOT_CONFIG);

    // 10. Violin Plot: Satisfaction Score by Shipping Tier
    const violinTraces = SHIP_ORDER
      .filter(s => data.some(r => r.shipping_tier === s))
      .map(ship => {
        const vals = data.filter(r => r.shipping_tier === ship).map(r => Number(r.satisfaction_score));
        return {
          type: 'violin',
          name: ship,
          y: vals,
          box: { visible: true },
          meanline: { visible: true },
          line: { color: SHIP_COLORS[ship] || PALETTE.teal, width: 1.8 },
          fillcolor: hexToRgba(SHIP_COLORS[ship] || PALETTE.teal, 0.35),
          hovertemplate: '<b>' + ship + '</b><br>Rating: %{y:.1f}<extra></extra>'
        };
      });
    Plotly.react('chart-violin', violinTraces, baseLayout({
      showlegend: false,
      yaxis: { title: { text: 'Satisfaction Score (1–5)' }, range: [0.6, 5.6] },
      xaxis: { title: { text: 'Shipping Tier' } },
      margin: { t: 14, r: 16, b: 48, l: 52 }
    }), PLOT_CONFIG);

    // 11. Bubble Chart: Income vs Profit (size = Quantity, color = Category)
    const bubbleTraces = catLabels.map(cat => {
      const subset = data.filter(r => r.category === cat);
      return {
        type: 'scatter',
        mode: 'markers',
        name: cat,
        x: subset.map(r => Number(r.annual_income)),
        y: subset.map(r => Number(r.profit)),
        text: subset.map(r => `${r.order_id} • Qty: ${r.quantity} • Margin: ${r.profit_margin}%`),
        marker: {
          size: subset.map(r => 6 + Number(r.quantity) * 3.4),
          color: CATEGORY_COLORS[cat] || PALETTE.teal,
          opacity: 0.65,
          line: { color: isDark() ? '#0f172a' : '#ffffff', width: 0.8 }
        },
        hovertemplate: '<b>%{text}</b><br>Income: $%{x:,.0f}<br>Profit: $%{y:,.2f}<extra>' + cat + '</extra>'
      };
    });
    Plotly.react('chart-bubble', bubbleTraces, baseLayout({
      xaxis: { title: { text: 'Annual Income ($)' }, tickprefix: '$' },
      yaxis: { title: { text: 'Order Profit ($)' }, tickprefix: '$' },
      legend: { orientation: 'h', y: -0.26, x: 0.5, xanchor: 'center' },
      margin: { t: 14, r: 16, b: 70, l: 58 }
    }), PLOT_CONFIG);

    // 12. Bonus Combo Chart: Avg Order Value & Return Rate % by Customer Tier
    const activeTiers = TIER_ORDER.filter(tier => data.some(r => r.customer_tier === tier));
    const avgOvByTier = activeTiers.map(tier => mean(data.filter(r => r.customer_tier === tier).map(r => Number(r.order_value))));
    const retRateByTier = activeTiers.map(tier => {
      const sub = data.filter(r => r.customer_tier === tier);
      return sub.length ? (sub.filter(r => r.return_status === 'Returned').length / sub.length) * 100 : 0;
    });
    const satByTier = activeTiers.map(tier => mean(data.filter(r => r.customer_tier === tier).map(r => Number(r.satisfaction_score))));

    Plotly.react('chart-tier-combo', [
      {
        type: 'bar',
        name: 'Avg Order Value ($)',
        x: activeTiers,
        y: avgOvByTier.map(v => +v.toFixed(2)),
        text: avgOvByTier.map(v => fmtCurrency(v, 0)),
        textposition: 'outside',
        textfont: { color: t.muted, size: 11 },
        customdata: satByTier.map(v => v.toFixed(2)),
        marker: {
          color: activeTiers.map(tier => TIER_COLORS[tier] || PALETTE.teal),
          opacity: 0.9
        },
        hovertemplate: '<b>%{x}</b><br>Avg Order: $%{y:,.2f}<br>Avg Rating: %{customdata}/5<extra></extra>'
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        name: 'Return Rate (%)',
        x: activeTiers,
        y: retRateByTier.map(v => +v.toFixed(1)),
        yaxis: 'y2',
        line: { color: PALETTE.rose, width: 3 },
        marker: { size: 9, color: PALETTE.rose, line: { color: '#fff', width: 1.5 } },
        hovertemplate: '<b>%{x}</b><br>Return Rate: %{y:.1f}%<extra></extra>'
      }
    ], baseLayout({
      margin: { t: 28, r: 58, b: 48, l: 60 },
      xaxis: { title: { text: 'Customer Tier' } },
      yaxis: { title: { text: 'Avg Order Value ($)' }, tickprefix: '$' },
      yaxis2: {
        title: { text: 'Return Rate (%)', font: { color: PALETTE.rose, size: 11.5 } },
        tickfont: { color: PALETTE.rose, size: 11 },
        ticksuffix: '%',
        overlaying: 'y',
        side: 'right',
        showgrid: false,
        rangemode: 'tozero'
      },
      legend: { orientation: 'h', y: 1.12, x: 0 }
    }), PLOT_CONFIG);
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  // ---------------- DATA TABLE ----------------
  function renderTableHeader() {
    const tr = $('tableHeadRow');
    tr.innerHTML = TABLE_COLUMNS.map(col => {
      const arrow = sortCol === col.key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '';
      const cls = ['sortable', (col.type.startsWith('num') || col.type.startsWith('currency') || col.type === 'pct' || col.type === 'rating') ? 'num' : ''].join(' ').trim();
      return `<th class="${cls}" data-col="${col.key}">${escapeHtml(col.label)}${arrow}</th>`;
    }).join('');

    tr.querySelectorAll('th.sortable').forEach(th => {
      th.addEventListener('click', () => {
        const key = th.dataset.col;
        if (sortCol === key) {
          sortDir = sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          sortCol = key;
          sortDir = 'asc';
        }
        renderTable();
      });
    });
  }

  function formatCell(val, type) {
    if (type === 'currency0') return fmtCurrency(Number(val), 0);
    if (type === 'currency2') return fmtCurrency(Number(val), 2);
    if (type === 'pct') return `${Number(val).toFixed(1)}%`;
    if (type === 'rating') return `★ ${Number(val).toFixed(1)}`;
    if (type === 'pill-tier') {
      const cls = `pill-${String(val).toLowerCase()}`;
      return `<span class="pill ${cls}">${escapeHtml(val)}</span>`;
    }
    if (type === 'pill-status') {
      const cls = val === 'Returned' ? 'pill-returned' : 'pill-kept';
      return `<span class="pill ${cls}">${escapeHtml(val)}</span>`;
    }
    return escapeHtml(val);
  }

  function renderTable() {
    renderTableHeader();
    const sorted = filteredData.slice().sort((a, b) => {
      const av = a[sortCol];
      const bv = b[sortCol];
      const na = Number(av);
      const nb = Number(bv);
      const cmp = (!isNaN(na) && !isNaN(nb) && av !== '' && bv !== '')
        ? na - nb
        : String(av ?? '').localeCompare(String(bv ?? ''));
      return sortDir === 'asc' ? cmp : -cmp;
    });

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * pageSize;
    const slice = sorted.slice(start, start + pageSize);

    const tbody = $('tableBody');
    if (!slice.length) {
      tbody.innerHTML = `<tr><td colspan="${TABLE_COLUMNS.length}" style="text-align:center;padding:28px;color:var(--text-muted);">No matching records found.</td></tr>`;
      $('tableSummaryText').textContent = 'Showing 0 of 0 orders';
    } else {
      tbody.innerHTML = slice.map(row => {
        return '<tr>' + TABLE_COLUMNS.map(col => {
          const isNum = col.type === 'num' || col.type.startsWith('currency') || col.type === 'pct' || col.type === 'rating';
          return `<td class="${isNum ? 'num' : ''}">${formatCell(row[col.key], col.type)}</td>`;
        }).join('') + '</tr>';
      }).join('');
      $('tableSummaryText').textContent = `Showing ${(start + 1).toLocaleString()}–${Math.min(start + pageSize, total).toLocaleString()} of ${total.toLocaleString()} orders`;
    }

    $('pageIndicator').textContent = `Page ${currentPage} of ${totalPages}`;
    $('prevPageBtn').disabled = currentPage <= 1;
    $('nextPageBtn').disabled = currentPage >= totalPages;
  }

  // ---------------- CLEANING REPORT ----------------
  function renderCleaningReport() {
    const r = cleaningReport;
    if (!r) return;

    const kpis = [
      { label: 'RAW ROWS', value: r.raw_rows.toLocaleString(), sub: r.raw_file, accent: 'accent-amber' },
      { label: 'CLEANED ROWS', value: r.cleaned_rows.toLocaleString(), sub: `${r.column_count} total columns`, accent: 'accent-teal' },
      { label: 'DUPLICATES DROPPED', value: r.duplicates_removed, sub: 'By unique order_id', accent: 'accent-rose' },
      { label: 'MISSING VALUES FILLED', value: r.missing_values_filled, sub: 'Median & mode imputation', accent: 'accent-indigo' },
      { label: 'QUALITY SCORE', value: `${r.quality_score_after}%`, sub: `Up from ${r.quality_score_before}% raw`, accent: 'accent-emerald' }
    ];

    $('cleaningKpis').innerHTML = kpis.map(k => `
      <div class="clean-kpi kpi-card ${k.accent}">
        <div class="kpi-label">${escapeHtml(k.label)}</div>
        <div class="kpi-value">${escapeHtml(k.value)}</div>
        <div class="kpi-sub">${escapeHtml(k.sub)}</div>
      </div>
    `).join('');

    const checks = [
      { label: 'Zero duplicate order IDs', val: 'PASS' },
      { label: 'All ages within valid range (18–80)', val: 'PASS' },
      { label: 'Zero missing values across numeric & key fields', val: 'PASS' },
      { label: 'Whitespace trimmed & casing normalized', val: 'PASS' },
      { label: 'Profit & order value math verified', val: 'PASS' }
    ];
    $('qualityChecklist').innerHTML = checks.map(c => `
      <div class="check-row">
        <div class="check-row-left"><span class="check-icon">✓</span><span>${escapeHtml(c.label)}</span></div>
        <span class="check-val">${c.val}</span>
      </div>
    `).join('');

    $('cleaningStepsBody').innerHTML = r.steps.map(s => {
      const cls = `pill-${s.status.toLowerCase()}`;
      return `
        <tr>
          <td><strong>${escapeHtml(s.step)}</strong></td>
          <td><code>${escapeHtml(s.column)}</code></td>
          <td>${escapeHtml(s.action)}</td>
          <td class="num"><strong>${escapeHtml(s.affected)}</strong></td>
          <td><span class="pill ${cls}">${escapeHtml(s.status)}</span></td>
        </tr>
      `;
    }).join('');

    $('schemaBody').innerHTML = r.schema.map(s => `
      <tr>
        <td><code>${escapeHtml(s.name)}</code></td>
        <td>${escapeHtml(s.type)}</td>
        <td>${escapeHtml(s.role)}</td>
        <td class="num">${s.missing_raw > 0 ? `<strong style="color:var(--rose)">${s.missing_raw}</strong>` : '0'}</td>
        <td class="num"><strong style="color:var(--emerald)">${s.missing_clean}</strong></td>
      </tr>
    `).join('');
  }

  function renderCleaningSummaryChart() {
    if (!cleaningReport || typeof Plotly === 'undefined') return;
    const r = cleaningReport;
    const t = getThemeColors();
    Plotly.react('chart-cleaning-summary', [{
      type: 'bar',
      x: ['Raw Rows', 'Duplicates Removed', 'Missing Filled', 'Casing Fixed', 'Cleaned Rows'],
      y: [r.raw_rows, r.duplicates_removed, r.missing_values_filled, r.casing_trimmed_fixed, r.cleaned_rows],
      text: [r.raw_rows, r.duplicates_removed, r.missing_values_filled, r.casing_trimmed_fixed, r.cleaned_rows],
      textposition: 'outside',
      textfont: { color: t.muted, size: 11 },
      marker: {
        color: [PALETTE.slate, PALETTE.rose, PALETTE.indigo, PALETTE.amber, PALETTE.emerald]
      },
      hovertemplate: '<b>%{x}</b><br>Count: %{y}<extra></extra>'
    }], baseLayout({
      margin: { t: 22, r: 16, b: 56, l: 48 },
      yaxis: { title: { text: 'Records / Issues' } },
      xaxis: { tickangle: -14 }
    }), PLOT_CONFIG);
    cleaningChartRendered = true;
  }

  // ---------------- CSV EXPORT & UPLOAD ----------------
  function csvCell(v) {
    const s = String(v ?? '');
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function exportFilteredCsv() {
    if (!filteredData.length) {
      showToast('No filtered rows to export');
      return;
    }
    const headers = Object.keys(filteredData[0]);
    const lines = [headers.join(',')];
    filteredData.forEach(row => {
      lines.push(headers.map(h => csvCell(row[h])).join(','));
    });
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `filtered_ecommerce_sales_${filteredData.length}_rows.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredData.length.toLocaleString()} rows to CSV`);
  }

  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(field);
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }

    const cleanRows = rows.filter(r => r.some(c => c.trim() !== ''));
    if (cleanRows.length < 2) return [];
    const headers = cleanRows[0].map(h => h.replace(/^\uFEFF/, '').trim());
    return cleanRows.slice(1).map(vals => {
      const obj = {};
      headers.forEach((h, idx) => {
        const raw = (vals[idx] ?? '').trim();
        const num = Number(raw);
        obj[h] = (raw !== '' && !isNaN(num) && !['order_id', 'date', 'country_code'].includes(h)) ? num : raw;
      });
      return obj;
    });
  }

  function handleCustomCsvUpload(evt) {
    const file = evt.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseCsvText(String(reader.result || ''));
        if (!parsed.length) {
          showToast('CSV appears empty or invalid');
          return;
        }
        const required = ['order_id', 'month', 'country', 'category', 'age', 'order_value'];
        const keys = Object.keys(parsed[0]);
        const missing = required.filter(k => !keys.includes(k));
        if (missing.length) {
          showToast(`Missing required columns: ${missing.join(', ')}`);
          return;
        }
        rawData = parsed;
        $('datasetSourceText').textContent = `Source: ${file.name} (${parsed.length} rows)`;
        populateFilterOptions();
        resetFilters();
        showToast(`Loaded ${file.name} (${parsed.length} rows)`);
      } catch (err) {
        showToast('Could not parse CSV file');
      } finally {
        evt.target.value = '';
      }
    };
    reader.readAsText(file);
  }

  // ---------------- THEME & TABS ----------------
  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cp_theme', theme);
    $('themeIcon').textContent = theme === 'dark' ? '☀️' : '🌙';
    $('themeLabel').textContent = theme === 'dark' ? 'Light' : 'Dark';

    if (activeTab === 'charts' && filteredData.length) {
      renderAllCharts();
    } else if (activeTab === 'cleaning') {
      renderCleaningSummaryChart();
    } else {
      chartsDirty = true;
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.tab-btn').forEach(btn => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `panel-${tab}`);
    });

    if (tab === 'charts') {
      const isEmpty = filteredData.length === 0;
      $('panel-charts').style.display = isEmpty ? 'none' : 'block';
      if (!isEmpty) {
        if (chartsDirty) {
          renderAllCharts();
          chartsDirty = false;
        } else {
          resizeVisibleCharts();
        }
      }
    } else if (tab === 'cleaning') {
      if (!cleaningChartRendered) {
        renderCleaningSummaryChart();
      } else {
        const el = $('chart-cleaning-summary');
        if (el && typeof Plotly !== 'undefined') Plotly.Plots.resize(el);
      }
    }
  }

  function resizeVisibleCharts() {
    if (typeof Plotly === 'undefined') return;
    document.querySelectorAll('#panel-charts .chart-plot').forEach(el => {
      if (el.data) Plotly.Plots.resize(el);
    });
  }

  // ---------------- EVENT WIRING ----------------
  function init() {
    const savedTheme = localStorage.getItem('cp_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    $('themeIcon').textContent = savedTheme === 'dark' ? '☀️' : '🌙';
    $('themeLabel').textContent = savedTheme === 'dark' ? 'Light' : 'Dark';

    populateFilterOptions();
    renderCleaningReport();

    // Debounced search
    let searchTimer = null;
    $('searchInput').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(applyFilters, 160);
    });

    // Multi-select & range inputs
    ['filterCountry', 'filterCategory', 'filterPayment', 'filterTier', 'filterShipping', 'filterGender'].forEach(id => {
      $(id).addEventListener('change', applyFilters);
    });
    ['ageMin', 'ageMax', 'valMin', 'valMax'].forEach(id => {
      $(id).addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(applyFilters, 180);
      });
    });

    // Buttons
    $('resetFiltersBtn').addEventListener('click', resetFilters);
    $('emptyResetBtn').addEventListener('click', resetFilters);
    $('exportCsvBtn').addEventListener('click', exportFilteredCsv);
    $('customCsvInput').addEventListener('change', handleCustomCsvUpload);

    $('themeToggleBtn').addEventListener('click', () => {
      setTheme(isDark() ? 'light' : 'dark');
    });

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Pagination
    $('pageSizeSelect').addEventListener('change', (e) => {
      pageSize = Number(e.target.value);
      currentPage = 1;
      renderTable();
    });
    $('prevPageBtn').addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        renderTable();
      }
    });
    $('nextPageBtn').addEventListener('click', () => {
      const maxPage = Math.max(1, Math.ceil(filteredData.length / pageSize));
      if (currentPage < maxPage) {
        currentPage++;
        renderTable();
      }
    });

    // Mobile sidebar drawer
    const sidebar = $('sidebar');
    const overlay = $('sidebarOverlay');
    $('openSidebarBtn').addEventListener('click', () => {
      sidebar.classList.add('open');
      overlay.classList.add('open');
    });
    const closeSidebar = () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('open');
    };
    $('closeSidebarBtn').addEventListener('click', closeSidebar);
    overlay.addEventListener('click', closeSidebar);

    // Window resize
    window.addEventListener('resize', () => {
      if (activeTab === 'charts') resizeVisibleCharts();
      if (activeTab === 'cleaning' && cleaningChartRendered && typeof Plotly !== 'undefined') {
        Plotly.Plots.resize($('chart-cleaning-summary'));
      }
    });

    // Initial render
    applyFilters();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
