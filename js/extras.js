// ---------- THE BRASS CLOCK ----------
function initClock() {
  const ticks = document.getElementById('clock-ticks');
  if (ticks) {
    let markup = '';
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * Math.PI / 180;
      const big = i % 3 === 0;
      const r1 = big ? 66 : 74;
      const x1 = 100 + r1 * Math.sin(a);
      const y1 = 100 - r1 * Math.cos(a);
      const x2 = 100 + 82 * Math.sin(a);
      const y2 = 100 - 82 * Math.cos(a);
      markup += '<line class="tick' + (big ? ' big' : '') + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1)
        + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"></line>';
    }
    ticks.innerHTML = markup;
  }
  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  const now = new Date();
  const sec = now.getSeconds();
  const min = now.getMinutes();
  const hr = now.getHours() % 12;

  const turn = (id, deg) => {
    const hand = document.getElementById(id);
    if (hand) hand.setAttribute('transform', 'rotate(' + deg.toFixed(2) + ' 100 100)');
  };
  turn('hand-hour', hr * 30 + min * 0.5);
  turn('hand-min', min * 6 + sec * 0.1);
  turn('hand-sec', sec * 6);
}

// ---------- THEMES ----------
function applyTheme() {
  const name = THEMES.includes(data.theme) ? data.theme : 'walnut';
  document.body.classList.remove('theme-walnut', 'theme-forest', 'theme-oxblood');
  document.body.classList.add('theme-' + name);
}

function setTheme(name) {
  if (!THEMES.includes(name)) return;
  data.theme = name;
  saveData();
  applyTheme();
}

// ---------- MOODS (you pick one when you finish a block) ----------
const MOODS = [
  { id: 'calm', label: 'calm' },
  { id: 'sharp', label: 'sharp' },
  { id: 'tired', label: 'tired' },
  { id: 'restless', label: 'restless' },
  { id: 'bored', label: 'bored' },
  { id: 'proud', label: 'proud of it' },
  { id: 'low', label: 'a bit low' }
];

function moodLabel(id) {
  const found = MOODS.find(m => m.id === id);
  return found ? found.label : '';
}

// ---------- GOALS ----------
function addGoal(text) {
  const clean = String(text || '').trim().slice(0, 140);
  if (!clean) return false;
  data.goals.push({ id: newId(), text: clean, done: false, createdOn: todayKey() });
  saveData();
  return true;
}

function toggleGoal(id) {
  const g = data.goals.find(x => x.id === id);
  if (!g) return;
  g.done = !g.done;
  saveData();
}

function deleteGoal(id) {
  data.goals = data.goals.filter(x => x.id !== id);
  saveData();
}

// ---------- READING PACE ----------
// pages per hour, worked out from offline blocks where you logged pages.
// returns null until you have at least 10 minutes of logged reading.
function readingPace() {
  let pages = 0;
  let minutes = 0;
  for (const b of data.blocks) {
    if (b.kind === 'offline' && b.pages > 0) {
      pages += b.pages;
      minutes += b.actual;
    }
  }
  if (minutes < 10 || pages === 0) return null;
  return Math.round((pages / minutes) * 60);
}

// ---------- LETTER TO MYSELF ----------
function weeklyLetter(){
  const today=todayKey();
  const week=weekTotals(today);

}