// ============================================================
// app.js: starts Inward and wires up everything else
// ============================================================

// attaches a listener by element id. if the id is missing, it warns in the Console.
function attach(id, eventName, handler) {
  const node = document.getElementById(id);
  if (node) node.addEventListener(eventName, handler);
  else console.warn('Inward: index.html has no element with id "' + id + '"');
}

// ---------- the brass clock ----------
function drawClock() {
  const ticks = document.getElementById('clock-ticks');
  if (ticks) {
    let markup = '';
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * Math.PI / 180;
      const big = i % 3 === 0;
      const r1 = big ? 66 : 74;
      markup += '<line class="tick' + (big ? ' big' : '') + '"'
        + ' x1="' + (100 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (100 - r1 * Math.cos(a)).toFixed(1) + '"'
        + ' x2="' + (100 + 82 * Math.sin(a)).toFixed(1) + '" y2="' + (100 - 82 * Math.cos(a)).toFixed(1) + '"></line>';
    }
    ticks.innerHTML = markup;
  }
  tickClock();
  setInterval(tickClock, 1000);
}

function tickClock() {
  const now = new Date();
  const s = now.getSeconds();
  const m = now.getMinutes();
  const h = now.getHours() % 12;
  const turn = (id, deg) => {
    const hand = document.getElementById(id);
    if (hand) hand.setAttribute('transform', 'rotate(' + deg.toFixed(2) + ' 100 100)');
  };
  turn('hand-hour', h * 30 + m * 0.5);
  turn('hand-min', m * 6 + s * 0.1);
  turn('hand-sec', s * 6);
}

// ---------- rooms and calm mode ----------
function applyTheme() {
  document.body.classList.remove('theme-walnut', 'theme-forest', 'theme-oxblood');
  document.body.classList.add('theme-' + (THEMES.includes(data.theme) ? data.theme : 'walnut'));
}

function setTheme(name) {
  if (!THEMES.includes(name)) return;
  data.theme = name;
  saveData();
  applyTheme();
}

function isCalm() {
  return localStorage.getItem('inward-calm') === '1';
}

function setCalm(on) {
  localStorage.setItem('inward-calm', on ? '1' : '0');
  document.body.classList.toggle('calm', on);
}

function applyCalm() {
  document.body.classList.toggle('calm', isCalm());
}

// ---------- start ----------
function init() {
  loadData();
  applyTheme();
  applyCalm();
  renderHeader();
  drawClock();
  penguinInit();

  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  attach('live-pause', 'click', togglePause);
  attach('live-finish', 'click', openFinishModal);
  attach('checkin-yes', 'click', () => answerCheckin(false));
  attach('checkin-drift', 'click', () => answerCheckin(true));

  // Escape closes any popup. Nothing gets deleted when I press it.
  // P pauses or resumes a running block, and F opens the wrap-up. Both are ignored while typing.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeModal();
      return;
    }
    if (isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'p' && data.active) togglePause();
    if (e.key === 'f' && data.active) openFinishModal();
  });

  switchTab(currentTab);
  renderLiveBar();
  if (data.active) startTicking();
}

init();