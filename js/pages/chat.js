/* ===== 聊天：一对一对接会话 ===== */
window.Pages = window.Pages || {};

Pages.chat = (() => {
  let current = null;
  let timer = null;

  function counterpart(b) {
    return b.openid === state.me.openid ? (b.helperName || '帮忙方') : b.nickname;
  }

  function helpedParty(b) {
    return b.bottleType === 'help' ? b.openid : b.pickedBy;
  }

  function renderMessages(b) {
    const box = document.getElementById('chat-box');
    if (!box) return;
    if (!b.chat.length) {
      box.innerHTML = `<div class="empty">打个招呼，开始对接吧</div>`;
      return;
    }
    box.innerHTML = b.chat.map(m => {
      const me = m.from === state.me.openid;
      return `
        <div class="msg ${me ? 'me' : 'other'}">
          <div class="msg-bubble">${esc(m.content)}</div>
          <div class="msg-time">${esc(m.name)} · ${fmtTime(m.time)}</div>
        </div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  async function load(id) {
    const res = await apiGet('/bottle/byid?' + qs({ bottleId: id }));
    if (!res.success) { toast(res.message); return; }
    current = res.data;
    renderMessages(current);
    renderHead();
  }

  function renderHead() {
    const b = current;
    const head = document.getElementById('chat-head');
    const confirmBar = document.getElementById('confirm-bar');
    if (!head) return;
    const canConfirm = b.status === 'helping' && helpedParty(b) === state.me.openid;
    head.innerHTML = `
      <span class="back" id="btn-back">← 返回</span>
      <div>
        <div class="conv-name">${esc(counterpart(b))}</div>
        <div class="conv-last">${b.bottleType === 'help' ? '需求对接中' : '援手对接中'}</div>
      </div>
      <span class="status-tag ${b.status}">${b.status === 'helped' ? '已完成' : '对接中'}</span>
      <span class="back" id="btn-report" style="margin-left:12px;color:#c0392b">举报</span>`;
    document.getElementById('btn-back').onclick = () => navigate('#/messages');
    document.getElementById('btn-report').onclick = reportBottle;
    if (confirmBar) {
      confirmBar.innerHTML = canConfirm
        ? `<button class="btn block" id="btn-confirm">对接已完成，确认收尾</button>`
        : b.status === 'helped'
          ? `<div class="empty" style="padding:16px">本次对接已完成，感谢彼此的善意 🤝</div>`
          : '';
      const btn = document.getElementById('btn-confirm');
      if (btn) btn.onclick = confirmHelp;
    }
  }

  async function send() {
    const ta = document.getElementById('chat-input-area');
    const content = ta.value.trim();
    if (!content || !current) return;
    const res = await apiPost('/bottle/chat', {
      openid: state.me.openid, name: state.me.nickname, bottleId: current._id, content
    });
    if (!res.success) return toast(res.message);
    ta.value = '';
    load(current._id);
  }

  async function confirmHelp() {
    const res = await apiPost('/bottle/confirm', { confirmOpenid: state.me.openid, bottleId: current._id });
    if (!res.success) return toast(res.message);
    toast(res.message || '已确认对接');
    load(current._id);
  }

  async function reportBottle() {
    if (!current) return;
    const reasons = ['骚扰或辱骂', '发布违规信息', '留站外联系方式', '疑似诈骗', '其他'];
    const pick = prompt('请选择举报原因（输入序号）：\n' + reasons.map((r, i) => `${i + 1}. ${r}`).join('\n'));
    const idx = parseInt(pick, 10) - 1;
    if (isNaN(idx) || idx < 0) return;
    const detail = prompt('补充说明（可选，200 字以内）：') || '';
    const res = await apiPost('/report', {
      openid: state.me.openid, targetType: 'bottle', targetId: current._id,
      reason: reasons[idx], detail
    });
    toast(res.success ? (res.message || '举报已提交') : res.message);
  }

  function render(id) {
    if (timer) clearInterval(timer);
    const view = document.getElementById('view');
    view.innerHTML = `
      <div class="chat-wrap">
        <div class="chat-head" id="chat-head"></div>
        <div class="chat-box" id="chat-box"></div>
        <div class="chat-input">
          <textarea id="chat-input-area" rows="2" placeholder="输入消息…"></textarea>
          <button class="btn" id="btn-send">发送</button>
        </div>
        <div id="confirm-bar" style="margin-top:14px"></div>
      </div>`;
    document.getElementById('btn-send').onclick = send;
    document.getElementById('chat-input-area').addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.ctrlKey) send();
    });
    load(id);
    timer = setInterval(() => current && load(current._id), 4000);
  }

  return { render };
})();
