/* ===== 首页：漂流广场 ===== */
window.Pages = window.Pages || {};

Pages.home = (() => {
  let stats = null;
  let forecast = [];
  const MAX_BOTTLES = 12; // 水面最多展示瓶数，超出按比例缩减
  const POLL_INTERVAL = 20000; // 首页定时刷新水域统计，模拟瓶子持续漂动
  let pollTimer = null;

  // 静态演示兜底：后端接口不可用时，用以下示例瓶填充水面与预告列表（仅展示，不可真实对接）
  const DEMO_STATS = { total: 12, help: 6, offer: 6, arrived: 5, approaching: 7 };
  const DEMO_FORECAST = [
    { bottleType: 'help', category: '生活帮助', currentRegion: '九江 · 浔阳区', waterName: '长江', arrived: true, etaMin: 0, arriveTime: Date.now() - 12 * 60000 },
    { bottleType: 'offer', category: '技能交换', currentRegion: '南昌 · 东湖区', waterName: '赣江', arrived: false, etaMin: 18, arriveTime: Date.now() + 18 * 60000 },
    { bottleType: 'help', category: '学习辅导', currentRegion: '武汉 · 武昌区', waterName: '长江', arrived: false, etaMin: 35, arriveTime: Date.now() + 35 * 60000 },
    { bottleType: 'offer', category: '生活帮助', currentRegion: '广州 · 天河区', waterName: '珠江', arrived: true, etaMin: 0, arriveTime: Date.now() - 8 * 60000 },
    { bottleType: 'help', category: '陪伴倾听', currentRegion: '长沙 · 岳麓区', waterName: '湘江', arrived: false, etaMin: 52, arriveTime: Date.now() + 52 * 60000 },
    { bottleType: 'offer', category: '物资借用', currentRegion: '南京 · 鼓楼区', waterName: '长江', arrived: true, etaMin: 0, arriveTime: Date.now() - 20 * 60000 }
  ];

  // 演示捞瓶池：无后端时，点击“捞一只”随机弹出其中一条（仅演示，不与他人互通）
  const DEMO_POOL = [
    { bottleType: 'help', category: '生活帮助', nickname: '浔阳过客', province: '江西', city: '九江', region: '浔阳区', waterName: '长江', content: '家里灯泡坏了想换，登高不太方便，有住附近的朋友能搭把手吗？', _drift: { flow: '自西向东', velocity: '中速', region: '浔阳区江面' } },
    { bottleType: 'help', category: '学习辅导', nickname: '东湖家长', province: '江西', city: '南昌', region: '东湖区', waterName: '赣江', content: '孩子上初二，数学几何题卡壳，想请教讲题思路，周末有空均可。', _drift: { flow: '自南向北', velocity: '平缓', region: '东湖沿岸' } },
    { bottleType: 'help', category: '物资借用', nickname: '武昌搬家人', province: '湖北', city: '武汉', region: '武昌区', waterName: '长江', content: '搬家临时缺一辆小推车，用完当天归还，感谢。', _drift: { flow: '自西向东', velocity: '较快', region: '武昌江面' } },
    { bottleType: 'help', category: '陪伴倾听', nickname: '岳麓晚风', province: '湖南', city: '长沙', region: '岳麓区', waterName: '湘江', content: '最近压力有点大，想找个愿意听我聊聊的人，不评判那种。', _drift: { flow: '自南向北', velocity: '平缓', region: '岳麓山下' } },
    { bottleType: 'help', category: '生活帮助', nickname: '鼓楼收件人', province: '江苏', city: '南京', region: '鼓楼区', waterName: '长江', content: '快递到了但人在单位，想请同小区邻居帮忙代收一下。', _drift: { flow: '自西向东', velocity: '中速', region: '鼓楼河段' } },
    { bottleType: 'offer', category: '技能交换', nickname: '天河修理工', province: '广东', city: '广州', region: '天河区', waterName: '珠江', content: '会修简单家电和水电小毛病，附近有需要可以留言，互相帮忙。', _drift: { flow: '自西向东', velocity: '中速', region: '珠江新城段' } },
    { bottleType: 'offer', category: '学习辅导', nickname: '濂溪学姐', province: '江西', city: '九江', region: '濂溪区', waterName: '长江', content: '英语六级已过，可帮忙练口语、改作文，换你教我做家常菜也行。', _drift: { flow: '自西向东', velocity: '平缓', region: '濂溪河段' } },
    { bottleType: 'offer', category: '生活帮助', nickname: '青云谱热心人', province: '江西', city: '南昌', region: '青云谱区', waterName: '赣江', content: '周末有空，能帮老人教用智能手机、挂号查公交。', _drift: { flow: '自南向北', velocity: '平缓', region: '青云谱沿岸' } },
    { bottleType: 'offer', category: '物资借用', nickname: '江汉邻居', province: '湖北', city: '武汉', region: '江汉区', waterName: '长江', content: '有闲置折叠桌、雨伞可借，附近自取，用完还回即可。', _drift: { flow: '自西向东', velocity: '中速', region: '汉口河段' } },
    { bottleType: 'offer', category: '陪伴倾听', nickname: '玄武夜跑者', province: '江苏', city: '南京', region: '玄武区', waterName: '长江', content: '喜欢散步聊天，晚饭后可陪走一段，听听彼此的烦心事。', _drift: { flow: '自西向东', velocity: '较慢', region: '玄武湖周边' } }
  ];

  // 各背景素材的安全水面范围（占画面百分比：左/右/上/下），瓶子只在该区域内出现，避免漂到岸上
  const WATER_ZONES = {
    default: { l: 12, r: 88, t: 20, b: 92 },
    'river_broad.mp4': { l: 31, r: 71, t: 6, b: 94 },
    'lake_calm.mp4': { l: 4, r: 96, t: 55, b: 96 },
    'sea_wave.mp4': { l: 8, r: 92, t: 22, b: 90 },
    'river_gorge.mp4': { l: 24, r: 45, t: 32, b: 95 },
    'lake_dusk.mp4': { l: 10, r: 94, t: 54, b: 96 },
    'river_muddy.mp4': { l: 8, r: 92, t: 26, b: 95 },
    'river_rapid.mp4': { l: 8, r: 92, t: 24, b: 95 },
    'sea_splash.mp4': { l: 10, r: 90, t: 28, b: 86 },
    'water.mp4': { l: 10, r: 90, t: 18, b: 92 }
  };

  function currentWaterZone() {
    const video = (state.water && state.water.video) || '';
    const file = video.split('/').pop();
    return WATER_ZONES[file] || WATER_ZONES.default;
  }

  function loadForecast() {
    const openid = (state.me && state.me.openid) || '';
    return apiGet('/bottle/forecast?' + qs({ openid, ...state.region }))
      .then(res => {
        if (res.success) { stats = res.data.stats; forecast = res.data.forecast || []; }
        else { stats = DEMO_STATS; forecast = DEMO_FORECAST; }
      });
  }

  function fmtEta(min) {
    if (min <= 0) return '已到达水域';
    if (min < 60) return `约 ${Math.ceil(min)} 分钟后`;
    const h = Math.floor(min / 60), m = Math.round(min % 60);
    return m ? `约 ${h} 小时 ${m} 分后` : `约 ${h} 小时后`;
  }

  function detailModal(b, isDemo = false) {
    const isHelp = b.bottleType === 'help';
    const contentHtml = b.content
      ? `<div class="bottle-content" style="margin:14px 0">${esc(b.content)}</div>`
      : `<div class="bottle-content content-mask" style="margin:14px 0">🫙 瓶中纸条尚未开启，进入对接后可见内容</div>`;
    openModal(`
      <h3>${isHelp ? '需求漂流瓶' : '援手漂流瓶'}</h3>
      <div class="bottle-top">
        <span class="badge ${isHelp ? 'help' : 'offer'}">${isHelp ? '求帮忙' : '能帮忙'}</span>
        <span class="badge cat">${esc(b.category)}</span>
        <span class="bottle-author">发布者：${esc(b.nickname)}</span>
      </div>
      ${contentHtml}
      <div class="bottle-meta" style="margin-bottom:6px">
        <span>📍 ${esc(b.province)}${b.city ? ' · ' + esc(b.city) : ''}</span>
        <span>🌊 ${esc(b.waterName)} · ${esc(b._drift.flow)} · ${esc(b._drift.velocity)}</span>
      </div>
      <div class="bottle-meta"><span>当前漂至：<b>${esc(b._drift.region)}</b></span></div>
      <div class="modal-actions">
        <button class="btn ghost" id="btn-pass">放回水中</button>
        <button class="btn" id="btn-accept">进入对接</button>
      </div>`);

    document.getElementById('btn-pass').onclick = async () => {
      if (isDemo) { closeModal(); toast('已放回水中'); return; }
      const res = await apiPost('/bottle/handle', { openid: (state.me && state.me.openid) || '', bottleId: b._id, action: 'pass' });
      if (res.success) { toast('已放回水中'); closeModal(); refresh(); }
      else toast(res.message);
    };
    document.getElementById('btn-accept').onclick = async () => {
      if (isDemo) { toast('演示环境，暂未开放一对一对接'); return; }
      const res = await apiPost('/bottle/handle', {
        openid: (state.me && state.me.openid) || '', bottleId: b._id, action: 'help', helperName: state.me && state.me.nickname
      });
      if (res.success) { closeModal(); navigate('#/chat/' + b._id); }
      else toast(res.message);
    };
  }

  const BOTTLE_SVG = `
    <svg viewBox="0 0 48 48" width="64" height="64" aria-hidden="true">
      <path d="M20 6h8v6c0 2 3 4 3 8v16a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4V20c0-4 3-6 3-8V6z" fill="#1c6f8f" stroke="#cfeeff" stroke-width="1.5"/>
      <rect x="19" y="3" width="10" height="4" rx="1.5" fill="#cfeeff"/>
      <path d="M16 26c4 3 12 3 16 0" stroke="#cfeeff" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`;

  function bottleAnimation(kind, tip, done) {
    const overlay = document.createElement('div');
    overlay.className = 'anim-overlay';
    overlay.innerHTML = `
      <div class="bottle-anim ${kind === 'drop' ? 'anim-drop' : 'anim-scoop'}">
        <div class="bottle">${BOTTLE_SVG}</div>
        <div class="ripple"></div>
        <div class="anim-tip">${tip}</div>
      </div>`;
    document.body.appendChild(overlay);
    setTimeout(() => { overlay.remove(); done && done(); }, 1400);
  }

  async function drawOne() {
    const openid = (state.me && state.me.openid) || '';
    const res = await apiPost('/bottle/draw', { openid, ...state.region });
    if (res.success && res.data) {
      bottleAnimation('scoop', '瓶子浮出水面…', () => detailModal(res.data));
      return;
    }
    // 静态演示兜底：从内置演示池随机捞一条
    const b = DEMO_POOL[Math.floor(Math.random() * DEMO_POOL.length)];
    bottleAnimation('scoop', '瓶子浮出水面…', () => detailModal(b, true));
  }

  async function publish(form) {
    const openid = (state.me && state.me.openid) || '';
    const res = await apiPost('/bottle/publish', { openid, ...state.region, ...form });
    if (!res.success) {
      // 无后端演示兜底：不真正落库，播放丢瓶动画并提示
      bottleAnimation('drop', '漂流瓶已顺水漂出…', () => toast('演示环境，瓶子未真正保存'));
      return;
    }
    bottleAnimation('drop', '漂流瓶已顺水漂出…', async () => {
      toast('发布成功，+3 积分');
      await refresh();
    });
  }

  function publishCard() {
    const typeOptions = CATEGORIES.map(c => `<option>${c}</option>`).join('');
    const provOptions = PROVINCES.map(p => `<option ${p === state.region.province ? 'selected' : ''}>${p}</option>`).join('');
    return `
      <div class="card" id="publish-card">
        <h3 class="collapse-toggle">
          <span>发布我的漂流瓶</span>
          <span class="chevron">▾</span>
        </h3>
        <div class="collapse-body">
          <div class="type-switch" id="type-switch">
            <button class="help on" data-type="help">我有需求</button>
            <button class="offer" data-type="offer">我能帮忙</button>
          </div>
          <div class="field">
            <label>类别</label>
            <select id="f-category">${typeOptions}</select>
          </div>
          <div class="field">
            <label>选择水域（省份），默认定位位置</label>
            <select id="f-province">${provOptions}</select>
          </div>
          <div class="field">
            <label>内容描述</label>
            <textarea id="f-content" placeholder="说说你的需求，或你能提供的帮助…"></textarea>
          </div>
          <button class="btn block" id="btn-publish">丢入水中</button>
        </div>
      </div>`;
  }

  function statsCard() {
    const m = state.me || {};
    return `
      <div class="card" id="right-stats-card">
        <h3 class="collapse-toggle">
          <span>我的缘助值</span>
          <span class="chevron">▾</span>
        </h3>
        <div class="collapse-body">
          <div class="stat-row">
            <div class="stat"><div class="num">${m.points || 0}</div><div class="lbl">积分</div></div>
            <div class="stat"><div class="num">${m.drawChance || 0}</div><div class="lbl">抽奖机会</div></div>
          </div>
        </div>
      </div>`;
  }

  function bindPublish() {
    let type = 'help';
    const sw = document.getElementById('type-switch');
    sw.querySelectorAll('button').forEach(btn => btn.onclick = () => {
      sw.querySelectorAll('button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      type = btn.dataset.type;
    });
    document.getElementById('btn-publish').onclick = () => {
      const content = document.getElementById('f-content').value.trim();
      const province = document.getElementById('f-province').value;
      if (!content) return toast('请填写内容描述');
      publish({ bottleType: type, category: document.getElementById('f-category').value, province, content });
    };
  }

  async function refreshStats() {
    await loadForecast();
    renderForecast();
    renderBottleField();
  }

  // 手机端栏目顺序：捞瓶 hero → 我的缘助值 → 附近水域预告 → 发布瓶（桌面端保持双列，不重排）
  function reorderMobile() {
    if (!platform.isMobile) return;
    const layout = document.querySelector('.layout');
    if (!layout) return;
    const hero = layout.querySelector('.hero');
    const stats = document.getElementById('right-stats-card');
    const forecast = document.getElementById('forecast-card');
    const publish = document.getElementById('publish-card');
    if (hero && stats && forecast && publish) {
      [hero, stats, forecast, publish].forEach(el => layout.appendChild(el));
    }
  }

  async function refresh() {
    await refreshStats();
    const right = document.getElementById('col-right');
    if (right) right.innerHTML = publishCard() + statsCard();
    bindPublish();
    bindCollapse('publish-card', 'yz_publish_collapsed');
    bindCollapse('right-stats-card', 'yz_right_stats_collapsed');
    reorderMobile();
  }

  // 依据统计数生成瓶群：真实预告瓶优先，其余按需求/援手、已到达/临近比例补齐
  function buildBottleList() {
    if (!stats || !stats.total) return [];
    const list = forecast.map(b => ({ type: b.bottleType, arrived: b.arrived }));
    const remaining = Math.min(stats.total, MAX_BOTTLES) - list.length;
    if (remaining > 0) {
      const helpRatio = stats.total ? stats.help / stats.total : 0.5;
      const arrivedRatio = stats.total ? stats.arrived / stats.total : 0.5;
      for (let i = 0; i < remaining; i++) {
        list.push({
          type: Math.random() < helpRatio ? 'help' : 'offer',
          arrived: Math.random() < arrivedRatio
        });
      }
    }
    return list.slice(0, Math.min(stats.total, MAX_BOTTLES));
  }

  function renderBottleField() {
    const field = document.getElementById('bottle-field');
    if (!field) return;
    const bottles = buildBottleList();
    if (!bottles.length) { field.innerHTML = ''; return; }
    const zone = currentWaterZone();
    field.innerHTML = bottles.map(b => {
      const left = zone.l + Math.random() * (zone.r - zone.l);
      const top = zone.t + Math.random() * (zone.b - zone.t);
      const dur = (4 + Math.random() * 3).toFixed(2);
      const delay = (Math.random() * 3).toFixed(2);
      const drift = (Math.random() * 16 - 8).toFixed(1);
      const tilt = (Math.random() * 24 - 12).toFixed(1);
      const typeCls = b.type === 'offer' ? 'type-offer' : 'type-help';
      const stateCls = b.arrived ? 'state-arrived' : 'state-approaching';
      return `
        <div class="float-bottle ${typeCls} ${stateCls}" style="left:${left}%;top:${top}%;--dur:${dur}s;--delay:${delay}s;--drift:${drift}px;--tilt:${tilt}deg">
          ${BOTTLE_SVG}
          <span class="float-ripple"></span>
        </div>`;
    }).join('');
  }

  function renderForecast() {
    const box = document.getElementById('forecast-box');
    if (!box) return;
    if (!stats) {
      box.innerHTML = `<div class="empty"><div class="icon">🌊</div>水域数据加载中…</div>`;
      return;
    }
    const s = stats;
    const statGrid = `
      <div class="stat-grid">
        <div class="stat"><div class="num">${s.total}</div><div class="lbl">漂流中</div></div>
        <div class="stat"><div class="num">${s.help}</div><div class="lbl">需求瓶</div></div>
        <div class="stat"><div class="num">${s.offer}</div><div class="lbl">援手瓶</div></div>
        <div class="stat"><div class="num">${s.arrived}</div><div class="lbl">已到达</div></div>
        <div class="stat"><div class="num">${s.approaching}</div><div class="lbl">临近中</div></div>
      </div>`;
    let rows;
    if (!forecast.length) {
      rows = `<div class="empty"><div class="icon">🌊</div>这片水域暂时没有临近的漂流瓶</div>`;
    } else {
      rows = `<div class="forecast-list">` + forecast.map((b, i) => {
        const isHelp = b.bottleType === 'help';
        const eta = b.arrived ? '✅ 已到达水域' : `<b>${fmtEta(b.etaMin)}</b>`;
        return `
          <div class="forecast-row">
            <span class="rank">${i + 1}</span>
            <span class="badge ${isHelp ? 'help' : 'offer'}">${isHelp ? '求帮忙' : '能帮忙'}</span>
            <span class="badge cat">${esc(b.category)}</span>
            <span class="forecast-region">📍 ${esc(b.currentRegion)} · ${esc(b.waterName)}</span>
            <span class="forecast-eta">${eta}<span>🕐 ${fmtTime(b.arriveTime)}</span></span>
          </div>`;
      }).join('') + `</div>`;
    }
    box.innerHTML = statGrid + `<div class="forecast-title">抵达预告 · 最近 ${forecast.length} 只</div>` + rows;
  }

  function render() {
    const view = document.getElementById('view');
    view.innerHTML = `
      <div id="bottle-field"></div>
      <div class="layout">
        <div class="col-left">
          <div class="hero">
            <div>
              <h2>顺水漂流，缘来相助</h2>
              <p>瓶子沿当地水系自然漂流，只有漂达你所在的水域，你才有机会捞出。</p>
            </div>
            <div class="hero-actions">
              <button class="btn" id="btn-draw">捞一只漂流瓶</button>
            </div>
          </div>
          <div class="card" id="forecast-card">
            <h3 class="collapse-toggle" id="forecast-toggle">
              <span>附近水域的漂流瓶</span>
              <span class="chevron">▾</span>
            </h3>
            <div id="forecast-body" class="collapse-body">
              <div id="forecast-box"></div>
            </div>
          </div>
        </div>
        <div class="col-right" id="col-right"></div>
      </div>`;

    bindCollapse('forecast-card', 'yz_forecast_collapsed');
    document.getElementById('btn-draw').onclick = drawOne;
    refresh();
    if (!pollTimer) {
      pollTimer = setInterval(() => {
        // 已离开首页时不刷新
        if (!document.getElementById('forecast-card')) return;
        refreshStats();
      }, POLL_INTERVAL);
    }
  }

  return { render, refresh };
})();
