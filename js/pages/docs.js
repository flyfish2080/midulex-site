/* ===== 文档：用户协议 / 隐私政策 / 社区公约 ===== */
window.Pages = window.Pages || {};

Pages.docs = (() => {
  const DOCS = {
    agreement: { title: '用户协议', file: '用户协议.md' },
    privacy: { title: '隐私政策', file: '隐私政策.md' },
    community: { title: '社区公约', file: '社区公约.md' }
  };

  function inline(text) {
    return esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  function renderMarkdown(md) {
    const lines = md.split(/\r?\n/);
    let html = '', i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      const head = line.match(/^(#{1,3})\s+(.*)/);
      if (head) {
        const lvl = head[1].length;
        html += `<h${lvl}>${inline(head[2])}</h${lvl}>`;
        i++; continue;
      }

      const quote = line.match(/^>\s?(.*)/);
      if (quote) {
        html += `<blockquote>${inline(quote[1])}</blockquote>`;
        i++; continue;
      }

      if (line.trim().startsWith('|')) {
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(lines[i].trim()); i++;
        }
        const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
        const body = rows.filter(r => !/^\|[\s:-]+\|?$/.test(r));
        html += '<table class="doc-table">' + body.map((r, idx) => {
          const tag = idx === 0 ? 'th' : 'td';
          return '<tr>' + cells(r).map(c => `<${tag}>${c}</${tag}>`).join('') + '</tr>';
        }).join('') + '</table>';
        continue;
      }

      if (/^[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^[-*]\s+/, '')); i++;
        }
        html += '<ul>' + items.map(t => `<li>${inline(t)}</li>`).join('') + '</ul>';
        continue;
      }

      if (/^\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\d+\.\s+/, '')); i++;
        }
        html += '<ol>' + items.map(t => `<li>${inline(t)}</li>`).join('') + '</ol>';
        continue;
      }

      const para = [line.trim()];
      i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>\s|[-*]\s|\d+\.\s|\|)/.test(lines[i])) {
        para.push(lines[i].trim()); i++;
      }
      html += `<p>${inline(para.join(' '))}</p>`;
    }
    return html;
  }

  async function render(key) {
    const doc = DOCS[key] || DOCS.agreement;
    const view = document.getElementById('view');
    view.innerHTML = `
      <div class="chat-wrap">
        <div class="chat-head">
          <span class="back" id="doc-back">← 返回</span>
          <div><div class="conv-name">${doc.title}</div></div>
        </div>
        <div class="card" id="doc-body"><div class="empty">加载中…</div></div>
      </div>`;
    document.getElementById('doc-back').onclick = () => navigate('#/mine');

    try {
      const res = await fetch(BASE_PREFIX + '/docs/' + encodeURIComponent(doc.file));
      const md = await res.text();
      document.getElementById('doc-body').innerHTML = renderMarkdown(md);
    } catch (e) {
      document.getElementById('doc-body').innerHTML = '<div class="empty">文档加载失败</div>';
    }
  }

  return { render };
})();
