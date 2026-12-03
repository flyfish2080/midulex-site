/* ===== 缘助 · 核心：状态 / 请求 / 路由 / 水系背景 ===== */

// 后端 API 地址：留空表示与前端同源；前后端分离部署时填后端 HTTPS 域名，如 https://api.example.com
const API_BASE = 'https://yuanzhu-server-59c6c.containers.snapdeploy.app';
// 子目录部署前缀：从 <base href> 推导；根目录部署时为空
const BASE_PREFIX = (document.querySelector('base') && document.querySelector('base').getAttribute('href') || '').replace(/\/$/, '');
const apiUrl = path => (API_BASE ? API_BASE + '/api' : BASE_PREFIX + '/api') + path;

const PROVINCES = ['北京','天津','河北','山西','内蒙古','辽宁','吉林','黑龙江','上海','江苏','浙江','安徽','福建','江西','山东','河南','湖北','湖南','广东','广西','海南','重庆','四川','贵州','云南','西藏','陕西','甘肃','青海','宁夏','新疆','香港','澳门','台湾'];

const CATEGORIES = ['生活帮助','学习辅导','技能交换','物资借用','陪伴倾听','其他'];

const state = {
  me: null,
  region: { province: '江西', city: '', county: '' },
  water: null
};

/* ---------- 请求 ---------- */
async function api(method, path, body) {
  const opt = { method, headers: {} };
  const token = localStorage.getItem('yz_token');
  if (token) opt.headers['Authorization'] = 'Bearer ' + token;
  if (body) { opt.headers['Content-Type'] = 'application/json; charset=utf-8'; opt.body = JSON.stringify(body); }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  opt.signal = ctrl.signal;
  try {
    const r = await fetch(apiUrl(path), opt);
    const json = await r.json().catch(() => ({ success: false, message: '网络异常' }));
    return json;
  } catch (e) {
    return { success: false, message: '网络异常' };
  } finally { clearTimeout(timer); }
}
const apiGet = p => api('GET', p);
const apiPost = (p, b) => api('POST', p, b);

function qs(obj) {
  return Object.keys(obj).filter(k => obj[k] !== '' && obj[k] != null)
    .map(k => `${k}=${encodeURIComponent(obj[k])}`).join('&');
}

/* ---------- 本地身份 ---------- */
function getOpenid() {
  let id = localStorage.getItem('yz_openid');
  if (!id) {
    id = 'u_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem('yz_openid', id);
  }
  return id;
}

/* ---------- 工具 ---------- */
function toast(msg) {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

function fmtTime(t) {
  if (!t) return '';
  const d = new Date(t);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (sameDay) return `${hh}:${mm}`;
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- 主题 / 水系背景 ---------- */
function applyTheme(theme) {
  if (!theme) return;
  const root = document.documentElement.style;
  root.setProperty('--deep', theme.deep);
  root.setProperty('--shallow', theme.shallow);
  root.setProperty('--foam', theme.foam);
  root.setProperty('--accent', theme.accent);
}

const SPEED_MAP = { '较快': 1.7, '中速': 1, '较慢': 0.55, '平缓': 0.3 };
let waveCtx = null, waveAnim = null;

function startFallbackWaves(water) {
  const canvas = document.getElementById('water-fallback');
  canvas.hidden = false;
  document.getElementById('water-bg').hidden = true;
  waveCtx = canvas.getContext('2d');
  const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  resize();
  addEventListener('resize', resize);

  const speed = SPEED_MAP[water.velocity] || 1;
  const layers = [
    { color: water.theme.deep, amp: 26, len: 0.012, y: 0.62, alpha: 0.55, off: 0 },
    { color: water.theme.shallow, amp: 20, len: 0.018, y: 0.74, alpha: 0.5, off: 2 },
    { color: water.theme.foam, amp: 12, len: 0.026, y: 0.86, alpha: 0.18, off: 4 }
  ];
  let t = 0;

  function frame() {
    const ctx = waveCtx, w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    layers.forEach((L) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) {
        const y = h * L.y + Math.sin(x * L.len + t * speed + L.off) * L.amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.globalAlpha = L.alpha;
      ctx.fillStyle = L.color;
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    t += 0.02;
    waveAnim = requestAnimationFrame(frame);
  }
  if (waveAnim) cancelAnimationFrame(waveAnim);
  frame();
}

function setupWaterBackground(water) {
  const video = document.getElementById('water-bg');
  const raw = water.video || '/assets/video/water.mp4';
  video.src = raw.startsWith('/assets/') ? BASE_PREFIX + raw : raw;
  video.playbackRate = SPEED_MAP[water.velocity] || 1;

  let fallbackStarted = false;
  const fail = (reason) => {
    if (fallbackStarted) return;
    fallbackStarted = true;
    console.warn('[water-bg] fallback:', reason);
    startFallbackWaves(water);
  };

  // 仅在真正的资源/解码错误时回退；缓冲暂停（waiting/stalled/suspend）是临时状态，不切背景
  video.onerror = () => fail('error');

  // 起播兜底：4 秒内仍未开始播放（手机浏览器拦截自动播放或资源加载失败）才回退波浪画布；已起播后不再因缓冲暂停回退
  const bootTimer = setTimeout(() => { if (video.readyState < 2) fail('boot-timeout'); }, 4000);
  video.addEventListener('playing', () => clearTimeout(bootTimer), { once: true });

  video.play().catch(() => fail('play-reject'));
}

/* ---------- 卡片折叠 ---------- */
function bindCollapse(cardId, storageKey) {
  const card = document.getElementById(cardId);
  if (!card) return;
  if (localStorage.getItem(storageKey) === '1') card.classList.add('collapsed');
  const toggle = card.querySelector('.collapse-toggle');
  if (!toggle) return;
  toggle.onclick = () => {
    card.classList.toggle('collapsed');
    localStorage.setItem(storageKey, card.classList.contains('collapsed') ? '1' : '0');
  };
}

/* ---------- 弹窗 ---------- */
function openModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-mask" id="modal-mask"><div class="modal">${html}</div></div>`;
  document.getElementById('modal-mask').addEventListener('click', e => {
    if (e.target.id === 'modal-mask') closeModal();
  });
}
function closeModal() { document.getElementById('modal-root').innerHTML = ''; }

/* ---------- 路由 ---------- */
const routes = {
  home: { render: () => Pages.home.render() },
  messages: { render: () => Pages.messages.render() },
  chat: { render: id => Pages.chat.render(id) },
  mine: { render: () => Pages.mine.render() },
  admin: { render: () => Pages.admin.render() },
  docs: { render: param => Pages.docs.render(param) }
};

function parseHash() {
  const h = location.hash.replace(/^#\//, '') || 'home';
  const [name, param] = h.split('/');
  return { name: routes[name] ? name : 'home', param };
}

function router() {
  const { name, param } = parseHash();
  document.querySelectorAll('.nav a, .mobile-tabbar a').forEach(a => a.classList.toggle('active', a.dataset.route === name));
  const view = document.getElementById('view');
  view.innerHTML = '';
  routes[name].render(param);
}

function navigate(hash) { location.hash = hash; }

function renderTopWater() {
  const el = document.getElementById('topbar-water');
  if (!el || !state.water) return;
  el.innerHTML = `🌊 <b>${esc(state.water.name)}</b> · ${esc(state.water.flow)} · ${esc(state.water.velocity)}`;
}

/* ---------- 平台探测：给 body 打标记，供 CSS / JS 按手机、桌面分支 ---------- */
function detectPlatform() {
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|HarmonyOS|Mobile/i.test(ua);
  document.body.classList.toggle('is-mobile', isMobile);
  document.body.classList.toggle('is-desktop', !isMobile);
  return { isMobile, isDesktop: !isMobile };
}
const platform = detectPlatform();

/* ---------- 初始化 ---------- */
async function init() {
  detectPlatform();
  const openid = getOpenid();

  const login = await apiPost('/user/login', { openid });
  if (login.success) {
    state.me = login.data;
    if (login.data.token) localStorage.setItem('yz_token', login.data.token);
  }

  // 水域与省份由后端按访问 IP 自动解析，前端不可手动更改
  const DEFAULT_WATER = {
    id: 'changjiang', name: '长江', flow: '自西向东', velocity: '中速',
    theme: { deep: '#0a3d5c', shallow: '#1c6f8f', foam: '#cfeeff', accent: '#37c6f4' },
    video: '/assets/video/river_broad.mp4'
  };
  const geo = await apiGet('/geo/water');
  const water = (geo.success && geo.data.water) || DEFAULT_WATER;
  state.water = water;
  if (geo.success && geo.data.region && geo.data.region.province) {
    state.region = { province: geo.data.region.province, city: '', county: '' };
    localStorage.setItem('yz_region', JSON.stringify(state.region));
  }
  applyTheme(water.theme);
  if (platform.isMobile) {
    // 手机端直接使用波浪动画背景，跳过易在微信内核中途报错的视频，兼顾兼容与流量
    startFallbackWaves(water);
  } else {
    setupWaterBackground(water);
  }
  renderTopWater();

  window.addEventListener('hashchange', router);
  router();
}

document.addEventListener('DOMContentLoaded', init);
