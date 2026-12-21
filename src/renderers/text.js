import { debounce } from '../utils.js';

export function renderTextPreview({ buffer, container, options }) {
  const lineLimit = options.initialTextLines ?? 2000;
  const text = new TextDecoder('utf-8').decode(buffer);
  const allLines = text.split(/\r?\n/);
  let searchTerm = '';
  let showAll = false;

  container.innerHTML = `
    <div class="ql-root">
      <div class="ql-statusbar">
        <span data-ql="stats"></span>
        <input data-ql="search" class="ql-search" placeholder="Filter lines..." />
      </div>
      <div class="ql-scroll"><pre data-ql="pre" class="ql-txt-view"></pre></div>
      <div data-ql="truncation" class="ql-truncation-bar" style="display:none"></div>
    </div>
  `;

  const statsEl = container.querySelector('[data-ql="stats"]');
  const searchEl = container.querySelector('[data-ql="search"]');
  const preEl = container.querySelector('[data-ql="pre"]');
  const truncEl = container.querySelector('[data-ql="truncation"]');

  function paint() {
    const query = searchTerm.trim().toLowerCase();
    const matched = query
      ? allLines.filter((line) => line.toLowerCase().includes(query))
      : allLines;
    statsEl.textContent = `${matched.length.toLocaleString()} lines · ${text.length.toLocaleString()} chars`;
    const visible = showAll ? matched : matched.slice(0, lineLimit);
    preEl.textContent = visible.join('\n');

    if (!showAll && matched.length > lineLimit) {
      truncEl.style.display = 'flex';
      truncEl.innerHTML = `
        <span>Showing first ${lineLimit.toLocaleString()} of ${matched.length.toLocaleString()} lines.</span>
        <button type="button" data-ql="load-all" class="ql-btn">Load all ${matched.length.toLocaleString()} lines</button>
      `;
      truncEl.querySelector('[data-ql="load-all"]').onclick = () => {
        showAll = true;
        paint();
      };
    } else {
      truncEl.style.display = 'none';
    }
  }

  searchEl.oninput = debounce((e) => {
    searchTerm = e.target.value;
    paint();
  }, 150);

  paint();

  return { details: `${allLines.length.toLocaleString()} lines` };
}
