import { debounce, escapeHtml, loadScriptOnce } from '../utils.js';

export async function renderSpreadsheetPreview({
  buffer,
  container,
  options,
  isCurrent,
}) {
  const rowLimit = options.initialRowLimit ?? 300;
  let xlsxLib = options.parsers?.xlsx || (typeof window !== 'undefined' ? window.XLSX : null);

  if (!xlsxLib && options.vendorBaseUrl) {
    const base = options.vendorBaseUrl.replace(/\/+$/, '');
    await loadScriptOnce(`${base}/xlsx.full.min.js`);
    xlsxLib = typeof window !== 'undefined' ? window.XLSX : null;
  }

  if (!xlsxLib) {
    try {
      const mod = await import('xlsx');
      xlsxLib = mod?.read ? mod : mod?.default || null;
    } catch {
      xlsxLib = null;
    }
  }

  if (!xlsxLib) {
    throw new Error(
      'SheetJS parser not found. Pass options.parsers.xlsx or configure options.vendorBaseUrl.'
    );
  }

  if (!isCurrent()) return null;

  const workbook = xlsxLib.read(buffer, { type: 'array' });
  if (!isCurrent()) return null;

  let activeSheet = workbook.SheetNames[0] || '';
  let searchTerm = '';
  let showAll = false;

  container.innerHTML = `
    <div class="ql-root">
      <div class="ql-statusbar">
        <div class="ql-sheet-tabs" data-ql="tabs"></div>
        <div class="ql-controls">
          <span data-ql="stats"></span>
          <input data-ql="search" class="ql-search" placeholder="Filter rows..." />
        </div>
      </div>
      <div class="ql-scroll" data-ql="scroll"></div>
      <div data-ql="truncation" class="ql-truncation-bar" style="display:none"></div>
    </div>
  `;

  const tabsEl = container.querySelector('[data-ql="tabs"]');
  const statsEl = container.querySelector('[data-ql="stats"]');
  const searchEl = container.querySelector('[data-ql="search"]');
  const scrollEl = container.querySelector('[data-ql="scroll"]');
  const truncEl = container.querySelector('[data-ql="truncation"]');

  function paintTabs() {
    tabsEl.innerHTML = '';
    for (const sheetName of workbook.SheetNames) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ql-sheet-tab${sheetName === activeSheet ? ' active' : ''}`;
      btn.textContent = sheetName;
      btn.onclick = () => {
        activeSheet = sheetName;
        showAll = false;
        paintTabs();
        paintTable();
      };
      tabsEl.appendChild(btn);
    }
  }

  function paintTable() {
    const sheet = workbook.Sheets[activeSheet];
    const allRows = sheet
      ? xlsxLib.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false })
      : [];
    const maxCols = allRows.reduce((max, row) => Math.max(max, row.length), 0);
    const query = searchTerm.trim().toLowerCase();
    const filtered = query
      ? allRows.filter((row) =>
          row.some((cell) => String(cell ?? '').toLowerCase().includes(query))
        )
      : allRows;

    statsEl.textContent = `${filtered.length.toLocaleString()} rows × ${maxCols} cols`;

    if (filtered.length === 0) {
      scrollEl.innerHTML = `<div class="ql-center">No matching rows in "${escapeHtml(activeSheet)}".</div>`;
      truncEl.style.display = 'none';
      return;
    }

    const visible = showAll ? filtered : filtered.slice(0, rowLimit);
    const headerRow = visible[0] || [];
    const bodyRows = visible.slice(1);

    let html = '<table class="ql-table"><thead><tr><th class="ql-row-num">#</th>';
    for (let c = 0; c < maxCols; c++) {
      const label = String(headerRow[c] ?? '') || `Col ${c + 1}`;
      html += `<th title="${escapeHtml(label)}">${escapeHtml(label)}</th>`;
    }
    html += '</tr></thead><tbody>';

    for (let r = 0; r < bodyRows.length; r++) {
      const row = bodyRows[r];
      html += `<tr><td class="ql-row-num">${r + 2}</td>`;
      for (let c = 0; c < maxCols; c++) {
        const val = String(row[c] ?? '');
        html += `<td title="${escapeHtml(val)}">${escapeHtml(val)}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    scrollEl.innerHTML = html;

    if (!showAll && filtered.length > rowLimit) {
      truncEl.style.display = 'flex';
      truncEl.innerHTML = `
        <span>Showing first ${rowLimit.toLocaleString()} of ${filtered.length.toLocaleString()} rows for instant preview.</span>
        <button type="button" data-ql="load-all" class="ql-btn">Load all ${filtered.length.toLocaleString()} rows</button>
      `;
      truncEl.querySelector('[data-ql="load-all"]').onclick = () => {
        showAll = true;
        paintTable();
      };
    } else {
      truncEl.style.display = 'none';
    }
  }

  searchEl.oninput = debounce((e) => {
    searchTerm = e.target.value;
    paintTable();
  }, 150);

  paintTabs();
  paintTable();

  return { details: `${workbook.SheetNames.length} sheet(s)` };
}
