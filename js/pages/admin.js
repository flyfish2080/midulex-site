/* ===== 管理后台：用户 / 漂流瓶 / 举报队列 ===== */
window.Pages = window.Pages || {};

Pages.admin = (() => {
  let secret = sessionStorage.getItem('yz_admin_secret') || '';
  let activeTab = 'users';

  // 后台请求：携带管理员密钥头，不走普通登录态
  async function adminRequest(method, path, body) {
    const opt = { method, headers: { 'x-admin-secret': secret } };
    if (body) {
      opt.headers['Content-Type'] = 'application/json; charset=utf-8';
      opt.body = JSON.stringify(body);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    opt.signal = ctrl.signal;
    try {
      const r = await fetch(apiUrl(path), opt);
      return await r.json().catch(() => ({ success: false, message: '网络异常' }));
    } catch (e) {
      return { success: false, message: '网络异常' };
    } finally { clearTimeout(timer); }
  }

  const statusUser = s => s === 'banned' ? '已封禁' : '正常';
  const statusBottle = s => ({ drifting: '漂流中', helping: '对接中', helped: '已完成' })[s] || s;
  const statusReport = s => ({ open: '待处理', resolved: '已处理', rejected: '已驳回' })[s] || s;

  async function verify() {
    const res = await adminRequest('GET', '/admin/users');
    if (res.success) {
      sessionStorage.setItem('yz_admin_secret', secret);
      return true;
    }
    secret = '';
    sessionStorage.removeItem('yz_admin_secret');
    toast(res.message || '密钥无效');
    return false;
  }

  // ---------- 列表行 ----------
  function usersRow(u) {
    const banBtn = u.status === 'banned'
      ? `<button class="btn" data-act="unban" data-openid="${esc(u.openid)}">解封</button>`
      : `<button class="btn" data-act="ban" data-openid="${esc(u.openid)}" style="color:#c0392b;border-color:#c0392b;background:transparent">封禁</button>`;
    return `
      <div class="bottle-card">
        <div class="bottle-top">
          <span class="badge ${u.status === 'banned' ? 'offer' : 'help'}">${esc(u.nickname)}</span>
          <span class="badge cat">${statusUser(u.status)}</span>
          <span class="bottle-author">瓶 ${u.bottleCount || 0} · 抽奖 ${u.drawChance || 0}</span>
        </div>
        <div class="bottle-meta"><span>🆔 ${esc(u.openid)}</span><span>⭐ ${u.points || 0} 积分</span></div>
        <div class="modal-actions" style="margin-top:10px">${banBtn}</div>
      </div>`;
  }

  function bottlesRow(b) {
    const isHelp = b.bottleType === 'help';
    return `
      <div class="bottle-card">
        <div class="bottle-top">
          <span class="badge ${isHelp ? 'help' : 'offer'}">${isHelp ? '求帮忙' : '能帮忙'}</span>
          <span class="badge cat">${esc(b.category)}</span>
          <span class="bottle-author">${statusBottle(b.status)}</span>
        </div>
        <div class="bottle-content">${esc(b.content)}</div>
        <div class="bottle-meta">
          <span>📍 ${esc(b.province || '')}${b.city ? ' · ' + esc(b.city) : ''}</span>
          <span>🕐 ${fmtTime(b.createTime)}</span>
        </div>
        <div class="modal-actions" style="margin-top:10px">
          <button class="btn" data-act="remove-bottle" data-id="${esc(b._id)}" style="color:#c0392b;border-color:#c0392b;background:transparent">删除瓶子</button>
        </div>
      </div>`;
  }

  function reportsRow(r) {
    const typeText = ({ bottle: '漂流瓶', user: '用户', chat: '聊天' })[r.targetType] || r.targetType;
    const actions = r.status === 'open'
      ? `<div class="modal-actions" style="margin-top:10px">
          <button class="btn" data-act="resolve" data-id="${esc(r._id)}">标记已处理</button>
          <button class="btn" data-act="reject" data-id="${esc(r._id)}" style="color:#888;border-color:#888;background:transparent">驳回</button>
        </div>`
      : '';
    return `
      <div class="bottle-card">
        <div class="bottle-top">
          <span class="badge offer">${typeText}</span>
          <span class="badge cat">${statusReport(r.status)}</span>
          <span class="bottle-author">🕐 ${fmtTime(r.createTime)}</span>
        </div>
        <div class="bottle-content">原因：${esc(r.reason)}</div>
        ${r.detail ? `<div class="bottle-content">详情：${esc(r.detail)}</div>` : ''}
        <div class="bottle-meta"><span>举报对象：${esc(r.targetId)}</span><span>举报人：${esc(r.reporterOpenid)}</span></div>
        ${actions}
      </div>`;
  }

  function failAuth(res) {
    toast(res.message || '无权操作');
    secret = '';
    sessionStorage.removeItem('yz_admin_secret');
    renderLogin();
  }

  async function loadList() {
    const box = document.getElementById('admin-list');
    if (!box) return;
    box.innerHTML = `<div class="empty">加载中…</div>`;
    let res, html;
    if (activeTab === 'users') {
      res = await adminRequest('GET', '/admin/users');
      if (!res.success) return failAuth(res);
      html = res.data.length ? res.data.map(usersRow).join('') : '<div class="empty"><div class="icon">👤</div>暂无用户</div>';
    } else if (activeTab === 'bottles') {
      res = await adminRequest('GET', '/admin/bottles');
      if (!res.success) return failAuth(res);
      html = res.data.length ? res.data.map(bottlesRow).join('') : '<div class="empty"><div class="icon">🫙</div>暂无漂流瓶</div>';
    } else {
      res = await adminRequest('GET', '/admin/reports');
      if (!res.success) return failAuth(res);
      html = res.data.length ? res.data.map(reportsRow).join('') : '<div class="empty"><div class="icon">✅</div>暂无举报</div>';
    }
    box.innerHTML = html;
    bindRowActions(box);
  }

  function afterAction(res) {
    if (res.success) { toast('操作成功'); loadList(); }
    else toast(res.message || '操作失败');
  }

  function bindRowActions(box) {
    box.querySelectorAll('button[data-act]').forEach(btn => {
      btn.onclick = async () => {
        const act = btn.dataset.act;
        if (act === 'ban') {
          if (!confirm('确定封禁该用户？其登录会话将立即失效。')) return;
          afterAction(await adminRequest('POST', '/admin/ban', { openid: btn.dataset.openid }));
        } else if (act === 'unban') {
          afterAction(await adminRequest('POST', '/admin/unban', { openid: btn.dataset.openid }));
        } else if (act === 'remove-bottle') {
          if (!confirm('确定删除该漂流瓶？删除后不可恢复。')) return;
          afterAction(await adminRequest('POST', '/admin/bottle/remove', { bottleId: btn.dataset.id }));
        } else if (act === 'resolve' || act === 'reject') {
          const status = act === 'resolve' ? 'resolved' : 'rejected';
          afterAction(await adminRequest('POST', '/admin/report/resolve', { reportId: btn.dataset.id, status }));
        }
      };
    });
  }

  function renderLogin() {
    const view = document.getElementById('view');
    view.innerHTML = `
      <div class="layout">
        <div class="col-left">
          <div class="card">
            <h3>管理后台</h3>
            <p style="font-size:13px;color:var(--muted,#888);line-height:1.6;margin:8px 0 16px">请输入管理员密钥进入后台。密钥仅保存在当前浏览器会话中，不写入本地长期存储。</p>
            <div class="field">
              <label>管理员密钥</label>
              <input id="admin-secret" type="password" placeholder="输入 ADMIN_SECRET" />
            </div>
            <button class="btn block" id="btn-admin-login">进入后台</button>
          </div>
        </div>
      </div>`;
    document.getElementById('btn-admin-login').onclick = async () => {
      secret = document.getElementById('admin-secret').value.trim();
      if (!secret) return toast('请输入密钥');
      if (await verify()) renderAdmin();
    };
    document.getElementById('admin-secret').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-admin-login').click();
    });
  }

  function renderAdmin() {
    const view = document.getElementById('view');
    view.innerHTML = `
      <div class="layout">
        <div class="col-left">
          <div class="card">
            <div class="mine-tabs">
              <button data-tab="users" class="${activeTab === 'users' ? 'on' : ''}">用户</button>
              <button data-tab="bottles" class="${activeTab === 'bottles' ? 'on' : ''}">漂流瓶</button>
              <button data-tab="reports" class="${activeTab === 'reports' ? 'on' : ''}">举报队列</button>
            </div>
            <div id="admin-list"></div>
          </div>
        </div>
        <div class="col-right">
          <div class="card">
            <h3>后台说明</h3>
            <p style="font-size:12px;color:var(--muted,#888);line-height:1.7">在此查看站内用户、漂流瓶与举报线索，可执行封禁 / 解封、删除违规瓶、处置举报等操作。操作仅限管理员，请勿泄露密钥。</p>
            <button class="btn" id="btn-admin-logout" style="margin-top:12px;color:#888;border-color:#888;background:transparent">退出后台</button>
          </div>
        </div>
      </div>`;
    document.querySelectorAll('.mine-tabs button').forEach(btn => {
      btn.onclick = () => { activeTab = btn.dataset.tab; renderAdmin(); loadList(); };
    });
    document.getElementById('btn-admin-logout').onclick = () => {
      secret = '';
      sessionStorage.removeItem('yz_admin_secret');
      renderLogin();
    };
    loadList();
  }

  function render() {
    if (!secret) { renderLogin(); return; }
    renderAdmin();
  }

  return { render };
})();
