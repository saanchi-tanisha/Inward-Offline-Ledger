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

function tick() {
  const a = data.active;
  if (!a) {
    stopTicking();
    renderLiveBar();
    return;
  }
  updateLiveTime();
  if (a.kind === 'screen' && !isPaused(a) && !checkinOpen && elapsedMinutes(a) >= a.nextCheckMin) {
    openCheckin();
  }
  tickCount++;
  if (currentTab === 'today' && tickCount % 30 === 0 && !isTyping()) renderView();
}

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
    nextCheckMin: CHECKIN_EVERY_MIN
  };
  checkinOpen = false;
  saveData();
  startTicking();
  renderLiveBar();
  return true;
}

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

// "still on it" or "I drifted".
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

// saves the running block into the journal. 
function commitActive(extra) {
  const a = data.active;
  if (!a) return null;
  const block = {
    id: a.id,
    kind: a.kind,
    label: a.label,
    intention: a.intention,
    planned: a.planned,
    actual: Math.round(elapsedMinutes(a) * 10) / 10,
    drifts: a.drifts,
    focus: extra.focus,
    mood: extra.mood || '',
    note: extra.note || '',
    bookId: extra.bookId || null,
    pages: extra.pages || 0,
    date: dateKey(a.startedAt),
    startedAt: a.startedAt
  };
  data.blocks.push(block);
  if (block.bookId && block.pages > 0) addPagesToBook(block.bookId, block.pages);
  data.active = null;
  checkinOpen = false;
  stopTicking();
  saveData();
  playBeep(880);
  checkBadges();
  checkWalk();
  return block;
}

function discardActive() {
  data.active = null;
  checkinOpen = false;
  stopTicking();
  saveData();
}

// a soft beep.  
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