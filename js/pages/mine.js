/* ===== 我的：资料 / 积分抽奖 / 瓶子记录 ===== */
window.Pages = window.Pages || {};

Pages.mine = (() => {
  let tab = 'mine';

  async function refreshMe() {
    if (!state.me) return;
    const res = await apiGet('/user/byopenid?' + qs({ openid: state.me.openid }));
    if (res.success) state.me = res.data;
  }

  async function lottery() {
    const res = await apiPost('/points/draw', { openid: state.me.openid });
    if (!res.success) return toast(res.message);
    toast(`抽奖成功，获得 ${res.data.prize} 积分`);
    await refreshMe();
    renderStats();
  }

  function renderStats() {
    const m = state.me || {};
    const el = document.getElementById('stats-card');
    if (!el) return;
    el.innerHTML = `
      <div class="stat-row">
        <div class="stat"><div class="num">${m.points || 0}</div><div class="lbl">积分</div></div>
        <div class="stat"><div class="num">${m.drawChance || 0}</div><div class="lbl">抽奖机会</div></div>
      </div>
      <button class="btn block" id="btn-lottery" ${(m.drawChance || 0) <= 0 ? 'disabled' : ''} style="margin-top:16px">积分抽奖</button>
      <p style="font-size:12px;color:var(--muted,#888);line-height:1.6;margin-top:12px">积分仅为站内虚拟成长值，不可充值、不可兑换现金或实物，不具备现金价值；抽奖机会仅由完成一次对接获得。</p>`;
    document.getElementById('btn-lottery').onclick = lottery;
  }

  function bottleRow(b) {
    const isHelp = b.bottleType === 'help';
    const statusText = { drifting: '漂流中', helping: '对接中', helped: '已完成' }[b.status];
    const body = tab === 'picked'
      ? '<div class="bottle-content content-mask">🫙 瓶中纸条尚未开启，进入对接后可见</div>'
      : `<div class="bottle-content">${esc(b.content)}</div>`;
    return `
      <div class="bottle-card" data-id="${b._id}">
        <div class="bottle-top">
          <span class="badge ${isHelp ? 'help' : 'offer'}">${isHelp ? '求帮忙' : '能帮忙'}</span>
          <span class="badge cat">${esc(b.category)}</span>
          <span class="bottle-author">${statusText}</span>
        </div>
        ${body}
        <div class="bottle-meta">
          <span>🌊 ${esc(b.waterName)} · 漂至 ${esc(b._drift.region)}</span>
          <span>🕐 ${fmtTime(b.createTime)}</span>
        </div>
      </div>`;
  }

  async function loadList() {
    const box = document.getElementById('mine-list');
    if (!state.me) { box.innerHTML = `<div class="empty">登录状态不可用</div>`; return; }
    const res = tab === 'mine'
      ? await apiGet('/bottle/mine?' + qs({ openid: state.me.openid }))
      : await apiGet('/bottle/picked?' + qs({ openid: state.me.openid }));
    if (!res.success) { box.innerHTML = `<div class="empty">加载失败</div>`; return; }
    if (!res.data.length) {
      box.innerHTML = `<div class="empty"><div class="icon">📦</div>暂无记录</div>`;
      return;
    }
    box.innerHTML = res.data.map(bottleRow).join('');
    box.querySelectorAll('.bottle-card').forEach(card => {
      card.onclick = () => {
        const b = res.data.find(x => x._id === card.dataset.id);
        if (b.status === 'helping' || b.status === 'helped') navigate('#/chat/' + b._id);
        else toast('瓶子仍在漂流中');
      };
    });
  }

  function render() {
    const m = state.me || {};
    const view = document.getElementById('view');
    view.innerHTML = `
      <div class="layout">
        <div class="col-left">
          <div class="card">
            <h3>个人资料</h3>
            <div class="field">
              <label>昵称</label>
              <input id="f-nickname" value="${esc(m.nickname)}" />
            </div>
            <div class="field">
              <label>所在省份（按 IP 自动定位，不可更改）</label>
              <input id="f-province" value="${esc(m.province || state.region.province)}" readonly />
            </div>
            <button class="btn" id="btn-save">保存资料</button>
          </div>
          <div class="card">
            <div class="mine-tabs">
              <button data-tab="mine" class="${tab === 'mine' ? 'on' : ''}">我发布的</button>
              <button data-tab="picked" class="${tab === 'picked' ? 'on' : ''}">我捞到的</button>
            </div>
            <div id="mine-list"></div>
          </div>
        </div>
        <div class="col-right">
          <div class="card" id="stats-card"></div>
          <div class="card" id="rules-card">
            <h3 class="collapse-toggle">
              <span>规则与协议</span>
              <span class="chevron">▾</span>
            </h3>
            <div class="collapse-body">
              <div class="doc-links">
                <a class="doc-link" href="#/docs/agreement">用户协议</a>
                <a class="doc-link" href="#/docs/privacy">隐私政策</a>
                <a class="doc-link" href="#/docs/community">社区公约</a>
              </div>
            </div>
          </div>
          <div class="card" id="account-card">
            <h3>账号管理</h3>
            <button class="btn" id="btn-delete" style="color:#c0392b;border-color:#c0392b;background:transparent">注销账号</button>
            <p style="font-size:12px;color:var(--muted,#888);line-height:1.6;margin-top:10px">注销后本人资料、发布记录与登录会话将被删除，操作不可恢复。</p>
          </div>
        </div>
      </div>`;

    renderStats();
    loadList();
    bindCollapse('rules-card', 'yz_rules_collapsed');

    document.getElementById('btn-save').onclick = async () => {
      const nickname = document.getElementById('f-nickname').value.trim();
      const res = await apiPost('/user/update', { openid: state.me.openid, nickname });
      if (res.success) {
        state.me = res.data;
        toast('资料已保存');
      } else toast(res.message);
    };

    document.querySelectorAll('.mine-tabs button').forEach(btn => {
      btn.onclick = () => { tab = btn.dataset.tab; render(); };
    });

    document.getElementById('btn-delete').onclick = async () => {
      const c1 = confirm('确定要注销账号吗？本人资料、发布记录将被删除，且不可恢复。');
      if (!c1) return;
      const c2 = confirm('再次确认：注销后无法找回，是否继续？');
      if (!c2) return;
      const res = await apiPost('/user/delete', { openid: state.me.openid });
      if (res.success) {
        localStorage.removeItem('yz_token');
        localStorage.removeItem('yz_openid');
        location.reload();
      } else toast(res.message);
    };
  }

  return { render };
})();
