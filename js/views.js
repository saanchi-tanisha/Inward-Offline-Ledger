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
  const colours = ['#c95f48', '#e0a93a', '#3d8a7c', '#6e4a86', '#ecd08c', '#9cc9a2'];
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

function headline(off, scr) {
  if (off + scr === 0) return 'A blank page so far.';
  if (off === 0) return 'Screens only, so far.';
  if (off >= scr) return 'Good. Offline is ahead today.';
  return 'Screens are winning today. Noted, not judged.';
}

// ---------- TODAY ----------
function renderToday() {
  const today = todayKey();
  const off = dayMinutes(today, 'offline');
  const scr = dayMinutes(today, 'screen');
  const week = weekTotals(today);
  const keys = weekKeys(today);
  const dayIndex = Math.abs(dayNumber(today)) % QUOTES.length;

  return el('div', { class: 'grid' },
    el('div', { class: 'card w-8' },
      el('p', { class: 'kicker-s', text: 'TODAY' }),
      el('h2', { text: headline(off, scr) }),
      el('div', { class: 'two-up' },
        statBlock(fmtMin(off), 'away from screens', 'teal-t'),
        statBlock(fmtMin(scr), 'on screens', 'plum-t')),
      splitBar(off, scr),
      el('p', { class: 'note', text: off + scr === 0
        ? 'Nothing yet. Small starts count.'
        : 'Teal is the time I got back. Plum is the time a screen had me.' })),
    fernCard(week.offline, data.weeklyOfflineGoalMin),
    quickFocusCard(),
    streakCard(),
    goalCard(week.offline),
    labelCard('Where my offline time went', labelTotals('offline', keys), 'teal'),
    labelCard('Where my screen time went', labelTotals('screen', keys), 'plum'),
    el('div', { class: 'card dark w-4' },
      el('p', { class: 'kicker-s', text: 'A THOUGHT' }),
      el('p', { class: 'quote', text: QUOTES[dayIndex] })),
    el('div', { class: 'card dark w-4' },
      el('h3', { text: 'Paper copy' }),
      el('p', { class: 'muted', text: 'Print this week and stick it on the wall. It looks better than it sounds.' }),
      el('div', { class: 'row' }, el('button', { type: 'button', text: 'Print this week', onclick: printWeekReport }))));
}

function fernSvg(stage) {
  const pot = '<path d="M38 100 L82 100 L78 116 L42 116 Z" fill="#7a4e2d" stroke="#221a13" stroke-width="2"></path>';
  let body = '';
  if (stage === 0) {
    body = '<ellipse cx="60" cy="98" rx="7" ry="4" fill="#8b6a3a" stroke="#221a13" stroke-width="1"></ellipse>';
  } else if (stage === 1) {
    body = '<path d="M60 100 Q61 92 60 84" stroke="#4f6b3a" stroke-width="3.5" fill="none"></path>'
      + '<path d="M60 88 Q48 84 46 72 Q58 74 60 88 Z" fill="#6f8f4a"></path>';
  } else if (stage === 2) {
    body = '<path d="M60 100 Q62 80 60 58" stroke="#4f6b3a" stroke-width="3.5" fill="none"></path>'
      + '<path d="M60 80 Q44 76 40 60 Q56 62 60 80 Z" fill="#6f8f4a"></path>'
      + '<path d="M60 66 Q76 62 80 46 Q64 48 60 66 Z" fill="#8fae7a"></path>';
  } else {
    body = '<path d="M60 100 Q62 70 60 34" stroke="#4f6b3a" stroke-width="3.5" fill="none"></path>'
      + '<path d="M60 84 Q44 80 40 64 Q56 66 60 84 Z" fill="#6f8f4a"></path>'
      + '<path d="M60 70 Q76 66 80 50 Q64 52 60 70 Z" fill="#8fae7a"></path>'
      + '<path d="M60 56 Q44 52 40 36 Q54 38 60 56 Z" fill="#3f6b4f"></path>'
      + '<path d="M60 48 Q76 44 80 28 Q66 30 60 48 Z" fill="#3f6b4f"></path>'
      + '<circle cx="60" cy="24" r="9" fill="#c9655b" stroke="#4a2c1d" stroke-width="1.5"></circle>'
      + '<circle cx="60" cy="24" r="3" fill="#ecd08c"></circle>';
  }
  return '<svg viewBox="0 0 120 120" aria-hidden="true">' + pot + body + '</svg>';
}

function fernCard(offline, goalMin) {
  const goal = goalMin > 0 ? goalMin : 300;
  const pct = offline / goal;
  const stage = pct >= 1 ? 3 : pct >= 0.6 ? 2 : pct >= 0.25 ? 1 : 0;
  const names = ['a seed', 'a sprout', 'getting leafy', 'in flower'];
  const holder = el('div', { class: 'fern' });
  holder.innerHTML = fernSvg(stage);
  return el('div', { class: 'card w-4' },
    el('p', { class: 'kicker-s', text: 'MY FERN' }),
    holder,
    el('p', { class: 'center', text: 'It is ' + names[stage] + ', with ' + fmtMin(offline) + ' offline this week.' }),
    el('p', { class: 'muted center', text: 'It grows when I am away from screens. Screens do not kill it. They just slow it down.' }));
}

function quickFocusCard() {
  const make = min => el('button', {
    type: 'button',
    class: 'teal',
    text: min + ' min',
    onclick: () => {
      if (data.active) {
        showToast('A block is already running. Finish it first.');
        return;
      }
      const started = startBlock({ kind: 'offline', label: 'Focus session', planned: min, intention: '', bookId: null });
      if (started) {
        setMood('happy');
        switchTab('today');
      }
    }
  });
  return el('div', { class: 'card w-4' },
    el('h3', { text: 'Quick focus' }),
    el('p', { class: 'muted', text: 'One tap. Offline. Nothing to set up.' }),
    el('div', { class: 'row' }, make(15), make(25), make(45)));
}

function streakCard() {
  const today = todayKey();
  const needed = Math.max(data.dailyMinimumMin, 1);
  const dots = [];
  for (let i = 6; i >= 0; i--) {
    const key = addDays(today, -i);
    const hit = dayMinutes(key, 'offline') >= needed;
    dots.push(el('span', {
      class: (hit ? 'on' : '') + (i === 0 ? ' today' : ''),
      title: prettyDate(key) + (hit ? ': hit it' : ': not yet')
    }));
  }
  const streak = currentStreak();
  return el('div', { class: 'card w-4' },
    el('h3', { text: 'My streak' }),
    el('p', { class: 'big-streak', text: String(streak) }),
    el('p', { text: streak === 1 ? 'day in a row' : 'days in a row' }),
    el('div', { class: 'dots' }, dots),
    el('p', { class: 'muted', text: 'A filled dot means I hit ' + data.dailyMinimumMin + ' offline minutes that day. One miss a week is forgiven.' }));
}

function goalCard(offline) {
  const goal = data.weeklyOfflineGoalMin;
  return el('div', { class: 'card w-4' },
    el('h3', { text: 'Weekly offline goal' }),
    goal > 0
      ? el('div', null,
          progressBar((offline / goal) * 100, 'teal'),
          el('p', { class: 'muted', text: fmtMin(offline) + ' of ' + fmtMin(goal) + ' so far. I am not racing anyone.' }))
      : el('p', { class: 'muted', text: 'No goal yet. Set one in Settings when I feel like it.' }));
}

function labelCard(title, items, cls) {
  return el('div', { class: 'card w-6' }, el('h3', { text: title }), labelList(items, cls));
}

// ---------- WEEKLY (the report, the walk, and the letter) ----------
function renderWeekly() {
  const today = todayKey();
  const week = weekTotals(today);
  const goal = Math.max(data.weeklyOfflineGoalMin, 1);
  const keys = weekKeys(today);
  const streak = currentStreak();
  const intent = intentionStats();
  const finished = data.books.filter(b => b.status === 'finished').length;
  const unlocked = !!data.walkUnlocked[keys[0]];

  return el('div', { class: 'grid' },
    el('div', { class: 'card w-12' },
      el('p', { class: 'kicker-s', text: 'THIS WEEK' }),
      el('h2', { text: 'My week, in plain numbers' }),
      el('p', { text: balanceSentence(week) })),
    walkCard(week, goal),
    el('div', { class: 'card w-6' },
      el('h3', { text: 'Progress' }),
      barRow('Offline goal', (week.offline / goal) * 100, fmtMin(week.offline) + ' of ' + fmtMin(goal), 'teal'),
      barRow('Keeping my word', intent ? intent.percent : 0,
        intent ? intent.kept + ' of ' + intent.total + ' planned blocks' : 'nothing planned yet', 'teal'),
      barRow('Streak (out of 7 days)', Math.min(100, (streak / 7) * 100), streak + ' day' + (streak === 1 ? '' : 's'), 'plum'),
      barRow('Books finished', data.books.length ? (finished / data.books.length) * 100 : 0,
        finished + ' of ' + data.books.length + ' on the shelf', 'plum')),
    el('div', { class: 'card w-6' },
      el('h3', { text: 'Each day' }),
      weekChart(week),
      el('p', { class: 'muted', text: 'Teal is offline. Plum is screens.' })),
    el('div', { class: 'card w-6' },
      el('h3', { text: 'Offline, by what I did' }),
      labelList(labelTotals('offline', keys), 'teal')),
    el('div', { class: 'card w-6' },
      el('h3', { text: 'Screens, by what I did' }),
      labelList(labelTotals('screen', keys), 'plum')),
    letterCard(unlocked),
    el('div', { class: 'card dark w-12 center' },
      el('button', { type: 'button', text: 'Print this week', onclick: printWeekReport })));
}

function walkCard(week, goal) {
  const pct = Math.min(100, Math.round((week.offline / goal) * 100));
  const left = Math.max(0, goal - week.offline);
  const walker = buildPenguin(92, 'walker walking');
  walker.style.left = '0px';

  const track = el('div', { class: 'track' },
    el('div', { class: 'track-line' }),
    el('div', { class: 'track-fill', style: 'width:' + pct + '%' }),
    el('span', { class: 'track-start', text: 'the entrance' }),
    el('span', { class: 'track-end', text: 'the cabin' }),
    walker);

  // the penguin walks after the track is on the page, so the movement shows
  setTimeout(() => {
    walker.style.left = 'calc(' + (pct / 100) + ' * (100% - 92px))';
    setTimeout(() => walker.classList.remove('walking'), 1500);
  }, 120);

  return el('div', { class: 'card w-12' },
    el('p', { class: 'kicker-s', text: 'THE LONG WALK' }),
    el('h2', { text: pct >= 100 ? 'We made it to the cabin.' : 'Walking to the cabin' }),
    el('p', { class: 'muted', text: pct >= 100
      ? 'Every offline minute I added this week walked him a little further.'
      : fmtMin(left) + ' more offline and the penguin reaches the cabin. Then the letter opens.' }),
    track);
}

function weekChart(week) {
  const max = Math.max(60, ...week.days.map(d => d.offline + d.screen));
  return el('div', { class: 'week' }, week.days.map(d => {
    const off = (d.offline / max) * 170;
    const scr = (d.screen / max) * 170;
    return el('div', {
      class: 'day',
      title: shortDay(d.key) + ': ' + fmtMin(d.offline) + ' offline, ' + fmtMin(d.screen) + ' on screens'
    },
      el('div', { class: 'stack-col' },
        el('div', { class: 'seg screen-seg', style: 'height:' + scr.toFixed(1) + 'px' }),
        el('div', { class: 'seg offline-seg', style: 'height:' + off.toFixed(1) + 'px' })),
      el('span', { class: 'day-name', text: shortDay(d.key) }));
  }));
}

function letterCard(unlocked) {
  if (!unlocked) {
    return el('div', { class: 'card w-12' },
      el('h3', { text: 'The letter to myself' }),
      el('p', { class: 'muted', text: 'It arrives when the penguin reaches the cabin. No pressure. Just a walk.' }));
  }
  const text = weeklyLetterText();
  return el('div', { class: 'card w-12' },
    el('h3', { text: 'The letter to myself' }),
    el('p', { class: 'muted', text: "Written from this week's numbers. Read it on Sunday, or whenever I need it." }),
    el('div', { class: 'letter', text: text }),
    el('div', { class: 'row' }, el('button', { type: 'button', text: 'Copy the letter', onclick: () => copyText(text) })));
}

// ---------- START A BLOCK ----------
function renderLog() {
  const errorLine = el('p', { class: 'error' });
  if (data.active) errorLine.textContent = 'A block is already running. Finish it first.';

  const bookSelect = el('select', null,
    el('option', { value: '', text: 'No book' }),
    data.books.map(b => el('option', { value: b.id, text: b.title })));
  const bookRow = el('label', { class: 'field' }, 'Book (optional, offline only)', bookSelect);

  const kindHint = el('p', { class: 'muted', text: 'Offline time just gets counted. Nothing is judged.' });
  const kindSelect = el('select', {
    onchange: () => {
      const offline = kindSelect.value === 'offline';
      bookRow.classList.toggle('hidden', !offline);
      kindHint.textContent = offline
        ? 'Offline time just gets counted. Nothing is judged.'
        : 'Screen blocks check in with me every 20 minutes. Nothing is blocked. That part is on me.';
    }
  },
    el('option', { value: 'offline', text: 'Offline (a book, notes, practice, a walk)' }),
    el('option', { value: 'screen', text: 'Screen (online study, videos, anything on a device)' }));

  const labelInput = el('input', { type: 'text', maxlength: 60, placeholder: 'e.g. Chemistry chapter 4, a walk' });
  const plannedInput = el('input', { type: 'number', min: 1, max: 480, value: 25 });
  const intentionInput = el('textarea', { rows: 2, maxlength: 160, placeholder: 'What do I actually want out of this?' });

  const startBtn = el('button', {
    type: 'button',
    class: 'primary',
    text: 'Start it',
    onclick: () => {
      errorLine.textContent = '';
      const label = labelInput.value.trim();
      const planned = Math.floor(Number(plannedInput.value));
      const kind = kindSelect.value;
      if (!label) {
        errorLine.textContent = 'Give it a name. Even a short one is fine.';
        return;
      }
      if (!Number.isFinite(planned) || planned < 1 || planned > 480) {
        errorLine.textContent = 'Planned time has to be between 1 and 480 minutes.';
        return;
      }
      const started = startBlock({
        kind,
        label,
        planned,
        intention: intentionInput.value.trim(),
        bookId: kind === 'offline' && bookSelect.value ? bookSelect.value : null
      });
      if (started) {
        setMood('happy');
        switchTab('today');
      }
    }
  });

  return el('div', { class: 'grid' },
    el('div', { class: 'card w-8' },
      el('h2', { text: 'Start something' }),
      el('p', { class: 'muted', text: 'I name it. The app only keeps the time.' }),
      el('label', { class: 'field' }, 'What kind of time is this?', kindSelect),
      kindHint,
      el('label', { class: 'field' }, 'What is it called?', labelInput),
      el('label', { class: 'field' }, 'How long do I plan it? (minutes)', plannedInput),
      el('label', { class: 'field' }, 'What do I want from it?', intentionInput),
      bookRow,
      errorLine,
      el('div', { class: 'row' }, startBtn)),
    el('div', { class: 'card dark w-4' },
      el('h3', { text: 'How this works' }),
      el('p', { text: 'Offline blocks just count. Screen blocks ask me if I am still on my plan, every 20 minutes.' }),
      el('p', { text: 'Nothing gets locked. The only one keeping me honest is me, and that is the whole idea.' }),
      el('p', { class: 'note', text: 'Start small. Ten minutes counts.' })));
}

// ---------- BOOKS ----------
function renderBooks() {
  const titleInput = el('input', { type: 'text', maxlength: 120, placeholder: 'Book title' });
  const authorInput = el('input', { type: 'text', maxlength: 80, placeholder: 'Author (optional)' });
  const pagesInput = el('input', { type: 'number', min: 0, max: 5000, placeholder: 'Total pages (optional)' });
  const err = el('p', { class: 'error' });

  const addBtn = el('button', {
    type: 'button',
    class: 'primary',
    text: 'Put it on the shelf',
    onclick: () => {
      const title = titleInput.value.trim();
      if (!title) {
        err.textContent = 'A book needs a title.';
        return;
      }
      data.books.push({
        id: newId(),
        title: title.slice(0, 120),
        author: authorInput.value.trim().slice(0, 80),
        totalPages: clampInt(pagesInput.value, 0, 5000),
        pagesRead: 0,
        status: 'to read',
        finishedOn: null
      });
      saveData();
      renderView();
    }
  });

  const pace = readingPace();
  const shelf = data.books.length
    ? data.books.map(bookCard)
    : el('p', { class: 'muted', text: 'The shelf is empty. Add the one sitting on my desk right now.' });

  return el('div', { class: 'grid' },
    el('div', { class: 'card w-4' },
      el('h2', { text: 'Add a book' }),
      el('label', { class: 'field' }, 'Title', titleInput),
      el('label', { class: 'field' }, 'Author', authorInput),
      el('label', { class: 'field' }, 'Total pages', pagesInput),
      err,
      el('div', { class: 'row' }, addBtn)),
    el('div', { class: 'card w-8' },
      el('h2', { text: 'My shelf' }),
      shelf),
    el('div', { class: 'card dark w-12' },
      el('h3', { text: 'My reading pace' }),
      el('p', { text: pace
        ? 'I read about ' + pace + ' pages an hour, on average. My pace, nobody else\'s.'
        : 'Log some reading with a book attached, and I will work out my pace.' })));
}

function bookCard(book) {
  const pct = book.totalPages > 0 ? (book.pagesRead / book.totalPages) * 100 : 0;
  const pageNote = book.totalPages > 0
    ? book.pagesRead + ' of ' + book.totalPages + ' pages (' + Math.round(pct) + '%)'
    : book.pagesRead + ' pages read (total unknown)';

  const statusSelect = el('select', {
    onchange: () => {
      book.status = statusSelect.value;
      book.finishedOn = book.status === 'finished' ? todayKey() : null;
      saveData();
      renderView();
    }
  }, ['to read', 'reading', 'finished'].map(s => el('option', { value: s, text: s, selected: s === book.status })));

  const pagesInput = el('input', { type: 'number', min: 0, max: 5000, value: book.pagesRead, class: 'small' });

  const updateBtn = el('button', {
    type: 'button',
    class: 'small',
    text: 'Update pages',
    onclick: () => {
      book.pagesRead = clampInt(pagesInput.value, 0, 5000);
      if (book.totalPages > 0 && book.pagesRead >= book.totalPages) {
        book.status = 'finished';
        book.finishedOn = book.finishedOn || todayKey();
      } else if (book.pagesRead > 0 && book.status === 'to read') {
        book.status = 'reading';
      }
      saveData();
      renderView();
    }
  });

  const deleteBtn = el('button', {
    type: 'button',
    class: 'danger small',
    text: 'Remove',
    onclick: () => {
      if (!confirm('Take "' + book.title + '" off the shelf? My past sessions stay in the journal.')) return;
      data.books = data.books.filter(b => b.id !== book.id);
      data.blocks.forEach(b => { if (b.bookId === book.id) b.bookId = null; });
      saveData();
      renderView();
    }
  });

  return el('div', { class: 'book' },
    el('div', { class: 'book-top' },
      el('div', null,
        el('strong', { text: book.title }),
        book.author ? el('span', { class: 'muted', text: ' by ' + book.author }) : null)),
    progressBar(pct, 'teal'),
    el('p', { class: 'muted', text: pageNote }),
    el('div', { class: 'row' },
      statusSelect,
      el('label', { class: 'inline' }, 'Pages read:', pagesInput),
      updateBtn,
      deleteBtn));
}

// ---------- JOURNAL ----------
function renderJournal() {
  const filter = el('select', {
    onchange: () => {
      journalFilter = filter.value;
      renderView();
    }
  }, [['all', 'Everything'], ['offline', 'Offline only'], ['screen', 'Screen only']].map(([v, t]) =>
    el('option', { value: v, text: t, selected: v === journalFilter })));

  const items = data.blocks
    .filter(b => journalFilter === 'all' || b.kind === journalFilter)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 60);

  return el('div', { class: 'grid' },
    el('div', { class: 'card w-12' },
      el('h2', { text: 'My journal' }),
      el('p', { class: 'muted', text: 'Every block I logged, newest first. Delete anything I would rather not keep.' }),
      el('label', { class: 'field' }, 'Show', filter)),
    items.length
      ? items.map(journalEntry)
      : el('div', { class: 'card w-12' }, el('p', { class: 'muted', text: 'Nothing here yet. That is what the Start tab is for.' })));
}

function journalEntry(b) {
  const book = b.bookId ? findBook(b.bookId) : null;
  const when = b.startedAt
    ? new Date(b.startedAt).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : b.date;

  const deleteBtn = el('button', {
    type: 'button',
    class: 'danger small',
    text: 'Delete',
    onclick: () => {
      if (!confirm('Delete this one? It cannot be undone.')) return;
      if (book && b.pages > 0) book.pagesRead = Math.max(0, book.pagesRead - b.pages);
      data.blocks = data.blocks.filter(x => x.id !== b.id);
      saveData();
      renderView();
    }
  });

  const details = 'Worked ' + fmtMin(b.actual)
    + (b.planned ? ' (planned ' + b.planned + ' min)' : '')
    + (b.focus ? ' · rated ' + b.focus + '/5' : '')
    + (b.mood ? ' · felt ' + moodLabel(b.mood) : '')
    + (b.drifts ? ' · drifted ' + b.drifts + ' time' + (b.drifts === 1 ? '' : 's') : '');

  return el('div', { class: 'card w-6 entry ' + b.kind },
    el('div', { class: 'entry-top' },
      el('div', null,
        el('span', { class: 'badge ' + b.kind, text: b.kind === 'offline' ? 'Offline' : 'Screen' }),
        el('strong', { text: b.label })),
      el('span', { class: 'muted', text: when })),
    el('p', { text: details }),
    b.intention ? el('p', { class: 'muted', text: 'I wanted: ' + b.intention }) : null,
    book ? el('p', { class: 'muted', text: 'Book: ' + book.title + (b.pages ? ' · ' + b.pages + ' pages' : '') }) : null,
    b.note ? el('blockquote', { text: b.note }) : null,
    el('div', { class: 'row' }, deleteBtn));
}

// ---------- GOALS ----------
function renderGoals() {
  const input = el('input', { type: 'text', maxlength: 140, placeholder: 'something I actually want to do this month' });
  const err = el('p', { class: 'error' });

  const addBtn = el('button', {
    type: 'button',
    class: 'primary',
    text: 'Add it',
    onclick: () => {
      if (!addGoal(input.value)) {
        err.textContent = 'Write something first. Even a small thing counts.';
        return;
      }
      renderView();
    }
  });

  const doneCount = data.goals.filter(g => g.done).length;
  const list = data.goals.length
    ? data.goals.map(g => el('div', { class: 'goal' + (g.done ? ' done' : '') },
        el('input', {
          type: 'checkbox',
          checked: g.done,
          onchange: () => {
            toggleGoal(g.id);
            renderView();
          }
        }),
        el('span', { class: 'goal-text', text: g.text }),
        el('button', {
          type: 'button',
          class: 'danger small',
          text: 'Remove',
          onclick: () => {
            if (!confirm('Remove this one?')) return;
            deleteGoal(g.id);
            renderView();
          }
        })))
    : el('p', { class: 'muted', text: 'No goals yet. Write one small thing I actually want to do.' });

  return el('div', { class: 'grid' },
    el('div', { class: 'card w-6' },
      el('h2', { text: 'Things I want to do' }),
      el('p', { class: 'muted', text: 'Not homework. Just things I would like to get to.' }),
      el('label', { class: 'field' }, 'Add one', input),
      err,
      el('div', { class: 'row' }, addBtn)),
    el('div', { class: 'card w-6' },
      el('h2', { text: 'On the list' }),
      el('p', { class: 'muted', text: doneCount + ' of ' + data.goals.length + ' done' }),
      list));
}

// ---------- HONOURS ----------
function heatmapCard() {
  const today = todayKey();
  const end = weekKeys(today)[6];
  const start = addDays(end, -(7 * 26 - 1));
  const cells = [];
  let total = 0;
  for (let i = 0; i < 7 * 26; i++) {
    const key = addDays(start, i);
    const mins = dayMinutes(key, 'offline');
    total += mins;
    const lv = mins <= 0 ? 0 : mins < 30 ? 1 : mins < 60 ? 2 : mins < 120 ? 3 : 4;
    cells.push(el('div', { class: 'hm lv' + lv, title: prettyDate(key) + ': ' + fmtMin(mins) + ' offline' }));
  }
  return el('div', { class: 'card w-12' },
    el('h2', { text: 'Six months, one square a day' }),
    el('p', { class: 'muted', text: 'Brighter means more time away from screens. ' + fmtMin(total) + ' in total over this stretch.' }),
    el('div', { class: 'heatmap' }, cells),
    el('div', { class: 'legend' },
      el('span', { text: 'less' }),
      el('div', { class: 'hm lv0' }), el('div', { class: 'hm lv1' }), el('div', { class: 'hm lv2' }),
      el('div', { class: 'hm lv3' }), el('div', { class: 'hm lv4' }),
      el('span', { text: 'more' })));
}

function badgeCard(b) {
  const got = !!data.badges[b.id];
  return el('div', { class: 'card w-4' },
    el('div', { class: 'honour' + (got ? '' : ' locked') },
      el('div', { class: 'seal', text: got ? '✓' : '?' }),
      el('h3', { text: got ? b.title : 'Not yet' }),
      el('p', { class: 'muted', text: got ? b.desc + ' Earned ' + prettyDate(data.badges[b.id]) + '.' : b.hint })));
}

function renderHonours() {
  const unlocked = BADGES.filter(b => data.badges[b.id]).length;
  return el('div', { class: 'grid' },
    el('div', { class: 'card dark w-12' },
      el('h2', { text: 'Honours' }),
      el('p', { text: unlocked + ' of ' + BADGES.length + ' so far. I do not need all of them, but they are fun to chase.' })),
    heatmapCard(),
    BADGES.map(badgeCard));
}

// ---------- SETTINGS ----------
function renderSettings() {
  const nick = el('input', { type: 'text', maxlength: 30, value: data.nickname, placeholder: 'what should Inward call me?' });
  const why = el('textarea', {
    rows: 3,
    maxlength: 200,
    placeholder: "why do I want more time for the things I care about? my words, not anyone else's"
  }, data.why);
  const goal = el('input', { type: 'number', min: 0, max: 80, step: 0.5, value: data.weeklyOfflineGoalMin / 60 });
  const daily = el('input', { type: 'number', min: 0, max: 240, value: data.dailyMinimumMin });

  const saveBtn = el('button', {
    type: 'button',
    class: 'primary',
    text: 'Save these',
    onclick: () => {
      data.nickname = nick.value.trim().slice(0, 30);
      data.why = why.value.trim().slice(0, 200);
      const hours = Number(goal.value);
      data.weeklyOfflineGoalMin = Number.isFinite(hours) && hours >= 0 ? Math.round(Math.min(80, hours) * 60) : 300;
      data.dailyMinimumMin = clampInt(daily.value, 0, 240);
      saveData();
      renderHeader();
      showToast('Saved.');
    }
  });

  const themeRow = el('div', { class: 'row' }, [
    ['walnut', 'Walnut library'],
    ['forest', 'Forest reading room'],
    ['oxblood', 'Oxblood study']
  ].map(([id, label]) => el('button', {
    type: 'button',
    class: data.theme === id ? 'primary' : '',
    text: label,
    onclick: () => {
      setTheme(id);
      renderView();
    }
  })));

  const soundBtn = el('button', {
    type: 'button',
    text: 'Sound: ' + (data.soundOn ? 'on' : 'off'),
    onclick: () => {
      data.soundOn = !data.soundOn;
      saveData();
      soundBtn.textContent = 'Sound: ' + (data.soundOn ? 'on' : 'off');
    }
  });

  const calmBtn = el('button', {
    type: 'button',
    text: 'Calm mode: ' + (isCalm() ? 'on' : 'off'),
    onclick: () => {
      setCalm(!isCalm());
      calmBtn.textContent = 'Calm mode: ' + (isCalm() ? 'on' : 'off');
    }
  });

  const importInput = el('input', {
    type: 'file',
    accept: 'application/json,.json',
    onchange: () => {
      const file = importInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (!confirm('Importing replaces what I have now. Continue?')) return;
        if (importData(String(reader.result))) {
          applyTheme();
          renderHeader();
          renderLiveBar();
          renderView();
          showToast('Import done.');
        } else {
          showToast('That file is not an Inward backup.');
        }
      };
      reader.onerror = () => showToast('Could not read that file.');
      reader.readAsText(file);
    }
  });

  const resetBtn = el('button', {
    type: 'button',
    class: 'danger',
    text: 'Erase everything',
    onclick: () => {
      if (!confirm('Erase all blocks, books, goals, honours and settings? Export first if I want to keep them.')) return;
      if (!confirm('Really erase everything? This cannot be undone.')) return;
      discardActive();
      resetData();
      applyTheme();
      renderHeader();
      renderLiveBar();
      renderView();
      setMood('idle', { silent: true, force: true });
      showToast('Everything erased. Fresh start.');
    }
  });

  return el('div', { class: 'grid' },
    el('div', { class: 'card w-6' },
      el('h2', { text: 'About me' }),
      el('label', { class: 'field' }, 'My name (optional)', nick),
      el('label', { class: 'field' }, 'My reason, in my own words. It shows at the top of the page.', why),
      el('label', { class: 'field' }, 'Weekly offline goal (hours)', goal),
      el('label', { class: 'field' }, 'Minutes offline a day that count toward my streak', daily),
      el('div', { class: 'row' }, saveBtn)),
    el('div', { class: 'card w-6' },
      el('h2', { text: 'Look and feel' }),
      el('p', { class: 'muted', text: 'Pick the room I want to work in.' }),
      themeRow,
      el('p', { class: 'muted', text: 'Calm mode turns off all the motion: the penguin, the fern, the confetti.' }),
      el('div', { class: 'row' }, soundBtn, calmBtn)),
    el('div', { class: 'card w-6' },
      el('h2', { text: 'My data' }),
      el('p', { class: 'muted', text: 'Everything lives in this browser only. Export a backup now and then.' }),
      el('div', { class: 'row' }, el('button', { type: 'button', text: 'Export my data', onclick: exportData })),
      el('label', { class: 'field' }, 'Restore from a backup file', importInput)),
    el('div', { class: 'card dark w-6' },
      el('h2', { text: 'Start over' }),
      el('p', { class: 'muted', text: 'Only do this if I really want a clean slate.' }),
      el('div', { class: 'row' }, resetBtn)));
}

// ---------- PRINT ----------
function printWeekReport() {
  const today = todayKey();
  const week = weekTotals(today);
  const streak = currentStreak();
  const intent = intentionStats();

  const rows = week.days.map(d => el('tr', null,
    el('td', { text: prettyDay(d.key) }),
    el('td', { text: fmtMin(d.offline) }),
    el('td', { text: fmtMin(d.screen) })));

  const area = document.getElementById('print-area');
  area.replaceChildren(
    el('h1', { text: 'My week, in my own words' }),
    el('p', { text: (data.nickname ? data.nickname + ' · ' : '') + 'Week starting ' + weekKeys(today)[0] }),
    data.why ? el('blockquote', { text: 'My reason: ' + data.why }) : null,
    el('p', { text: balanceSentence(week) }),
    el('table', null,
      el('thead', null, el('tr', null, el('th', { text: 'Day' }), el('th', { text: 'Offline' }), el('th', { text: 'Screen' }))),
      el('tbody', null, rows)),
    el('p', { text: 'Streak: ' + streak + ' day' + (streak === 1 ? '' : 's') }),
    intent ? el('p', { text: 'I kept my word in ' + intent.kept + ' of ' + intent.total + ' planned blocks (' + intent.percent + '%).' }) : null,
    el('h2', { text: 'Books' }),
    data.books.length
      ? el('ul', null, data.books.map(b => el('li', {
          text: b.title + ': ' + b.status + (b.totalPages ? ', ' + b.pagesRead + ' of ' + b.totalPages + ' pages' : '')
        })))
      : el('p', { text: 'No books on the shelf.' }));

  window.print();
}