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