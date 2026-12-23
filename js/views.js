// ============================================================
// views.js: every screen Inward draws
// Text I type is always added as plain text, never as raw HTML.
// ============================================================

let currentTab = 'today';
let journalFilter = 'all';
let toastTimer = null;

// el('p', { class: 'muted', text: 'hello' }, childA, childB)
function el(tag, props, ...children) {
  const node = document.createElement(tag);
  const p = props || {};
  for (const key of Object.keys(p)) {
    const v = p[key];
    if (v === null || v === undefined || v === false) continue;
    if (key === 'class') node.className = v;
    else if (key === 'text') node.textContent = v;
    else if (key === 'value') node.value = v;
    else if (key === 'checked' || key === 'selected' || key === 'disabled') node[key] = v === true;
    else if (key.startsWith('on') && typeof v === 'function') node.addEventListener(key.slice(2), v);
    else node.setAttribute(key, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

function isTyping() {
  const a = document.activeElement;
  return !!a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName);
}

function showToast(message) {
  const t = document.getElementById('toast');
  t.textContent = message;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3800);
}

// a progress bar. the percent is kept between 0 and 100.
function progressBar(pct, cls) {
  const v = Math.max(0, Math.min(100, Math.round(pct) || 0));
  return el('div', {
    class: 'bar ' + (cls || ''),
    role: 'progressbar',
    'aria-valuenow': v,
    'aria-valuemin': 0,
    'aria-valuemax': 100
  }, el('div', { class: 'fill', style: 'width:' + v + '%' }));
}

// offline on the left (teal), screens on the right (plum)
function splitBar(off, scr) {
  const total = off + scr;
  const offPct = total > 0 ? (off / total) * 100 : 0;
  return el('div', { class: 'split' },
    el('div', { class: 'split-off', style: 'width:' + offPct + '%' }),
    el('div', { class: 'split-screen', style: 'width:' + (total > 0 ? 100 - offPct : 0) + '%' }));
}

function statBlock(value, label, cls) {
  return el('div', null,
    el('p', { class: 'big ' + cls, text: value }),
    el('p', { class: 'muted', text: label }));
}

function barRow(label, pct, note, cls) {
  return el('div', { class: 'label-row' },
    el('div', { class: 'label-top' }, el('span', { text: label }), el('span', { class: 'muted', text: note })),
    progressBar(pct, cls));
}

function labelList(items, cls) {
  if (!items.length) return el('p', { class: 'muted', text: 'Nothing logged this week yet.' });
  const max = Math.max(...items.map(i => i.minutes), 1);
  return el('div', null, items.map(item =>
    barRow(item.label, (item.minutes / max) * 100, fmtMin(item.minutes), cls)));
}

// 1:05 or 1:02:33
function formatClock(ms) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = pad2(m);
  const ss = pad2(s);
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
}

function openModal(content) {
  const modal = document.getElementById('modal');
  modal.replaceChildren(el('div', { class: 'modal-card' }, content));
  modal.classList.remove('hidden');
}

function closeModal() {
  const modal = document.getElementById('modal');
  modal.classList.add('hidden');
  modal.replaceChildren();
}

function confetti() {
  if (document.body.classList.contains('calm')) return;
  const colours = ['#ff8fc7', '#ffe16b', '#2ec4b6', '#8b5cf6', '#ff6b3d', '#7df9c4'];
  for (let i = 0; i < 40; i++) {
    const piece = el('span', {
      class: 'confetti',
      style: 'left:' + (Math.random() * 100).toFixed(1) + 'vw;background:' + colours[i % colours.length]
        + ';animation-delay:' + (Math.random() * 0.4).toFixed(2) + 's'
    });
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 3000);
  }
}

function copyText(text) {
  if (!navigator.clipboard) {
    showToast('Copy is not supported here. Select the text instead.');
    return;
  }
  navigator.clipboard.writeText(text).then(
    () => showToast('Copied.'),
    () => showToast('Could not copy. Select the text instead.')
  );
}

// ---------- header and live bar ----------
function renderHeader() {
  const hour = new Date().getHours();
  const part = hour < 5 ? 'Still up?' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  document.getElementById('greeting').textContent = part + (data.nickname ? ', ' + data.nickname : '') + '.';
  document.getElementById('why').textContent = data.why ? '"' + data.why + '"' : '';
}

function renderLiveBar() {
  const bar = document.getElementById('live-bar');
  const a = data.active;
  if (!a) {
    bar.classList.add('hidden');
    if (mood === 'focus' || mood === 'alert') setMood('idle', { silent: true, force: true });
    return;
  }
  bar.classList.remove('hidden');
  bar.classList.toggle('is-screen', a.kind === 'screen');
  document.getElementById('live-label').textContent = (a.kind === 'offline' ? 'Offline: ' : 'Screen: ') + a.label;
  document.getElementById('live-pause').textContent = isPaused(a) ? 'Resume' : 'Pause';
  document.getElementById('live-dot').classList.toggle('paused', isPaused(a));

  const box = document.getElementById('checkin');
  box.classList.toggle('hidden', !checkinOpen);
  if (checkinOpen) {
    document.getElementById('checkin-text').textContent =
      'Check-in: ' + Math.floor(elapsedMinutes(a)) + ' minutes in. Still on what you planned?';
    setMood('alert');
  } else if (isPaused(a)) {
    setMood('idle', { silent: true });
  } else {
    setMood('focus', { silent: true });
  }
  updateLiveTime();
}

function updateLiveTime() {
  const a = data.active;
  if (!a) return;
  document.getElementById('live-time').textContent = formatClock(elapsedMs(a, Date.now()));
}

// the wrap-up popup. it pauses the clock while I write, so the time stays honest.
function openFinishModal() {
  const a = data.active;
  if (!a) return;
  if (!isPaused(a)) {
    a.pausedAt = Date.now();
    saveData();
    renderLiveBar();
  }

  let focus = null;
  let pickedMood = '';
  const useBook = a.kind === 'offline' && data.books.length > 0;

  const ratingBtns = [];
  const ratingRow = el('div', { class: 'rating-row' }, [1, 2, 3, 4, 5].map(n => {
    const b = el('button', {
      type: 'button',
      class: 'rating',
      text: String(n),
      onclick: () => {
        focus = n;
        ratingBtns.forEach(x => x.classList.remove('picked'));
        b.classList.add('picked');
      }
    });
    ratingBtns.push(b);
    return b;
  }));

  const moodBtns = [];
  const moodRow = el('div', { class: 'chips' }, MOODS.map(m => {
    const b = el('button', {
      type: 'button',
      class: 'chip',
      text: m.label,
      onclick: () => {
        pickedMood = m.id;
        moodBtns.forEach(x => x.classList.remove('picked'));
        b.classList.add('picked');
      }
    });
    moodBtns.push(b);
    return b;
  }));

  const bookSelect = el('select', null,
    el('option', { value: '', text: 'No book' }),
    data.books.map(b => el('option', { value: b.id, text: b.title, selected: b.id === a.bookId })));
  const pagesInput = el('input', { type: 'number', min: 0, max: 5000, value: 0 });
  const noteInput = el('textarea', {
    rows: 3,
    maxlength: 500,
    placeholder: a.kind === 'offline' ? 'What stuck with me? (optional)' : 'What got in the way, or what helped? (optional)'
  });
  const finishErr = el('p', { class: 'error' });

  const saveBtn = el('button', {
    type: 'button',
    class: 'primary',
    text: 'Keep this one',
    onclick: () => {
      if (focus === null) {
        finishErr.textContent = 'Give it a number first, from one to five.';
        return;
      }
      const bookId = useBook && bookSelect.value ? bookSelect.value : null;
      const block = commitActive({
        focus,
        mood: pickedMood,
        note: noteInput.value.trim().slice(0, 500),
        bookId,
        pages: bookId ? clampInt(pagesInput.value, 0, 5000) : 0
      });
      closeModal();
      renderLiveBar();
      renderView();
      if (block) {
        confetti();
        setMood('proud');
        showToast('Saved. That is ' + fmtMin(block.actual) + ' of my own time.');
      }
    }
  });

  const keepBtn = el('button', {
    type: 'button',
    text: 'Not yet, keep going',
    onclick: () => {
      if (data.active && isPaused(data.active)) togglePause();
      closeModal();
      renderLiveBar();
    }
  });

  const discardBtn = el('button', {
    type: 'button',
    class: 'danger',
    text: 'Throw it away',
    onclick: () => {
      if (!confirm('Throw this one away? It will not be saved.')) return;
      discardActive();
      closeModal();
      renderLiveBar();
      renderView();
      setMood('idle', { silent: true, force: true });
      showToast('Thrown away. Nothing lost but the minutes.');
    }
  });

  openModal(el('div', null,
    el('h2', { text: 'Wrapping up: ' + a.label }),
    el('p', { text: 'I worked for ' + fmtMin(elapsedMinutes(a)) + '. I planned ' + (a.planned || 0) + ' minutes.' }),
    el('p', { class: 'muted', text: 'Drift marks in this one: ' + a.drifts }),
    el('p', { class: 'field', text: a.kind === 'offline'
      ? 'How much was I really in it? (1 = barely, 5 = fully)'
      : 'Did I stay on what I planned? (1 = drifted all the way, 5 = never drifted)' }),
    ratingRow,
    el('p', { class: 'field', text: 'How was I feeling during it?' }),
    moodRow,
    useBook ? el('div', { class: 'field' },
      el('label', null, 'Which book was it?'),
      bookSelect,
      el('label', null, 'Pages I read'),
      pagesInput) : null,
    el('label', { class: 'field' }, 'Anything worth remembering? (optional)', noteInput),
    finishErr,
    el('div', { class: 'row' }, saveBtn, keepBtn, discardBtn)));
}

// ---------- tabs ----------
function switchTab(name) {
  currentTab = name;
  document.querySelectorAll('.tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === name);
  });
  renderView();
}

function renderView() {
  const view = document.getElementById('view');
  const builders = {
    today: renderToday,
    log: renderLog,
    weekly: renderWeekly,
    books: renderBooks,
    journal: renderJournal,
    goals: renderGoals,
    honours: renderHonours,
    settings: renderSettings
  };
  const build = builders[currentTab] || renderToday;
  view.replaceChildren(build());
}

