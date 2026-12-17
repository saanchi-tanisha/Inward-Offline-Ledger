const CHECKIN_EVERY_MIN = 20;   // screen blocks ask "still on it?" every 20 minutes
let tickTimer = null;
let tickCount = 0;
let checkinOpen = false;       

function isPaused(active) {
  return !!active.pausedAt;
}

function startTicking() {
  if (tickTimer === null) tickTimer = setInterval(tick, 1000);
}

function stopTicking() {
  if (tickTimer !== null) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
}

// runs once a second.
function tick() {
  tickCount++;
  const a = data.active;

  if (!a) {
    stopTicking();
    renderLiveBar();
    return;
  }

  updateLiveTime();

  // time for a check-in? 
  if (a.kind === 'screen' && !isPaused(a) && !checkinOpen) {
    if (elapsedMinutes(a) >= a.nextCheckMin) openCheckin();
  }

  if (currentTab === 'today' && tickCount % 5 === 0) renderView();
}

// starts a new block. 
function startBlock(payload) {
  if (data.active) {
    showToast('A block is already running. Finish it first.');
    return false;
  }

  data.active = {
    id: newId(),
    kind: payload.kind,
    label: payload.label,
    intention: payload.intention || '',
    planned: payload.planned,
    bookId: payload.bookId || null,
    startedAt: Date.now(),
    pausedMs: 0,
    pausedAt: null,
    drifts: 0,
    nextCheckMin: CHECKIN_EVERY_MIN,
  };

  checkinOpen = false;
  saveData();
  startTicking();
  renderLiveBar();
  return true;
}

// pause and resume. 
function togglePause() {
  const a = data.active;
  if (!a) return;

  const now = Date.now();
  if (a.pausedAt) {
    a.pausedMs += now - a.pausedAt;
    a.pausedAt = null;
  } else {
    a.pausedAt = now;
  }

  saveData();
  renderLiveBar();
}

function openCheckin() {
  checkinOpen = true;
  playBeep(520);
  renderLiveBar();
}

function answerCheckin(drifted) {
  const a = data.active;
  checkinOpen = false;

  if (a) {
    if (drifted) a.drifts += 1;
    const mins = elapsedMinutes(a);
    a.nextCheckMin = (Math.floor(mins / CHECKIN_EVERY_MIN) + 1) * CHECKIN_EVERY_MIN;
    saveData();
  }

  renderLiveBar();
  if (drifted) showToast('Noted. Drifting happens. Come back when you are ready.');
}

//  the caller passes the rating, notes, and book info.
function commitActive(extra) {
  const a = data.active;
  if (!a) return null;

  const minutes = Math.round(elapsedMinutes(a) * 10) / 10;

  const block = {
    id: a.id,
    kind: a.kind,
    label: a.label,
    intention: a.intention,
    planned: a.planned,
    actual: minutes,
    drifts: a.drifts,
    focus: extra.focus,
    note: extra.note || '',
    bookId: extra.bookId || null,
    pages: extra.pages || 0,
    date: dateKey(a.startedAt),
    startedAt: a.startedAt,
  };

  data.blocks.push(block);
  if (block.bookId && block.pages > 0) addPagesToBook(block.bookId, block.pages);

  data.active = null;
  checkinOpen = false;
  stopTicking();
  saveData();
  playBeep(880);
  return block;
}

function discardActive() {
  data.active = null;
  checkinOpen = false;
  stopTicking();
  saveData();
}

function playBeep(freq) {
  if (!data.soundOn) return;
  try {
    if (!window.inwardAudio) {
      window.inwardAudio = new (window.AudioContext || window.webkitAudioContext)();
    }
    const ac = window.inwardAudio;
    if (ac.state === 'suspended') ac.resume();

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.45);
  } catch (err) {
   
  }
}