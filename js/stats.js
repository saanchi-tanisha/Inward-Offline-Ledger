// one missed day is forgiven every 7 days
const STREAK_FORGIVE_DAYS = 7;

function fmtMin(min) {
  const value = Number(min) || 0;
  if (value > 0 && value < 1) return Math.round(value * 60) + ' sec';
  if (value < 60) return Math.round(value) + ' min';
  return (value / 60).toFixed(1) + ' h';
}

// how many milliseconds the running block has counted so far (pauses don't count)
function elapsedMs(active, now) {
  let ms = now - active.startedAt - (active.pausedMs || 0);
  if (active.pausedAt) ms -= now - active.pausedAt;
  return Math.max(0, ms);
}

function elapsedMinutes(active) {
  return elapsedMs(active, Date.now()) / 60000;
}

function dayMinutes(key, kind) {
  let total = 0;
  for (const b of data.blocks) {
    if (b.date === key && (!kind || b.kind === kind)) total += b.actual;
  }
  const a = data.active;
  if (a && dateKey(a.startedAt) === key && (!kind || a.kind === kind)) {
    total += elapsedMinutes(a);
  }
  return Math.round(total * 10) / 10;
}

// the offline and screen totals for every day of the week, plus the week totals
function weekTotals(anchorKey) {
  const days = weekKeys(anchorKey).map(key => ({
    key,
    offline: dayMinutes(key, 'offline'),
    screen: dayMinutes(key, 'screen'),
  }));
  const sum = field => Math.round(days.reduce((s, d) => s + d[field], 0) * 10) / 10;
  return { days, offline: sum('offline'), screen: sum('screen') };
}

// how many days in a row you hit your offline minimum.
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
  return {
    total: list.length,
    kept,
    percent: Math.round((kept / list.length) * 100),
  };
}

// the top 5 things you spent time on (by the label you typed), for one kind of time
function labelTotals(kind, keys) {
  const totals = new Map();

  const add = (label, minutes) => {
    const key = label.trim().toLowerCase();
    const entry = totals.get(key) || { label: label.trim(), minutes: 0 };
    entry.minutes += minutes;
    totals.set(key, entry);
  };

  for (const b of data.blocks) {
    if (b.kind === kind && keys.includes(b.date)) add(b.label, b.actual);
  }
  const a = data.active;
  if (a && a.kind === kind && keys.includes(dateKey(a.startedAt))) {
    add(a.label, elapsedMinutes(a));
  }

  return [...totals.values()]
    .sort((x, y) => y.minutes - x.minutes)
    .slice(0, 5)
    .map(e => ({ label: e.label, minutes: Math.round(e.minutes * 10) / 10 }));
}

function balanceSentence(week) {
  const off = week.offline;
  const scr = week.screen;

  if (off + scr === 0) {
    return 'Nothing logged this week yet. One short offline block is enough to start.';
  }
  if (off === 0) {
    return 'So far every logged minute this week was screen time. Try one offline block today.';
  }
  if (off >= scr) {
    return 'This week you spent ' + fmtMin(off) + ' offline and ' + fmtMin(scr) + ' on screens. Offline time is leading.';
  }
  return 'This week you spent ' + fmtMin(scr) + ' on screens and ' + fmtMin(off) + ' offline. Screens are ahead. Get on track.';
}