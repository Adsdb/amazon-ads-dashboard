
const FILTER_LABELS = {
  report_month: "Month",
  report_year: "Year",
  store: "Store",
  portfolio: "Portfolio",
  lo: "LO",
  cat: "Category",
  targeting_type: "Targeting Type",
  targeting_sub_type: "Targeting Sub Type",
  targeting_sub_type2: "Targeting Sub Type 2",
  campaign: "Campaign",
  ad_group: "Ad Group",
  match_type: "Match Type",
  targeting: "Targeted Keyword",
  targeting_asin: "Targeted ASIN",
  search_term: "Search Term",
  advertised_sku: "Advertised SKU",
  advertised_asin: "Advertised ASIN",
};

const REPORT_META = {
  brand_display: { label: "Brand Display Report" },
  advertised_product: { label: "Advertised Product Report" },
  search_term: { label: "Search Term Report" },
};

const TOP_FILTERS = ["report_month", "store", "portfolio", "targeting_type", "targeting_sub_type"];
const DEFAULT_PANEL_ORDER = [
  "campaigns",
  "ad_groups",
  "advertised_sku",
  "advertised_sku_lookup",
  "search_terms",
  "search_term_lookup",
  "targeted_keywords",
  "targeted_keyword_lookup",
  "targeted_asins",
  "advertised_asins",
];
const PANEL_PAGE_SIZE = 100;
const PLACEHOLDERS = new Set(["", "(blank)", "null", "none", "nan", "undefined"]);
const SEARCH_SUGGESTION_LIMIT = 10;
const CHART_METRICS = ["sales", "spend", "acos", "roas"];
const SUMMARY_KEYS = ["spend", "sales", "acos", "roas", "clicks", "impressions", "orders", "units"];

const FIELD_ALIASES = {
  report_month: ["report_month", "Report Month"],
  report_year: ["report_year", "Report Year"],
  report_month_num: ["report_month_num", "Report Month Num"],
  report_date: ["report_date", "Date", "date"],
  store: ["Store", "store"],
  portfolio: ["Portfolio name", "portfolio", "Portfolio"],
  lo: ["LO", "lo"],
  cat: ["CAT", "cat"],
  targeting_type: ["Targeting Type", "targeting_type"],
  targeting_sub_type: ["Targeting Sub Type", "targeting_sub_type"],
  targeting_sub_type2: ["Targeting Sub Type2", "Targeting Sub Type 2", "targeting_sub_type2"],
  campaign: ["Campaign Name", "campaign", "Campaign"],
  ad_group: ["Ad Group Name", "ad_group", "Ad Group"],
  match_type: ["Match Type", "match_type"],
  targeting: ["Targeting", "Keyword", "keyword", "targeting"],
  targeting_asin: ["Targeting ASIN", "targeting_asin", "Targeted ASIN"],
  targeting_cat: ["Targeting CAT", "targeting_cat"],
  search_term: ["Customer Search Term", "search_term", "Search Term"],
  advertised_sku: ["Advertised SKU", "advertised_sku"],
  advertised_asin: ["Advertised ASIN", "advertised_asin"],
  spend: ["Spend", "spend"],
  sales: ["7 Day Total Sales ", "7 Day Total Sales", "sales", "Sales", "7 Day Advertised SKU Sales ", "7 Day Advertised SKU Sales"],
  adv_sku_sales: ["7 Day Advertised SKU Sales ", "7 Day Advertised SKU Sales", "adv_sku_sales"],
  other_sku_sales: ["7 Day Other SKU Sales ", "7 Day Other SKU Sales", "other_sku_sales"],
  clicks: ["Clicks", "clicks"],
  impressions: ["Impressions", "impressions"],
  orders: ["7 Day Total Orders (#)", "orders"],
  units: ["7 Day Total Units (#)", "units"],
  acos: ["Total Advertising Cost of Sales (ACOS) ", "Total Advertising Cost of Sales (ACOS)", "acos", "ACOS"],
  roas: ["Total Return on Advertising Spend (ROAS)", "roas", "ROAS"],
  cpc: ["Cost Per Click (CPC)", "cpc"],
  ctr: ["Click-Thru Rate (CTR)", "ctr"],
};

const state = {
  loaded: false,
  error: "",
  manifest: null,
  data: { brand_display: [], advertised_product: [], search_term: [] },
  filters: createEmptyFilters(),
  chartMetric: "sales",
  searchQuery: "",
  searchSuggestions: [],
  selectedSuggestionIndex: -1,
  workspaceOrder: [...DEFAULT_PANEL_ORDER],
  panelVisibleCount: Object.fromEntries(DEFAULT_PANEL_ORDER.map((key) => [key, PANEL_PAGE_SIZE])),
  lookup: {
    advertised_sku: { selected: "", rows: [] },
    search_term: { selected: "", rows: [] },
    targeting: { selected: "", rows: [] },
  },
  custom: {
    report: "brand_display",
    mode: "summary",
    rows: ["campaign"],
    columns: ["report_month"],
    values: ["sales", "spend", "acos"],
    built: null,
  },
};

function createEmptyFilters() {
  return {
    report_month: [], report_year: [], store: [], portfolio: [], lo: [], cat: [],
    targeting_type: [], targeting_sub_type: [], targeting_sub_type2: [], campaign: [],
    ad_group: [], match_type: [], targeting: [], targeting_asin: [], search_term: [],
    advertised_sku: [], advertised_asin: [],
  };
}

function sanitizeString(value) {
  return String(value ?? "").trim();
}

function keyify(value) {
  return sanitizeString(value).toLowerCase();
}

function isPlaceholder(value) {
  return PLACEHOLDERS.has(keyify(value));
}

function parseNumber(value) {
  if (value == null) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  let s = String(value).trim();
  if (!s) return 0;
  s = s.replace(/,/g, '').replace(/%/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function getFirst(obj, aliases) {
  for (const alias of aliases || []) {
    if (Object.prototype.hasOwnProperty.call(obj, alias)) return obj[alias];
  }
  return undefined;
}

function normalizeRow(raw, reportKey) {
  const row = { report_source: reportKey };
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    row[field] = getFirst(raw, aliases);
  }
  for (const key of ["store", "portfolio", "lo", "cat", "targeting_type", "targeting_sub_type", "targeting_sub_type2", "campaign", "ad_group", "match_type", "targeting", "targeting_asin", "targeting_cat", "search_term", "advertised_sku", "advertised_asin", "report_month"]) {
    row[key] = sanitizeString(row[key]);
  }
  row.report_date = sanitizeString(row.report_date);
  row.report_year = row.report_year ? String(row.report_year).trim() : "";
  row.report_month_num = row.report_month_num ? String(row.report_month_num).trim() : "";

  const monthFromDate = deriveMonthFromDate(row.report_date);
  if (!row.report_month && monthFromDate) row.report_month = monthFromDate;
  if (!row.report_year && row.report_month.includes('-')) row.report_year = row.report_month.split('-')[0];

  for (const key of ["spend", "sales", "adv_sku_sales", "other_sku_sales", "clicks", "impressions", "orders", "units", "acos", "roas", "cpc", "ctr"]) {
    row[key] = parseNumber(row[key]);
  }

  if (!row.sales && row.adv_sku_sales) row.sales = row.adv_sku_sales;
  if (!row.acos && row.spend && row.sales) row.acos = row.spend / row.sales;
  if (!row.roas && row.spend && row.sales) row.roas = row.sales / row.spend;
  if (!row.ctr && row.clicks && row.impressions) row.ctr = row.clicks / row.impressions;
  if (!row.cpc && row.spend && row.clicks) row.cpc = row.spend / row.clicks;

  return row;
}

function deriveMonthFromDate(value) {
  if (!value) return "";
  const s = String(value).trim();
  const match = s.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (match) return `${match[1]}-${Number(match[2])}`;
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) return `${dt.getFullYear()}-${dt.getMonth() + 1}`;
  return "";
}

async function loadManifest() {
  const response = await fetch(`./data/data-manifest.json?v=${Date.now()}`);
  if (!response.ok) throw new Error('Could not load data-manifest.json');
  return response.json();
}

async function loadDataFile(config, reportKey) {
  const path = config.path;
  const response = await fetch(`${path}?v=${Date.now()}`);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  if (config.type === 'json') {
    const data = await response.json();
    const rows = Array.isArray(data) ? data : Array.isArray(data.rows) ? data.rows : [];
    return rows.map((row) => normalizeRow(row, reportKey));
  }
  const text = await response.text();
  return parseCsv(text).map((row) => normalizeRow(row, reportKey));
}

function parseCsv(text) {
  const rows = [];
  let current = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      current.push(field);
      field = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i += 1;
      current.push(field);
      rows.push(current);
      current = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || current.length) {
    current.push(field);
    rows.push(current);
  }
  if (!rows.length) return [];
  const headers = rows[0].map((h) => String(h || '').trim());
  return rows.slice(1).filter((row) => row.some((cell) => String(cell || '').trim())).map((row) => {
    const out = {};
    headers.forEach((header, index) => { out[header] = row[index] ?? ''; });
    return out;
  });
}

function applyFilters(rows, filters, { ignore = [] } = {}) {
  return rows.filter((row) => {
    for (const [key, values] of Object.entries(filters)) {
      if (ignore.includes(key) || !Array.isArray(values) || !values.length) continue;
      const value = sanitizeString(row[key]);
      if (!values.some((item) => keyify(item) === keyify(value))) return false;
    }
    return true;
  });
}

function uniqueValues(rows, key) {
  const seen = new Map();
  rows.forEach((row) => {
    const value = sanitizeString(row[key]);
    if (!value || isPlaceholder(value)) return;
    seen.set(keyify(value), value);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function summarize(rows, groupKey) {
  const map = new Map();
  rows.forEach((row) => {
    const rawName = sanitizeString(row[groupKey]);
    const name = rawName || '(Blank)';
    if (isPlaceholder(name)) return;
    if (!map.has(name)) map.set(name, { name, spend: 0, sales: 0, clicks: 0, impressions: 0, orders: 0, units: 0, count: 0 });
    const entry = map.get(name);
    entry.spend += row.spend || 0;
    entry.sales += row.sales || 0;
    entry.clicks += row.clicks || 0;
    entry.impressions += row.impressions || 0;
    entry.orders += row.orders || 0;
    entry.units += row.units || 0;
    entry.count += 1;
  });
  return [...map.values()].map((entry) => ({
    ...entry,
    acos: entry.sales ? entry.spend / entry.sales : 0,
    roas: entry.spend ? entry.sales / entry.spend : 0,
  })).sort((a, b) => b.spend - a.spend || b.sales - a.sales || a.name.localeCompare(b.name));
}

function computeKpis(filtered) {
  const brandRows = filtered.brand_display;
  const searchRows = filtered.search_term;
  const spend = sumBy(brandRows, 'spend');
  const sales = sumBy(brandRows, 'sales');
  const impressions = sumBy(searchRows, 'impressions');
  const clicks = sumBy(searchRows, 'clicks');
  const orders = sumBy(searchRows, 'orders');
  const units = sumBy(searchRows, 'units');
  return {
    spend, sales, impressions, clicks, orders, units,
    acos: sales ? spend / sales : 0,
    roas: spend ? sales / spend : 0,
    ctr: impressions ? clicks / impressions : 0,
    avg_cpc: clicks ? spend / clicks : 0,
  };
}

function sumBy(rows, key) {
  return rows.reduce((acc, row) => acc + (parseNumber(row[key]) || 0), 0);
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value || 0));
}

function formatCompactCurrency(value) {
  const n = Number(value || 0);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: Math.abs(n) >= 1000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
}

function formatPercent(value) {
  return `${(Number(value || 0) * 100).toFixed(2)}%`;
}

function formatNumber(value) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Number(value || 0));
}

function metricCell(metric, value) {
  if (metric === 'sales' || metric === 'spend') return formatCurrency(value);
  if (metric === 'acos' || metric === 'ctr') return formatPercent(value);
  if (metric === 'roas') return Number(value || 0).toFixed(2);
  return formatNumber(value);
}

function buildFilteredData() {
  return {
    brand_display: applyFilters(state.data.brand_display, state.filters),
    advertised_product: applyFilters(state.data.advertised_product, state.filters),
    search_term: applyFilters(state.data.search_term, state.filters),
  };
}

function computeFilterOptions(filtered) {
  const source = filtered.search_term.length ? filtered.search_term : [...filtered.brand_display, ...filtered.advertised_product];
  const out = {};
  [...TOP_FILTERS, 'campaign', 'ad_group', 'advertised_sku', 'targeting', 'search_term'].forEach((key) => {
    out[key] = uniqueValues(source, key);
  });
  return out;
}

function buildSearchSuggestions(filtered) {
  const query = state.searchQuery.trim().toLowerCase();
  if (!query) return [];
  const sources = [
    ['campaign', summarize(filtered.brand_display, 'campaign')],
    ['ad_group', summarize(filtered.search_term, 'ad_group')],
    ['advertised_sku', summarize(filtered.advertised_product, 'advertised_sku')],
    ['targeting', summarize(filtered.search_term, 'targeting')],
    ['search_term', summarize(filtered.search_term, 'search_term')],
  ];
  const suggestions = [];
  sources.forEach(([key, rows]) => {
    rows.forEach((row) => {
      if (row.name.toLowerCase().includes(query)) {
        suggestions.push({ key, label: row.name, helper: FILTER_LABELS[key] });
      }
    });
  });
  const dedup = [];
  const seen = new Set();
  suggestions.forEach((item) => {
    const id = `${item.key}|${item.label.toLowerCase()}`;
    if (seen.has(id)) return;
    seen.add(id);
    dedup.push(item);
  });
  return dedup.slice(0, SEARCH_SUGGESTION_LIMIT);
}

function buildTrend(rows, groupKey) {
  return summarize(rows, groupKey).slice(0, 12).reverse();
}

function computeLookupRows(lookupKey, selectedValue) {
  if (!selectedValue) return [];
  const baseFilters = structuredClone(state.filters);
  delete baseFilters.campaign;
  delete baseFilters.ad_group;
  delete baseFilters.search_term;
  delete baseFilters.targeting;
  delete baseFilters.advertised_sku;

  let sourceRows = [];
  if (lookupKey === 'advertised_sku') {
    sourceRows = applyFilters(state.data.advertised_product, baseFilters).filter((row) => keyify(row.advertised_sku) === keyify(selectedValue));
  }
  if (lookupKey === 'search_term') {
    sourceRows = applyFilters(state.data.search_term, baseFilters).filter((row) => keyify(row.search_term) === keyify(selectedValue));
  }
  if (lookupKey === 'targeting') {
    sourceRows = applyFilters(state.data.search_term, baseFilters).filter((row) => keyify(row.targeting) === keyify(selectedValue));
  }
  return summarize(sourceRows, 'campaign');
}

function buildCustomOutput() {
  const report = state.custom.report;
  const rows = applyFilters(state.data[report], state.filters, { ignore: Object.keys(state.filters) });
  if (!state.custom.rows.length || !state.custom.values.length) {
    state.custom.built = null;
    return;
  }
  if (state.custom.mode === 'summary') {
    state.custom.built = buildSummaryTable(rows, state.custom.rows, state.custom.values);
  } else {
    state.custom.built = buildPivotTable(rows, state.custom.rows, state.custom.columns, state.custom.values);
  }
}

function buildSummaryTable(rows, rowFields, valueFields) {
  const map = new Map();
  rows.forEach((row) => {
    const keyParts = rowFields.map((field) => sanitizeString(row[field]) || '(Blank)');
    const id = keyParts.join('||');
    if (!map.has(id)) {
      const base = { __rowKey: keyParts };
      rowFields.forEach((field, idx) => { base[field] = keyParts[idx]; });
      valueFields.forEach((field) => { base[field] = 0; });
      map.set(id, base);
    }
    const entry = map.get(id);
    valueFields.forEach((field) => {
      if (field === 'acos' || field === 'roas') return;
      entry[field] += parseNumber(row[field]);
    });
    if (valueFields.includes('acos')) entry.__spend = (entry.__spend || 0) + row.spend;
    if (valueFields.includes('acos')) entry.__sales = (entry.__sales || 0) + row.sales;
    if (valueFields.includes('roas')) entry.__roas_spend = (entry.__roas_spend || 0) + row.spend;
    if (valueFields.includes('roas')) entry.__roas_sales = (entry.__roas_sales || 0) + row.sales;
  });
  const builtRows = [...map.values()].map((entry) => {
    if (valueFields.includes('acos')) entry.acos = entry.__sales ? entry.__spend / entry.__sales : 0;
    if (valueFields.includes('roas')) entry.roas = entry.__roas_spend ? entry.__roas_sales / entry.__roas_spend : 0;
    return entry;
  }).sort((a, b) => String(a[rowFields[0]]).localeCompare(String(b[rowFields[0]]), undefined, { numeric: true }));
  return { type: 'summary', rowFields, valueFields, rows: builtRows };
}

function buildPivotTable(rows, rowFields, columnFields, valueFields) {
  const colFields = columnFields.length ? columnFields : ['report_month'];
  const rowMap = new Map();
  const columnKeys = [];
  const columnSeen = new Set();

  rows.forEach((row) => {
    const rowParts = rowFields.map((field) => sanitizeString(row[field]) || '(Blank)');
    const rowId = rowParts.join('||');
    const colParts = colFields.map((field) => sanitizeString(row[field]) || '(Blank)');
    const colId = colParts.join('||');
    if (!columnSeen.has(colId)) {
      columnSeen.add(colId);
      columnKeys.push({ id: colId, parts: colParts });
    }
    if (!rowMap.has(rowId)) {
      rowMap.set(rowId, { __rowParts: rowParts, values: {} });
    }
    const entry = rowMap.get(rowId);
    if (!entry.values[colId]) {
      entry.values[colId] = { spend: 0, sales: 0, clicks: 0, impressions: 0, orders: 0, units: 0 };
    }
    entry.values[colId].spend += row.spend;
    entry.values[colId].sales += row.sales;
    entry.values[colId].clicks += row.clicks;
    entry.values[colId].impressions += row.impressions;
    entry.values[colId].orders += row.orders;
    entry.values[colId].units += row.units;
  });

  columnKeys.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  const rowsOut = [...rowMap.values()].map((entry) => {
    const rowOut = {};
    rowFields.forEach((field, idx) => { rowOut[field] = entry.__rowParts[idx]; });
    columnKeys.forEach((col) => {
      const metrics = entry.values[col.id] || { spend: 0, sales: 0, clicks: 0, impressions: 0, orders: 0, units: 0 };
      valueFields.forEach((metric) => {
        const headerKey = `${col.id}||${metric}`;
        if (metric === 'acos') {
          rowOut[headerKey] = metrics.sales ? metrics.spend / metrics.sales : 0;
        } else if (metric === 'roas') {
          rowOut[headerKey] = metrics.spend ? metrics.sales / metrics.spend : 0;
        } else {
          rowOut[headerKey] = metrics[metric] || 0;
        }
      });
    });
    return rowOut;
  }).sort((a, b) => String(a[rowFields[0]]).localeCompare(String(b[rowFields[0]]), undefined, { numeric: true }));

  return { type: 'pivot', rowFields, columnFields: colFields, valueFields, columnKeys, rows: rowsOut };
}

function exportCurrentCustom() {
  if (!state.custom.built || typeof XLSX === 'undefined') return;
  const wb = XLSX.utils.book_new();
  if (state.custom.built.type === 'summary') {
    const headers = [...state.custom.built.rowFields, ...state.custom.built.valueFields];
    const rows = state.custom.built.rows.map((row) => {
      const out = {};
      headers.forEach((header) => {
        out[FILTER_LABELS[header] || header] = row[header];
      });
      return out;
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Custom Summary');
  } else {
    const p = state.custom.built;
    const aoa = [];
    const head1 = [...p.rowFields.map((f) => FILTER_LABELS[f] || f)];
    const head2 = Array(p.rowFields.length).fill('');
    p.columnKeys.forEach((col) => {
      head1.push(col.parts.join(' | '));
      for (let i = 1; i < p.valueFields.length; i += 1) head1.push('');
      p.valueFields.forEach((metric) => head2.push(metric.toUpperCase()));
    });
    aoa.push(head1);
    aoa.push(head2);
    p.rows.forEach((row) => {
      const out = p.rowFields.map((field) => row[field]);
      p.columnKeys.forEach((col) => {
        p.valueFields.forEach((metric) => out.push(row[`${col.id}||${metric}`] ?? 0));
      });
      aoa.push(out);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges'] = [];
    let colStart = p.rowFields.length;
    p.columnKeys.forEach(() => {
      ws['!merges'].push({ s: { r: 0, c: colStart }, e: { r: 0, c: colStart + p.valueFields.length - 1 } });
      colStart += p.valueFields.length;
    });
    XLSX.utils.book_append_sheet(wb, ws, 'Custom Pivot');
  }
  XLSX.writeFile(wb, 'custom_table_export.xlsx');
}

function exportRowsToXlsx(name, rows) {
  if (typeof XLSX === 'undefined') return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Export');
  XLSX.writeFile(wb, name);
}

function render() {
  const app = document.getElementById('app');
  if (state.error) {
    app.innerHTML = `<div class="page"><div class="card error">${escapeHtml(state.error)}</div></div>`;
    return;
  }
  if (!state.loaded) {
    app.innerHTML = `<div class="page"><div class="card loading">Loading dashboard data...</div></div>`;
    return;
  }

  const filtered = buildFilteredData();
  const kpis = computeKpis(filtered);
  const filterOptions = computeFilterOptions(filtered);
  state.searchSuggestions = buildSearchSuggestions(filtered);

  const campaignRows = summarize(filtered.brand_display, 'campaign');
  const adGroupRows = summarize(filtered.search_term, 'ad_group');
  const advertisedSkuRows = summarize(filtered.advertised_product, 'advertised_sku');
  const advertisedAsinRows = summarize(filtered.advertised_product, 'advertised_asin');
  const searchTermRows = summarize(filtered.search_term, 'search_term');
  const targetedKeywordRows = summarize(filtered.search_term, 'targeting');
  const targetedAsinRows = summarize(filtered.search_term, 'targeting_asin');
  const storeRows = summarize(filtered.brand_display, 'store');
  const portfolioRows = summarize(filtered.brand_display, 'portfolio');
  const trendRows = buildTrend(filtered.brand_display, 'report_month');
  const storeTrendRows = buildTrend(filtered.brand_display, 'store');

  const panels = {
    campaigns: panelTableHtml('campaigns', 'Campaign Performance', 'Brand display report', campaignRows, 'campaign'),
    ad_groups: panelTableHtml('ad_groups', 'Ad Group Performance', 'Search term report', adGroupRows, 'ad_group'),
    advertised_sku: panelTableHtml('advertised_sku', 'Advertised SKU Summary', 'Advertised product report', advertisedSkuRows, 'advertised_sku', { lookup: 'advertised_sku' }),
    advertised_sku_lookup: panelTableHtml('advertised_sku_lookup', 'Advertised SKU → Campaign', state.lookup.advertised_sku.selected ? 'All campaigns for selected advertised SKU' : 'Click an advertised SKU above', state.lookup.advertised_sku.rows, '', { selected: state.lookup.advertised_sku.selected, exportName: 'advertised_sku_to_campaign.xlsx' }),
    search_terms: panelTableHtml('search_terms', 'Search Terms', 'Search term report', searchTermRows, 'search_term', { lookup: 'search_term' }),
    search_term_lookup: panelTableHtml('search_term_lookup', 'Search Term → Campaign', state.lookup.search_term.selected ? 'All campaigns for selected search term' : 'Click a search term above', state.lookup.search_term.rows, '', { selected: state.lookup.search_term.selected, exportName: 'search_term_to_campaign.xlsx' }),
    targeted_keywords: panelTableHtml('targeted_keywords', 'Targeted Keywords', 'Search term report', targetedKeywordRows, 'targeting', { lookup: 'targeting' }),
    targeted_keyword_lookup: panelTableHtml('targeted_keyword_lookup', 'Targeted Keyword → Campaign', state.lookup.targeting.selected ? 'All campaigns for selected targeted keyword' : 'Click a targeted keyword above', state.lookup.targeting.rows, '', { selected: state.lookup.targeting.selected, exportName: 'targeted_keyword_to_campaign.xlsx' }),
    targeted_asins: panelTableHtml('targeted_asins', 'Targeted ASINs', 'Search term report', targetedAsinRows, 'targeting_asin'),
    advertised_asins: panelTableHtml('advertised_asins', 'Advertised ASIN Summary', 'Advertised product report', advertisedAsinRows, 'advertised_asin'),
  };

  buildCustomOutput();

  app.innerHTML = `
    <div class="topbar">
      <div class="page">
        <div class="title-row">
          <div class="brand">
            <div class="brand-badge">AA</div>
            <div>
              <h1>Amazon Ads Intelligence</h1>
              <p>Static GitHub-ready dashboard · CSV/JSON driven · no Python backend</p>
            </div>
          </div>
          <div class="actions">
            <button class="btn" data-action="reset-filters">Reset Filters</button>
            <button class="btn" data-action="export-summary">Export Summary XLSX</button>
            <button class="btn primary" data-action="reload-data">Reload Data Files</button>
          </div>
        </div>

        <div class="filter-grid">
          ${TOP_FILTERS.map((key) => filterSelectHtml(key, filterOptions[key] || [])).join('')}
          <div class="filter"><label>Chart Metric</label><div class="metric-tabs">${CHART_METRICS.map((m) => `<button class="toggle-btn ${state.chartMetric === m ? 'active' : ''}" data-action="set-chart-metric" data-value="${m}">${m.toUpperCase()}</button>`).join('')}</div></div>
        </div>

        <div class="quick-row">
          <div class="search-wrap">
            <input id="global-search" type="text" placeholder="Search campaign, ad group, advertised SKU, targeted keyword, search term" value="${escapeAttr(state.searchQuery)}" />
            ${state.searchSuggestions.length ? `<div class="suggestions">${state.searchSuggestions.map((item, index) => `<div class="suggestion" data-action="apply-suggestion" data-key="${item.key}" data-value="${escapeAttr(item.label)}"><span>${escapeHtml(item.label)}</span><small>${escapeHtml(item.helper)}</small></div>`).join('')}</div>` : ''}
          </div>
          <div class="pills">
            <div class="pill">Campaigns: ${formatNumber(campaignRows.length)}</div>
            <div class="pill">Advertised SKUs: ${formatNumber(advertisedSkuRows.length)}</div>
            <div class="pill">Search Terms: ${formatNumber(searchTermRows.length)}</div>
            <div class="pill">Source: ${escapeHtml(state.manifest?.siteName || 'Local Data')}</div>
          </div>
        </div>

        <div class="active-chips">
          ${renderActiveChips()}
        </div>
      </div>
    </div>

    <div class="page">
      <div class="info-banner">Data files load from <strong>data/data-manifest.json</strong>. Replace the sample CSV/JSON files in the <strong>data</strong> folder and push to GitHub to refresh the live link.</div>

      <section class="kpi-grid">
        ${kpiCardHtml('Spend', formatCompactCurrency(kpis.spend), formatPercent(kpis.acos))}
        ${kpiCardHtml('Sales', formatCompactCurrency(kpis.sales), 'Live total')}
        ${kpiCardHtml('ACOS', formatPercent(kpis.acos), 'Spend / Sales')}
        ${kpiCardHtml('ROAS', (kpis.roas || 0).toFixed(2), 'Sales / Spend')}
        ${kpiCardHtml('Impressions', formatNumber(kpis.impressions), 'Search term report')}
        ${kpiCardHtml('Clicks', formatNumber(kpis.clicks), 'Search term report')}
        ${kpiCardHtml('CTR', formatPercent(kpis.ctr), 'Clicks / Impressions')}
        ${kpiCardHtml('Avg CPC', formatCurrency(kpis.avg_cpc), 'Spend / Clicks')}
      </section>

      <section class="main-grid">
        <div class="card">
          <div class="card-header"><div><h2>Performance Trends</h2><p>Client-side chart from your data files</p></div></div>
          <div class="chart-box">${barChartHtml(trendRows, state.chartMetric)}</div>
        </div>
        <div class="mini-grid">
          <div class="card"><div class="card-header"><div><h3>Quick Summary</h3><p>Main KPI recap</p></div></div><div class="summary-list">
            ${summaryMetricHtml('Current Sales', formatCurrency(kpis.sales), 'Brand display totals')}
            ${summaryMetricHtml('Total Orders', formatNumber(kpis.orders), 'Search term totals')}
            ${summaryMetricHtml('Total Units', formatNumber(kpis.units), 'Search term totals')}
            ${summaryMetricHtml('Current ROAS', (kpis.roas || 0).toFixed(2), 'Live filtered value')}
          </div></div>
          <div class="card"><div class="card-header"><div><h3>Store Wise Snapshot</h3><p>Top stores from current filters</p></div></div><div class="chart-box">${barChartHtml(storeTrendRows, 'sales')}</div></div>
        </div>
      </section>

      <section class="card" style="margin-top:18px;">
        <div class="workspace-header">
          <div><h3>Workspace Panels</h3><p>Drag cards to reorder. Every heavy table auto-loads 100 rows at a time when you scroll near the end.</p></div>
          <div class="actions"><button class="btn" data-action="reset-layout">Reset Layout</button></div>
        </div>
        <div class="workspace-grid">${state.workspaceOrder.map((key) => panels[key]).join('')}</div>
      </section>

      <section class="card builder">
        <div class="card-header"><div><h3>Custom Table Builder</h3><p>Summary or Excel-style pivot from CSV/JSON data</p></div></div>
        <div class="builder-grid">
          ${singleSelectFieldHtml('custom-report', 'Report Source', Object.keys(REPORT_META).map((key) => ({ value: key, label: REPORT_META[key].label })), state.custom.report)}
          ${singleSelectFieldHtml('custom-mode', 'View Type', [{ value: 'summary', label: 'Summary' }, { value: 'pivot', label: 'Pivot' }], state.custom.mode)}
          ${multiChecklistHtml('custom-rows', 'Rows', getAvailableFields(state.custom.report), state.custom.rows)}
          ${multiChecklistHtml('custom-columns', 'Columns', getAvailableFields(state.custom.report), state.custom.columns)}
          ${multiChecklistHtml('custom-values', 'Values', [{ value: 'sales', label: 'Sales' }, { value: 'spend', label: 'Spend' }, { value: 'acos', label: 'ACOS' }, { value: 'roas', label: 'ROAS' }, { value: 'clicks', label: 'Clicks' }, { value: 'impressions', label: 'Impressions' }, { value: 'orders', label: 'Orders' }, { value: 'units', label: 'Units' }], state.custom.values)}
        </div>
        <div class="builder-actions">
          <button class="btn primary" data-action="build-custom">Build Table</button>
          <button class="btn" data-action="export-custom">Export XLSX</button>
        </div>
        <div class="builder-output">${customOutputHtml()}</div>
      </section>

      <div class="footer-note">GitHub Pages can host static HTML, CSS, and JavaScript files directly from a repository, and it can publish from a branch or from a GitHub Actions workflow. ${''}</div>
    </div>
  `;

  attachScrollLoaders();
  attachPanelDnD();
}

function getAvailableFields(report) {
  const common = [
    ['report_month', 'Month'], ['store', 'Store'], ['portfolio', 'Portfolio'], ['lo', 'LO'], ['cat', 'Category'], ['campaign', 'Campaign'], ['ad_group', 'Ad Group'], ['advertised_sku', 'Advertised SKU'], ['advertised_asin', 'Advertised ASIN'], ['search_term', 'Search Term'], ['targeting', 'Targeted Keyword'], ['targeting_asin', 'Targeted ASIN'], ['targeting_type', 'Targeting Type'], ['targeting_sub_type', 'Targeting Sub Type'], ['match_type', 'Match Type']
  ];
  return common.map(([value, label]) => ({ value, label }));
}

function panelTableHtml(panelKey, title, subtitle, rows, filterKey, options = {}) {
  const visibleCount = state.panelVisibleCount[panelKey] || PANEL_PAGE_SIZE;
  const visibleRows = rows.slice(0, visibleCount);
  return `
    <div class="card panel" draggable="true" data-panel-key="${panelKey}">
      <div class="card-header">
        <div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(subtitle)}</p>
          ${options.selected ? `<div class="selected-pill">Selected: ${escapeHtml(options.selected)}</div>` : ''}
        </div>
        <div class="actions">
          <button class="btn" data-action="export-panel" data-panel="${panelKey}">Export XLSX</button>
        </div>
      </div>
      <div class="panel-table-wrap">
        <div class="table-scroll scroll-shadow" data-panel-scroll="${panelKey}">
          <table>
            <thead><tr><th>Name</th><th>Spend</th><th>Sales</th><th>ACOS</th><th>ROAS</th></tr></thead>
            <tbody>
              ${visibleRows.length ? visibleRows.map((row) => `
                <tr class="${filterKey || options.lookup ? 'clickable' : ''}" data-action="table-row-click" data-filter-key="${filterKey}" data-lookup-key="${options.lookup || ''}" data-value="${escapeAttr(row.name)}">
                  <td>${escapeHtml(row.name)}</td>
                  <td>${formatCurrency(row.spend)}</td>
                  <td>${formatCurrency(row.sales)}</td>
                  <td>${formatPercent(row.acos)}</td>
                  <td>${(row.roas || 0).toFixed(2)}</td>
                </tr>
              `).join('') : `<tr><td colspan="5" class="empty">No rows</td></tr>`}
            </tbody>
          </table>
        </div>
        ${rows.length > visibleCount ? `<div class="load-note">Scroll to the end to load more · showing ${formatNumber(visibleRows.length)} / ${formatNumber(rows.length)}</div>` : ''}
      </div>
    </div>
  `;
}

function filterSelectHtml(key, options) {
  return `
    <div class="filter">
      <label>${FILTER_LABELS[key] || key}</label>
      <select data-action="set-filter" data-key="${key}">
        <option value="">All ${FILTER_LABELS[key] || key}</option>
        ${options.map((item) => `<option value="${escapeAttr(item)}" ${state.filters[key].includes(item) ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('')}
      </select>
    </div>
  `;
}

function singleSelectFieldHtml(id, label, options, selected) {
  return `
    <div class="field"><label>${escapeHtml(label)}</label>
      <select id="${id}" data-action="custom-single" data-key="${id}">
        ${options.map((option) => `<option value="${option.value}" ${selected === option.value ? 'selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}
      </select>
    </div>
  `;
}

function multiChecklistHtml(id, label, options, selectedValues) {
  return `
    <div class="field"><label>${escapeHtml(label)}</label>
      <div class="multi-check">
        ${options.map((option) => `
          <label class="check-item">
            <input type="checkbox" data-action="custom-multi" data-key="${id}" value="${option.value}" ${selectedValues.includes(option.value) ? 'checked' : ''} />
            <span>${escapeHtml(option.label)}</span>
          </label>
        `).join('')}
      </div>
    </div>
  `;
}

function customOutputHtml() {
  if (!state.custom.built) return `<div class="card empty">Choose rows and values, then click Build Table.</div>`;
  if (state.custom.built.type === 'summary') {
    const s = state.custom.built;
    const headers = [...s.rowFields, ...s.valueFields];
    return `
      <div class="table-scroll"><table><thead><tr>${headers.map((h) => `<th>${escapeHtml(FILTER_LABELS[h] || h)}</th>`).join('')}</tr></thead><tbody>
        ${s.rows.map((row) => `<tr>${headers.map((h) => `<td>${escapeHtml(String(h in row ? (SUMMARY_KEYS.includes(h) ? metricCell(h, row[h]) : row[h]) : ''))}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
    `;
  }
  const p = state.custom.built;
  const head1 = p.rowFields.map((field) => `<th rowspan="2">${escapeHtml(FILTER_LABELS[field] || field)}</th>`).join('');
  const headGroups = p.columnKeys.map((col) => `<th colspan="${p.valueFields.length}">${escapeHtml(col.parts.join(' | '))}</th>`).join('');
  const head2 = p.columnKeys.map((col) => p.valueFields.map((metric) => `<th>${metric.toUpperCase()}</th>`).join('')).join('');
  return `
    <div class="table-scroll"><table>
      <thead>
        <tr class="pivot-head-1">${head1}${headGroups}</tr>
        <tr class="pivot-head-2">${head2}</tr>
      </thead>
      <tbody>
        ${p.rows.map((row) => `
          <tr>
            ${p.rowFields.map((field) => `<td>${escapeHtml(String(row[field] || '(Blank)'))}</td>`).join('')}
            ${p.columnKeys.map((col) => p.valueFields.map((metric) => `<td>${escapeHtml(metricCell(metric, row[`${col.id}||${metric}`] || 0))}</td>`).join('')).join('')}
          </tr>
        `).join('')}
      </tbody>
    </table></div>
  `;
}

function barChartHtml(rows, metric) {
  if (!rows.length) return `<div class="empty">No chart data</div>`;
  const maxValue = Math.max(...rows.map((row) => Number(row[metric] || 0)), 1);
  return `
    <div class="bar-chart">
      <div class="bar-chart-bars">
        ${rows.map((row) => {
          const value = Number(row[metric] || 0);
          const height = Math.max(8, (value / maxValue) * 100);
          return `
            <div class="bar-col">
              <div class="bar-value">${escapeHtml(metricCell(metric, value))}</div>
              <div class="bar" style="height:${height}%"></div>
              <div class="bar-label">${escapeHtml(row.name)}</div>
            </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

function kpiCardHtml(label, value, sub) {
  return `<div class="card kpi-card"><h3>${escapeHtml(label)}</h3><div class="value">${escapeHtml(value)}</div><div class="sub">${escapeHtml(sub)}</div></div>`;
}

function summaryMetricHtml(label, value, sub) {
  return `<div class="summary-row"><div><strong>${escapeHtml(label)}</strong><div class="footer-note">${escapeHtml(sub)}</div></div><div><strong>${escapeHtml(value)}</strong></div></div>`;
}

function renderActiveChips() {
  const chips = [];
  Object.entries(state.filters).forEach(([key, values]) => {
    values.forEach((value) => chips.push(`<button class="active-chip" data-action="clear-chip" data-key="${key}" data-value="${escapeAttr(value)}">${escapeHtml(FILTER_LABELS[key] || key)}: ${escapeHtml(value)} ×</button>`));
  });
  return chips.join('');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function attachScrollLoaders() {
  document.querySelectorAll('[data-panel-scroll]').forEach((el) => {
    el.addEventListener('scroll', () => {
      const panelKey = el.dataset.panelScroll;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 60) {
        state.panelVisibleCount[panelKey] = (state.panelVisibleCount[panelKey] || PANEL_PAGE_SIZE) + PANEL_PAGE_SIZE;
        render();
      }
    }, { passive: true });
  });
}

function attachPanelDnD() {
  document.querySelectorAll('[data-panel-key]').forEach((panel) => {
    panel.addEventListener('dragstart', (event) => {
      panel.classList.add('dragging');
      event.dataTransfer.setData('text/plain', panel.dataset.panelKey);
    });
    panel.addEventListener('dragend', () => panel.classList.remove('dragging'));
    panel.addEventListener('dragover', (event) => event.preventDefault());
    panel.addEventListener('drop', (event) => {
      event.preventDefault();
      const from = event.dataTransfer.getData('text/plain');
      const to = panel.dataset.panelKey;
      if (!from || !to || from === to) return;
      const next = [...state.workspaceOrder];
      const fromIndex = next.indexOf(from);
      const toIndex = next.indexOf(to);
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      state.workspaceOrder = next;
      render();
    });
  });
}

function updateLookup(lookupKey, selectedValue) {
  state.lookup[lookupKey].selected = selectedValue;
  state.lookup[lookupKey].rows = computeLookupRows(lookupKey, selectedValue);
  render();
}

function resetPanelVisibleCounts() {
  state.panelVisibleCount = Object.fromEntries(DEFAULT_PANEL_ORDER.map((key) => [key, PANEL_PAGE_SIZE]));
}

function getPanelRowsForExport(panelKey) {
  const filtered = buildFilteredData();
  const mapping = {
    campaigns: summarize(filtered.brand_display, 'campaign'),
    ad_groups: summarize(filtered.search_term, 'ad_group'),
    advertised_sku: summarize(filtered.advertised_product, 'advertised_sku'),
    advertised_sku_lookup: state.lookup.advertised_sku.rows,
    search_terms: summarize(filtered.search_term, 'search_term'),
    search_term_lookup: state.lookup.search_term.rows,
    targeted_keywords: summarize(filtered.search_term, 'targeting'),
    targeted_keyword_lookup: state.lookup.targeting.rows,
    targeted_asins: summarize(filtered.search_term, 'targeting_asin'),
    advertised_asins: summarize(filtered.advertised_product, 'advertised_asin'),
  };
  return (mapping[panelKey] || []).map((row) => ({ Name: row.name, Spend: row.spend, Sales: row.sales, ACOS: row.acos, ROAS: row.roas }));
}

document.addEventListener('click', async (event) => {
  const actionEl = event.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === 'set-chart-metric') {
    state.chartMetric = actionEl.dataset.value;
    render();
  }
  if (action === 'reset-filters') {
    state.filters = createEmptyFilters();
    state.searchQuery = '';
    resetPanelVisibleCounts();
    render();
  }
  if (action === 'clear-chip') {
    const { key, value } = actionEl.dataset;
    state.filters[key] = state.filters[key].filter((item) => keyify(item) !== keyify(value));
    resetPanelVisibleCounts();
    render();
  }
  if (action === 'apply-suggestion') {
    const { key, value } = actionEl.dataset;
    state.filters[key] = [value];
    state.searchQuery = '';
    resetPanelVisibleCounts();
    render();
  }
  if (action === 'table-row-click') {
    const filterKey = actionEl.dataset.filterKey;
    const lookupKey = actionEl.dataset.lookupKey;
    const value = actionEl.dataset.value;
    if (lookupKey) {
      updateLookup(lookupKey, value);
      return;
    }
    if (filterKey) {
      state.filters[filterKey] = [value];
      resetPanelVisibleCounts();
      render();
    }
  }
  if (action === 'build-custom') {
    buildCustomOutput();
    render();
  }
  if (action === 'export-custom') {
    exportCurrentCustom();
  }
  if (action === 'export-panel') {
    const panel = actionEl.dataset.panel;
    exportRowsToXlsx(`${panel}.xlsx`, getPanelRowsForExport(panel));
  }
  if (action === 'export-summary') {
    const filtered = buildFilteredData();
    const rows = summarize(filtered.brand_display, 'campaign').map((row) => ({ Campaign: row.name, Spend: row.spend, Sales: row.sales, ACOS: row.acos, ROAS: row.roas }));
    exportRowsToXlsx('dashboard_summary.xlsx', rows);
  }
  if (action === 'reload-data') {
    await init(true);
  }
  if (action === 'reset-layout') {
    state.workspaceOrder = [...DEFAULT_PANEL_ORDER];
    render();
  }
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (target.matches('[data-action="set-filter"]')) {
    const key = target.dataset.key;
    state.filters[key] = target.value ? [target.value] : [];
    resetPanelVisibleCounts();
    render();
  }
  if (target.matches('[data-action="custom-single"]')) {
    if (target.dataset.key === 'custom-report') state.custom.report = target.value;
    if (target.dataset.key === 'custom-mode') state.custom.mode = target.value;
    buildCustomOutput();
    render();
  }
  if (target.matches('[data-action="custom-multi"]')) {
    const key = target.dataset.key;
    const value = target.value;
    const map = { 'custom-rows': 'rows', 'custom-columns': 'columns', 'custom-values': 'values' };
    const bucket = map[key];
    const arr = new Set(state.custom[bucket]);
    if (target.checked) arr.add(value); else arr.delete(value);
    state.custom[bucket] = [...arr];
    buildCustomOutput();
    render();
  }
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (target.id === 'global-search') {
    state.searchQuery = target.value;
    render();
  }
});

async function init(force = false) {
  try {
    state.loaded = false;
    state.error = '';
    render();
    state.manifest = await loadManifest();
    const nextData = {};
    for (const reportKey of Object.keys(REPORT_META)) {
      if (!state.manifest[reportKey]) {
        nextData[reportKey] = [];
        continue;
      }
      nextData[reportKey] = await loadDataFile(state.manifest[reportKey], reportKey);
    }
    state.data = nextData;
    state.loaded = true;
    buildCustomOutput();
    render();
  } catch (error) {
    state.error = error?.message || 'Could not load data files';
    state.loaded = true;
    render();
  }
}

init();
