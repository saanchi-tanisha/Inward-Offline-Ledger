// ============================================================
// data.js: the memory of Inward
// Saving, loading, the numbers, the letter, the Long Walk, honours,
// goals, moods and quotes. Everything stays in this browser (localStorage).
// ============================================================

const STORE_KEY = 'inward-ledger-v2';
const BACKUP_KEY = 'inward-ledger-backup-v2';
const CHECKIN_EVERY_MIN = 20;
const STREAK_FORGIVE_DAYS = 7;
const THEMES = ['walnut', 'forest', 'oxblood'];

const MOODS = [
  { id: 'calm', label: 'calm' },
  { id: 'sharp', label: 'sharp' },
  { id: 'tired', label: 'tired' },
  { id: 'restless', label: 'restless' },
  { id: 'bored', label: 'bored' },
  { id: 'proud', label: 'proud of it' },
  { id: 'low', label: 'a bit low' }
];

const QUOTES = [
  'Nobody is grading this. That is kind of the point.',
  'A page I chose to read counts for more than I think.',
  'I do not have to be fast. I just have to come back.',
  'Notice the time, then decide what it is for.',
  'The screen will still be there in twenty minutes.',
  'Small, honest hours are still hours.',
  'Put the phone face down. The book is patient.',
  'Being bored is where my best ideas usually start.'
];

function makeEmptyData() {
  return {
    nickname: '',
    why: '',
    weeklyOfflineGoalMin: 300,
    dailyMinimumMin: 20,
    soundOn: true,
    theme: 'walnut',
    blocks: [],
    books: [],
    goals: [],
    badges: {},
    walkUnlocked: {},
    active: null
  };
}

let data = makeEmptyData();

// ---------- small helpers ----------
function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function dateKey(ms) {
  const d = new Date(ms);
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function todayKey() {
  return dateKey(Date.now());
}

function isDateKey(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function dayNumber(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
}

// the seven days (Monday first) of the week that holds this date
function weekKeys(key) {
  const [y, m, d] = key.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const start = addDays(key, -((dow + 6) % 7));
  const out = [];
  for (let i = 0; i < 7; i++) out.push(addDays(start, i));
  return out;
}

function clampInt(v, lo, hi) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}

function fmtMin(min) {
  const v = Number(min) || 0;
  if (v > 0 && v < 1) return Math.round(v * 60) + ' sec';
  if (v < 60) return Math.round(v) + ' min';
  return (v / 60).toFixed(1) + ' h';
}

function prettyDay(key) {
  return new Date(key + 'T00:00:00').toLocaleDateString('en', { weekday: 'long' });
}

function shortDay(key) {
  return new Date(key + 'T00:00:00').toLocaleDateString('en', { weekday: 'short' });
}

function prettyDate(key) {
  return new Date(key + 'T00:00:00').toLocaleDateString('en', { day: 'numeric', month: 'short' });
}

function moodLabel(id) {
  const m = MOODS.find(x => x.id === id);
  return m ? m.label : '';
}

// ---------- cleaning data from storage or a backup file ----------
function str(v, fallback, max) {
  return typeof v === 'string' && v.trim() ? v.slice(0, max) : fallback;
}

function cleanList(list, keep) {
  return Array.isArray(list)
    ? list.filter(x => x && typeof x === 'object').map(keep).filter(Boolean)
    : [];
}

function cleanBlock(b) {
  if (typeof b.id !== 'string' || !isDateKey(b.date)) return null;
  if (b.kind !== 'offline' && b.kind !== 'screen') return null;
  if (!Number.isFinite(b.actual) || b.actual < 0) return null;
  return {
    id: b.id,
    kind: b.kind,
    label: str(b.label, 'Untitled', 60),
    intention: str(b.intention, '', 160),
    planned: Number.isFinite(b.planned) ? b.planned : 0,
    actual: b.actual,
    drifts: Number.isFinite(b.drifts) ? b.drifts : 0,
    focus: Number.isFinite(b.focus) && b.focus >= 1 && b.focus <= 5 ? b.focus : null,
    mood: MOODS.some(m => m.id === b.mood) ? b.mood : '',
    note: str(b.note, '', 500),
    bookId: typeof b.bookId === 'string' ? b.bookId : null,
    pages: Number.isFinite(b.pages) && b.pages > 0 ? b.pages : 0,
    date: b.date,
    startedAt: Number.isFinite(b.startedAt) ? b.startedAt : 0
  };
}

function cleanBook(b) {
  if (typeof b.id !== 'string' || typeof b.title !== 'string' || !b.title.trim()) return null;
  return {
    id: b.id,
    title: b.title.slice(0, 120),
    author: str(b.author, '', 80),
    totalPages: Number.isFinite(b.totalPages) && b.totalPages > 0 ? b.totalPages : 0,
    pagesRead: Number.isFinite(b.pagesRead) && b.pagesRead > 0 ? b.pagesRead : 0,
    status: ['to read', 'reading', 'finished'].includes(b.status) ? b.status : 'to read',
    finishedOn: isDateKey(b.finishedOn) ? b.finishedOn : null
  };
}

function cleanGoal(g) {
  if (typeof g.id !== 'string' || typeof g.text !== 'string' || !g.text.trim()) return null;
  return {
    id: g.id,
    text: g.text.slice(0, 140),
    done: g.done === true,
    createdOn: isDateKey(g.createdOn) ? g.createdOn : todayKey()
  };
}

function normalizeData(raw) {
  const base = makeEmptyData();
  if (!raw || typeof raw !== 'object') return base;

  base.nickname = str(raw.nickname, '', 30);
  base.why = str(raw.why, '', 200);
  base.weeklyOfflineGoalMin = Number.isFinite(raw.weeklyOfflineGoalMin) ? raw.weeklyOfflineGoalMin : 300;
  base.dailyMinimumMin = Number.isFinite(raw.dailyMinimumMin) ? raw.dailyMinimumMin : 20;
  base.soundOn = raw.soundOn !== false;
  base.theme = THEMES.includes(raw.theme) ? raw.theme : 'walnut';
  base.blocks = cleanList(raw.blocks, cleanBlock);
  base.books = cleanList(raw.books, cleanBook);
  base.goals = cleanList(raw.goals, cleanGoal);

  if (raw.badges && typeof raw.badges === 'object') {
    Object.keys(raw.badges).forEach(k => {
      if (isDateKey(raw.badges[k])) base.badges[k] = raw.badges[k];
    });
  }
  if (raw.walkUnlocked && typeof raw.walkUnlocked === 'object') {
    Object.keys(raw.walkUnlocked).forEach(k => {
      if (isDateKey(k)) base.walkUnlocked[k] = true;
    });
  }

  base.active = null;   // a running block is never restored from a file
  return base;
}

// ---------- save, load, backup, reset ----------
function loadData() {
  const raw = localStorage.getItem(STORE_KEY);
  if (!raw) {
    data = makeEmptyData();
    return;
  }
  try {
    data = normalizeData(JSON.parse(raw));
  } catch (err) {
    localStorage.setItem(BACKUP_KEY, raw);
    data = makeEmptyData();
    console.warn('Inward: the saved data was damaged. A copy was kept.', err);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch (err) {
    showToast('Could not save. Browser storage may be full. Export a backup in Settings.');
  }
}

function exportData() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'inward-backup-' + todayKey() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importData(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return false;
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.blocks)) return false;
  const running = data.active;
  data = normalizeData(parsed);
  data.active = running;
  saveData();
  return true;
}

function resetData() {
  localStorage.removeItem(STORE_KEY);
  data = makeEmptyData();
  saveData();
}

// ---------- time ----------
function elapsedMs(active, now) {
  let ms = now - active.startedAt - (active.pausedMs || 0);
  if (active.pausedAt) ms -= now - active.pausedAt;
  return Math.max(0, ms);
}

function elapsedMinutes(active) {
  return elapsedMs(active, Date.now()) / 60000;
}

// ---------- goals ----------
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

// ---------- books ----------
function findBook(id) {
  return data.books.find(b => b.id === id) || null;
}

function addPagesToBook(bookId, pages) {
  const book = findBook(bookId);
  if (!book) return;
  book.pagesRead = Math.min(book.totalPages > 0 ? book.totalPages : 5000, book.pagesRead + pages);
  if (book.pagesRead > 0 && book.status === 'to read') book.status = 'reading';
  if (book.totalPages > 0 && book.pagesRead >= book.totalPages) {
    book.status = 'finished';
    book.finishedOn = book.finishedOn || todayKey();
  }
}

// pages per hour, from offline blocks where pages were logged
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

// ---------- the numbers ----------
function dayMinutes(key, kind) {
  let total = 0;
  for (const b of data.blocks) {
    if (b.date === key && (!kind || b.kind === kind)) total += b.actual;
  }
  const a = data.active;
  if (a && dateKey(a.startedAt) === key && (!kind || a.kind === kind)) total += elapsedMinutes(a);
  return Math.round(total * 10) / 10;
}

function weekTotals(anchor) {
  const days = weekKeys(anchor).map(key => ({
    key,
    offline: dayMinutes(key, 'offline'),
    screen: dayMinutes(key, 'screen')
  }));
  const sum = f => Math.round(days.reduce((s, d) => s + d[f], 0) * 10) / 10;
  return { days, offline: sum('offline'), screen: sum('screen') };
}

function currentStreak() {
  const today = todayKey();
  const needed = Math.max(data.dailyMinimumMin, 1);
  let count = 0;
  let lastForgiven = null;
  let key = today;
  for (let i = 0; i < 366; i++) {
    if (dayMinutes(key, 'offline') >= needed) {
      count++;
    } else if (key !== today) {
      const n = dayNumber(key);
      if (lastForgiven === null || lastForgiven - n >= STREAK_FORGIVE_DAYS) {
        lastForgiven = n;
      } else {
        break;
      }
    }
    key = addDays(key, -1);
  }
  return count;
}

function intentionStats() {
  const start = addDays(todayKey(), -6);
  const list = data.blocks.filter(b => b.date >= start && b.planned > 0);
  if (!list.length) return null;
  const kept = list.filter(b => b.drifts === 0 && b.actual >= b.planned * 0.8).length;
  return { total: list.length, kept, percent: Math.round((kept / list.length) * 100) };
}

function labelTotals(kind, keys) {
  const totals = new Map();
  const add = (label, minutes) => {
    const k = label.trim().toLowerCase();
    const entry = totals.get(k) || { label: label.trim(), minutes: 0 };
    entry.minutes += minutes;
    totals.set(k, entry);
  };
  for (const b of data.blocks) {
    if (b.kind === kind && keys.includes(b.date)) add(b.label, b.actual);
  }
  const a = data.active;
  if (a && a.kind === kind && keys.includes(dateKey(a.startedAt))) add(a.label, elapsedMinutes(a));
  return [...totals.values()]
    .sort((x, y) => y.minutes - x.minutes)
    .slice(0, 6)
    .map(e => ({ label: e.label, minutes: Math.round(e.minutes * 10) / 10 }));
}

function totalMinutes(kind) {
  return data.blocks.filter(b => b.kind === kind).reduce((s, b) => s + b.actual, 0);
}

function hadScreenFreeDay() {
  const today = todayKey();
  for (let i = 0; i < 30; i++) {
    const key = addDays(today, -i);
    if (dayMinutes(key, 'offline') >= 60 && dayMinutes(key, 'screen') === 0) return true;
  }
  return false;
}

function balanceSentence(week) {
  const off = week.offline;
  const scr = week.screen;
  if (off + scr === 0) return 'Nothing logged this week yet. One short block is all it takes, so start now!!';
  if (off === 0) return 'Every minute I logged this week went to screens so far. Maybe one offline block today??';
  if (off >= scr) return 'Good job. Offline is winning this week: ' + fmtMin(off) + ' away from screens, ' + fmtMin(scr) + ' on them.';
  return 'Screens are ahead this week, ' + fmtMin(scr) + ' to ' + fmtMin(off) + '. We can do better :)';
}

// the letter to myself, written from this week's numbers
function weeklyLetterText() {
  const today = todayKey();
  const week = weekTotals(today);
  const streak = currentStreak();
  const pace = readingPace();
  const best = week.days.reduce((b, d) => (d.offline > b.offline ? d : b), week.days[0]);

  const lines = ['Dear me,', '', 'Here is what this week looked like.'];

  if (week.offline + week.screen === 0) {
    lines.push('I logged nothing this week. I will do better. It was just a week.');
  } else {
    lines.push('This week I gave ' + fmtMin(week.offline) + ' to things away from a screen, and ' + fmtMin(week.screen) + ' to screens.');
  }
  if (best.offline > 0) lines.push(prettyDay(best.key) + ' was my best day, with ' + fmtMin(best.offline) + ' offline.');
  if (streak > 0) lines.push('My streak is ' + streak + ' day' + (streak === 1 ? '' : 's') + '.');
  if (pace) lines.push('When I read, I get through about ' + pace + ' pages an hour.');
  lines.push('Next week I want to protect one block. Hopefully I can do that.');
  lines.push('', 'Yours,', 'me');
  return lines.join('\n');
}

// ---------- the Long Walk ----------
function walkProgress() {
  const goal = Math.max(data.weeklyOfflineGoalMin, 1);
  return Math.min(1, weekTotals(todayKey()).offline / goal);
}

function checkWalk() {
  const wk = weekKeys(todayKey())[0];
  if (data.walkUnlocked[wk]) return;
  if (walkProgress() >= 1) {
    data.walkUnlocked[wk] = true;
    saveData();
    showToast("The penguin reached the cabin. This week's letter is ready.");
    setMood('proud');
  }
}

// ---------- honours ----------
const BADGES = [
  {
    id: 'first',
    title: 'First page turned',
    desc: 'I finished my very first block.',
    hint: 'Start a block and finish it.',
    earned: () => data.blocks.length >= 1
  },
  {
    id: 'ten',
    title: 'Ten hours offline',
    desc: 'Ten hours away from screens at a stretch. WOOHOOO!!',
    hint: 'Add up ten hours of offline time.',
    earned: () => totalMinutes('offline') >= 600
  },
  {
    id: 'streak3',
    title: '3 days without break',
    desc: 'Hit my daily offline minimum 3 days in a row.',
    hint: '3 days in a row at your daily minimum.',
    earned: () => currentStreak() >= 3
  },
  {
    id: 'streak7',
    title: 'A whole week',
    desc: 'Seven days in a row at my daily minimum.',
    hint: 'Keep the streak going for a full week. Achieve something at the end of the week :)',
    earned: () => currentStreak() >= 7
  },
  {
    id: 'finisher',
    title: 'Closed the cover',
    desc: 'Finished a whole book from my shelf.',
    hint: 'Finish a whole book from your shelf.',
    earned: () => data.books.some(b => b.status === 'finished')
  },
  {
    id: 'lateowl',
    title: 'Late owl',
    desc: 'Read even after eleven at night.',
    hint: 'Do an offline block that starts after 23:00 or before 04:00.',
    earned: () => data.blocks.some(b => {
      if (b.kind !== 'offline' || !b.startedAt) return false;
      const h = new Date(b.startedAt).getHours();
      return h >= 23 || h <= 4;
    })
  },
  {
    id: 'screenfree',
    title: 'A screen-free day',
    desc: 'A full day without screen time!!',
    hint: 'Try one day with an hour offline and zero on screens.',
    earned: () => hadScreenFreeDay()
  },
  {
    id: 'pages500',
    title: 'Five hundred pages',
    desc: 'Read five hundred pages, logged from my own sessions.',
    hint: 'Log five hundred pages across your sessions.',
    earned: () => data.blocks.reduce((sum, b) => sum + (b.pages || 0), 0) >= 500
  },
  {
    id: 'walk',
    title: 'The long walk',
    desc: 'The penguin reached the cabin.',
    hint: 'Reach your weekly offline goal.',
    earned: () => walkProgress() >= 1
  }
];

function checkBadges() {
  const fresh = [];
  for (const badge of BADGES) {
    if (data.badges[badge.id]) continue;
    let ok = false;
    try {
      ok = badge.earned();
    } catch (err) {
      ok = false;
    }
    if (ok) {
      data.badges[badge.id] = todayKey();
      fresh.push(badge);
    }
  }
  if (fresh.length) {
    saveData();
    showToast('New honour: ' + fresh.map(b => b.title).join(', ') + '.');
    setMood('proud');
  }
}