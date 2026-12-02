/* ===== 消息：会话列表 ===== */
window.Pages = window.Pages || {};

Pages.messages = (() => {
  function counterpart(b) {
    return b.openid === state.me.openid ? (b.helperName || '帮忙方') : b.nickname;
  }

  async function render() {
    const view = document.getElementById('view');
    view.innerHTML = `<div class="layout"><div class="col-left"><div class="card" id="conv-card"><h3>我的对接会话</h3><div id="conv-list"></div></div></div></div>`;
    if (!state.me) { document.getElementById('conv-list').innerHTML = `<div class="empty">登录状态不可用</div>`; return; }
    const res = await apiGet('/bottle/conversations?' + qs({ openid: state.me.openid }));
    const list = document.getElementById('conv-list');
    if (!res.success) { list.innerHTML = `<div class="empty">加载失败</div>`; return; }
    if (!res.data.length) {
      list.innerHTML = `<div class="empty"><div class="icon">💬</div>还没有对接会话，去广场捞一只瓶子吧</div>`;
      return;
    }
    list.innerHTML = res.data.map(b => `
      <div class="conv-item" data-id="${b._id}">
        <div class="conv-avatar">🤝</div>
        <div class="conv-main">
          <div class="conv-top">
            <span class="conv-name">${esc(counterpart(b))}</span>
            <span class="conv-time">${fmtTime(b.lastTime)}</span>
          </div>
          <div class="conv-last">${esc(b.lastMessage || '开始对接吧')}</div>
        </div>
        <span class="status-tag ${b.status}">${b.status === 'helped' ? '已完成' : '对接中'}</span>
      </div>`).join('');
    list.querySelectorAll('.conv-item').forEach(it => {
      it.onclick = () => navigate('#/chat/' + it.dataset.id);
    });
  }

  return { render };
})();
