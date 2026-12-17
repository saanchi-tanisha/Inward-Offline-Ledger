const STORE_KEY = 'inward-ledger-v1';
const BACKUP_KEY = 'inward-ledger-backup';

// this is the shape of everything Inward remembers about you
function makeEmptyData() {
  return {
    nickname: '',
    why: '',                    
    weeklyOfflineGoalMin: 300,  // 5 hours offline a week, change it in Settings
    dailyMinimumMin: 20,       
    soundOn: true,
    blocks: [],                 // every finished block
    books: [],                  // the books on your shelf
    active: null,            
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

function isDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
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

// the Monday of the week that holds this date
function weekStartKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();  
  return addDays(key, -((dow + 6) % 7));                       
}

// all seven days of the week that holds this date, Monday first
function weekKeys(key) {
  const start = weekStartKey(key);
  const keys = [];
  for (let i = 0; i < 7; i++) keys.push(addDays(start, i));
  return keys;
}

function clampInt(value, low, high) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return low;
  return Math.min(high, Math.max(low, n));
}

function findBook(id) {
  return data.books.find(b => b.id === id) || null;
}

// adds pages to a book, and marks it finished when you reach the last page
function addPagesToBook(bookId, pages) {
  const book = findBook(bookId);
  if (!book) return;
  const limit = book.totalPages > 0 ? book.totalPages : 5000;
  book.pagesRead = Math.min(limit, book.pagesRead + pages);
  if (book.pagesRead > 0 && book.status === 'to read') book.status = 'reading';
  if (book.totalPages > 0 && book.pagesRead >= book.totalPages) {
    book.status = 'finished';
    book.finishedOn = book.finishedOn || todayKey();
  }
}

// stops a broken file from crashing the whole app.
function normalizeData(raw) {
  const base = makeEmptyData();
  if (!raw || typeof raw !== 'object') return base;

  base.nickname = typeof raw.nickname === 'string' ? raw.nickname.slice(0, 30) : '';
  base.why = typeof raw.why === 'string' ? raw.why.slice(0, 200) : '';
  base.weeklyOfflineGoalMin = Number.isFinite(raw.weeklyOfflineGoalMin) ? raw.weeklyOfflineGoalMin : 300;
  base.dailyMinimumMin = Number.isFinite(raw.dailyMinimumMin) ? raw.dailyMinimumMin : 20;
  base.soundOn = raw.soundOn !== false;

  base.blocks = Array.isArray(raw.blocks) ? raw.blocks
    .filter(b =>
      b && typeof b.id === 'string' &&
      (b.kind === 'offline' || b.kind === 'screen') &&
      isDateKey(b.date) &&
      Number.isFinite(b.actual) && b.actual >= 0
    )
    .map(b => ({
      id: b.id,
      kind: b.kind,
      label: typeof b.label === 'string' && b.label.trim() ? b.label.slice(0, 60) : 'Untitled',
      intention: typeof b.intention === 'string' ? b.intention.slice(0, 160) : '',
      planned: Number.isFinite(b.planned) ? b.planned : 0,
      actual: b.actual,
      drifts: Number.isFinite(b.drifts) ? b.drifts : 0,
      focus: Number.isFinite(b.focus) && b.focus >= 1 && b.focus <= 5 ? b.focus : null,
      note: typeof b.note === 'string' ? b.note.slice(0, 500) : '',
      bookId: typeof b.bookId === 'string' ? b.bookId : null,
      pages: Number.isFinite(b.pages) && b.pages > 0 ? b.pages : 0,
      date: b.date,
      startedAt: Number.isFinite(b.startedAt) ? b.startedAt : 0,
    })) : [];

  base.books = Array.isArray(raw.books) ? raw.books
    .filter(b => b && typeof b.id === 'string' && typeof b.title === 'string')
    .map(b => ({
      id: b.id,
      title: b.title.slice(0, 120),
      author: typeof b.author === 'string' ? b.author.slice(0, 80) : '',
      totalPages: Number.isFinite(b.totalPages) ? b.totalPages : 0,
      pagesRead: Number.isFinite(b.pagesRead) ? b.pagesRead : 0,
      status: ['to read', 'reading', 'finished'].includes(b.status) ? b.status : 'to read',
      finishedOn: isDateKey(b.finishedOn) ? b.finishedOn : null,
    })) : [];

  // a running block never gets imported. You didn't start that clock, so it stays off.
  base.active = null;
  return base;
}

// ---------- load and save ----------
function loadData() {
  const raw = localStorage.getItem(STORE_KEY);
  if (!raw) {
    data = makeEmptyData();
    return;
  }
  try {
    data = normalizeData(JSON.parse(raw));
  } catch (err) {
    // the saved stuff is damaged. keep a copy so nothing is lost, then start clean
    localStorage.setItem(BACKUP_KEY, raw);
    data = makeEmptyData();
    console.warn('Saved data was damaged. A backup copy was kept.', err);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch (err) {
    showToast('Could not save. Your browser storage might be full. Export a backup in Settings.');
  }
}

// downloads everything as a JSON file 
function exportData() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'inward-ledger-' + todayKey() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// replaces your data with a backup file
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

// erases everything
function resetData() {
  localStorage.removeItem(STORE_KEY);
  data = makeEmptyData();
  saveData();
}